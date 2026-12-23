import { listPublishedCategories, listPublishedFacet, listPublishedIngredients } from "@/src/server/modules/catalog/catalog.service"
import { loadDiscoveryCatalog } from "./discovery.catalog"
import { getDiscoverySettings, getLanding, listPopularSearches, listSynonyms, logSearch } from "./discovery.config"
import {
  buildFilters,
  matchesFilters,
  matchesSearch,
  parseSort,
  slugifyValue,
  sortProducts,
} from "./discovery.engine"
import {
  FILTER_KEYS,
  type DiscoveryCollection,
  type DiscoveryProduct,
  type DiscoveryQuery,
  type FilterKey,
  type SearchSuggestion,
} from "./discovery.types"

const csv = (value: string | null) =>
  (value ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)

export const parseDiscoveryQuery = (params: URLSearchParams, defaults?: Partial<DiscoveryQuery>): DiscoveryQuery => {
  const filters: Partial<Record<FilterKey, string[]>> = { ...(defaults?.filters ?? {}) }
  for (const key of FILTER_KEYS) {
    if (key === "price") continue
    const values = [...params.getAll(key), ...csv(params.get(key))]
    if (values.length) filters[key] = [...new Set([...(filters[key] ?? []), ...values])]
  }
  if (params.get("sale") === "true") filters.discount = [...new Set([...(filters.discount ?? []), "10"])]
  const collectionParam = params.get("collection")
    || (params.get("combo") === "true" || params.get("type") === "combo" ? "combos" : "")
    || (params.get("bestSeller") === "true" ? "best-sellers" : "")
    || (params.get("sale") === "true" ? "offers" : "")
    || (params.get("featured") === "true" ? "featured" : "")
    || defaults?.collection
    || "all"

  const priceMin = params.get("priceMin")
  const priceMax = params.get("priceMax")
  return {
    q: (params.get("q") || params.get("search") || defaults?.q || "").trim(),
    collection: collectionParam as DiscoveryCollection,
    sort: (params.get("sort") as DiscoveryQuery["sort"]) || defaults?.sort,
    page: Math.max(1, Number(params.get("page") ?? defaults?.page ?? 1) || 1),
    pageSize: Math.max(1, Number(params.get("pageSize") ?? defaults?.pageSize ?? 12) || 12),
    priceMin: priceMin ? Number(priceMin) : defaults?.priceMin,
    priceMax: priceMax ? Number(priceMax) : defaults?.priceMax,
    filters,
    locked: defaults?.locked,
    categorySlug: params.get("categorySlug") || defaults?.categorySlug,
    concernSlug: params.get("concernSlug") || defaults?.concernSlug,
    includeCombos: defaults?.includeCombos ?? (collectionParam === "all" || collectionParam === "combos" || !collectionParam),
    trackSearch: params.get("track") !== "false" && Boolean((params.get("q") || params.get("search") || "").trim()),
  }
}

const applyLocked = (query: DiscoveryQuery): DiscoveryQuery => ({
  ...query,
  filters: {
    ...query.filters,
    ...Object.fromEntries(
      Object.entries(query.locked ?? {}).map(([key, values]) => [
        key,
        [...new Set([...(query.filters[key as FilterKey] ?? []), ...(values ?? [])])],
      ]),
    ),
  },
})

export const discoverProducts = async (input: DiscoveryQuery) => {
  const [catalog, settings, synonyms] = await Promise.all([
    loadDiscoveryCatalog(),
    getDiscoverySettings(),
    listSynonyms(),
  ])
  const query = applyLocked({
    ...input,
    sort: parseSort(input.sort, settings.defaultSort),
    pageSize: input.pageSize || settings.pageSize,
    includeCombos: input.includeCombos ?? input.collection === "combos",
  })
  const synonymRows = synonyms.filter((item) => item.isActive !== false)
  const searched = catalog.filter((product) => {
    if (query.collection === "combos") return product.isCombo && matchesSearch(product, query.q ?? "", synonymRows)
    if (product.isCombo && query.includeCombos === false) return false
    return matchesSearch(product, query.q ?? "", synonymRows)
  })
  const filtered = searched.filter((product) => matchesFilters(product, query))
  const sorted = sortProducts(filtered, query.sort ?? settings.defaultSort)
  const pageSize = query.pageSize || settings.pageSize
  const total = sorted.length
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const page = Math.min(totalPages, query.page || 1)
  const items = sorted.slice((page - 1) * pageSize, page * pageSize)
  const hidden = new Set<string>([
    ...Object.keys(query.locked ?? {}),
    ...(query.categorySlug ? ["category", "subcategory"] : []),
    ...(query.concernSlug ? ["skinConcern", "hairConcern", "bodyConcern"] : []),
  ])
  const filters = buildFilters(searched, query, settings).filter((filter) => !hidden.has(filter.key))

  if (query.trackSearch && query.q) {
    await logSearch(query.q, total, "listing")
  }

  return {
    items: items.map((product) => toCardProduct(product, settings.badges)),
    total,
    page,
    pageSize,
    totalPages,
    sort: query.sort ?? settings.defaultSort,
    filters,
    settings: { card: settings.card, badges: settings.badges, defaultSort: settings.defaultSort },
    query: {
      q: query.q ?? "",
      collection: query.collection ?? "all",
      filters: query.filters,
      priceMin: query.priceMin,
      priceMax: query.priceMax,
    },
  }
}

export const suggestSearch = async (rawQuery: string) => {
  const q = rawQuery.trim()
  const [catalog, synonyms, popular, categories, ingredients, concerns] = await Promise.all([
    loadDiscoveryCatalog(),
    listSynonyms(),
    listPopularSearches(),
    listPublishedCategories().catch(() => []),
    listPublishedIngredients().catch(() => []),
    listPublishedFacet("concern").catch(() => []),
  ])
  const synonymRows = synonyms.filter((item) => item.isActive !== false)
  const products = q
    ? catalog.filter((product) => !product.isCombo && matchesSearch(product, q, synonymRows)).slice(0, 6)
    : catalog.filter((product) => !product.isCombo).slice(0, 4)

  const suggestions: SearchSuggestion[] = products.map((product) => ({
    type: "product",
    label: product.name,
    href: `/product/${product.slug}`,
    image: product.image,
    meta: product.brand,
  }))

  const needle = q.toLowerCase()
  const matchText = (value: string) => !needle || value.toLowerCase().includes(needle)

  for (const category of categories.filter((item) => matchText(item.name) || matchText(item.slug)).slice(0, 4)) {
    suggestions.push({ type: "category", label: category.name, href: `/shop/category/${category.slug}`, image: category.image })
  }
  for (const ingredient of ingredients.filter((item) => matchText(item.name) || matchText(item.slug)).slice(0, 4)) {
    suggestions.push({ type: "ingredient", label: ingredient.name, href: `/shop/ingredient/${ingredient.slug}`, image: ingredient.image })
  }
  for (const concern of concerns.filter((item: any) => matchText(item.label || item.name || "") || matchText(item.value || item.slug || "")).slice(0, 4)) {
    const slug = (concern as any).value || (concern as any).slug
    suggestions.push({ type: "concern", label: (concern as any).label || (concern as any).name, href: `/shop/concern/${slug}` })
  }

  if (q && products.length === 0) {
    await logSearch(q, 0, "suggest")
  }

  const recommendations = products.length
    ? []
    : catalog.filter((product) => product.available && !product.isCombo).sort((a, b) => b.salesQty - a.salesQty || Number(b.isBestSeller) - Number(a.isBestSeller)).slice(0, 4).map((product) => ({
        type: "product" as const,
        label: product.name,
        href: `/product/${product.slug}`,
        image: product.image,
        meta: "Recommended",
      }))

  return {
    query: q,
    products: products.map((product) => toCardProduct(product)),
    suggestions,
    popular,
    recommendations,
    resultCount: q ? catalog.filter((product) => matchesSearch(product, q, synonymRows)).length : catalog.length,
  }
}

export const getDiscoveryLanding = async (slug: string) => {
  const landing = await getLanding(slug)
  if (!landing || !landing.isPublished) return null
  return landing
}

const toCardProduct = (product: DiscoveryProduct, badges = product.badges.map((badge) => ({ ...badge, enabled: true }))) => ({
  id: product.id,
  name: product.name,
  slug: product.slug,
  sku: product.sku,
  productKind: product.productKind,
  brand: product.brand,
  image: product.image,
  secondaryImage: product.secondaryImage,
  gallery: product.gallery,
  price: product.price,
  oldPrice: product.oldPrice,
  finalPrice: product.finalPrice,
  discountPercent: product.discountPercent,
  stock: product.stock,
  stockStatus: product.stockStatus,
  available: product.available,
  isBestSeller: product.isBestSeller,
  isFeatured: product.isFeatured,
  isNewArrival: product.isNewArrival,
  isCombo: product.isCombo,
  rating: product.rating,
  reviewCount: product.reviewCount,
  netQuantity: product.netQuantity,
  primaryBenefit: product.primaryBenefit,
  skinTypes: product.skinTypes,
  shadeCount: product.shadeCount,
  sizeCount: product.sizeCount,
  requiresSelection: product.requiresSelection,
  badges: product.badges.filter((badge) => badges.find((item) => item.key === badge.key)?.enabled !== false),
  category: product.category,
  categorySlugs: product.categorySlugs,
  tags: product.tags.map((name) => ({ tag: { name } })),
  variants: product.variants.map((variant) => ({
    id: variant.id,
    name: variant.name,
    weight: variant.weight,
    price: variant.price,
    sku: variant.sku,
    stock: variant.stock,
    isDefault: variant.isDefault,
    discountPercent: variant.discountPercent,
    mrp: variant.mrp,
  })),
  labels: product.labels,
  description: product.description,
  weight: product.weight,
  status: product.status,
  type: "veg" as const,
  spiceLevel: null,
  preparationType: null,
  amazonLink: null,
  videoUrl: null,
  features: [],
  details: [],
  sections: [],
})

export const lockedFiltersForLanding = (facet: string, slug?: string): Partial<Record<FilterKey, string[]>> => {
  if (!slug) return {}
  const value = slugifyValue(slug)
  if (facet === "skin-type") return { skinType: [value] }
  if (facet === "hair-type") return { hairType: [value] }
  if (facet === "ingredient") return { ingredient: [value] }
  if (facet === "brand") return { brand: [value] }
  return {}
}

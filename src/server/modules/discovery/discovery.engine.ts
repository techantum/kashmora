import {
  DISCOVERY_SORTS,
  FILTER_KEYS,
  FILTER_LABELS,
  type DiscoveryFilter,
  type DiscoveryProduct,
  type DiscoveryQuery,
  type DiscoverySettings,
  type DiscoverySort,
  type FilterKey,
  type FilterOption,
} from "./discovery.types"

export const normalize = (value: string) => value.trim().toLowerCase()

export const slugifyValue = (value: string) =>
  normalize(value)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")

export const unique = (values: Array<string | null | undefined>) =>
  [...new Set(values.map((value) => String(value ?? "").trim()).filter(Boolean))]

export const splitValues = (value: unknown): string[] => {
  if (Array.isArray(value)) return unique(value.flatMap((item) => splitValues(item)))
  const raw = String(value ?? "").trim()
  if (!raw) return []
  if (raw.startsWith("[") && raw.endsWith("]")) {
    try {
      return splitValues(JSON.parse(raw))
    } catch {
      /* keep going */
    }
  }
  return unique(raw.split(/[,|;]/).map((part) => part.trim()))
}

export const levenshtein = (a: string, b: string) => {
  if (a === b) return 0
  if (!a.length) return b.length
  if (!b.length) return a.length
  const rows = Array.from({ length: a.length + 1 }, (_, i) => i)
  for (let j = 1; j <= b.length; j++) {
    let prev = rows[0]
    rows[0] = j
    for (let i = 1; i <= a.length; i++) {
      const current = rows[i]
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      rows[i] = Math.min(rows[i] + 1, rows[i - 1] + 1, prev + cost)
      prev = current
    }
  }
  return rows[a.length]
}

export const tokensOf = (value: string) =>
  normalize(value)
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 1)

export const expandQuery = (query: string, synonyms: Array<{ term: string; synonyms: string[] }>) => {
  const normalized = normalize(query)
  const expanded = new Set<string>([normalized, ...tokensOf(normalized)])
  for (const row of synonyms) {
    const group = unique([row.term, ...row.synonyms]).map(normalize)
    if (group.some((item) => normalized.includes(item) || tokensOf(normalized).includes(item))) {
      group.forEach((item) => expanded.add(item))
    }
  }
  return [...expanded]
}

export const matchesSearch = (
  product: DiscoveryProduct,
  query: string,
  synonyms: Array<{ term: string; synonyms: string[] }>,
) => {
  const q = normalize(query)
  if (!q) return true
  const haystack = normalize(product.searchText)
  if (haystack.includes(q) || normalize(product.sku) === q || normalize(product.slug) === q) return true
  const expanded = expandQuery(q, synonyms)
  if (expanded.some((term) => term && haystack.includes(term))) return true
  const hayTokens = tokensOf(haystack)
  return tokensOf(q).every((token) => {
    if (haystack.includes(token)) return true
    const maxDistance = token.length >= 6 ? 2 : token.length >= 4 ? 1 : 0
    return maxDistance > 0 && hayTokens.some((candidate) => levenshtein(token, candidate) <= maxDistance)
  })
}

const selectedValues = (query: DiscoveryQuery, key: FilterKey) =>
  unique([...(query.locked?.[key] ?? []), ...(query.filters[key] ?? [])]).map(slugifyValue)

const productValues = (product: DiscoveryProduct, key: FilterKey) =>
  unique(product.facets[key] ?? []).map(slugifyValue)

export const matchesFilters = (product: DiscoveryProduct, query: DiscoveryQuery, ignore?: FilterKey) => {
  if (query.collection === "offers" && product.discountPercent <= 0) return false
  if (query.collection === "best-sellers" && !product.isBestSeller && product.salesQty <= 0) return false
  if (query.collection === "new-arrivals") {
    const created = product.createdAt ? Date.parse(product.createdAt) : 0
    const recent = created > 0 && Date.now() - created <= 1000 * 60 * 60 * 24 * 90
    if (!product.isNewArrival && !recent) return false
  }
  if (query.collection === "combos" && !product.isCombo) return false
  if (query.collection === "featured" && !product.isFeatured) return false
  if (query.includeCombos === false && product.isCombo) return false

  if (query.categorySlug) {
    const slug = slugifyValue(query.categorySlug)
    const pool = unique([
      ...product.categorySlugs,
      ...product.subcategorySlugs,
      ...(product.facets.category ?? []),
      ...(product.facets.subcategory ?? []),
    ]).map(slugifyValue)
    if (!pool.includes(slug)) return false
  }

  if (query.concernSlug) {
    const slug = slugifyValue(query.concernSlug)
    const pool = unique([
      ...(product.facets.skinConcern ?? []),
      ...(product.facets.hairConcern ?? []),
      ...(product.facets.bodyConcern ?? []),
    ]).map(slugifyValue)
    if (!pool.includes(slug)) return false
  }

  if (ignore !== "price") {
    if (query.priceMin != null && product.finalPrice < query.priceMin) return false
    if (query.priceMax != null && product.finalPrice > query.priceMax) return false
  }

  for (const key of FILTER_KEYS) {
    if (key === "price" || key === ignore) continue
    const selected = selectedValues(query, key)
    if (!selected.length) continue
    const values = productValues(product, key)
    if (key === "availability") {
      const wantsInStock = selected.includes("in-stock") || selected.includes("in_stock")
      const wantsOut = selected.includes("out-of-stock") || selected.includes("out_of_stock")
      if (wantsInStock && !product.available) return false
      if (wantsOut && product.available) return false
      continue
    }
    if (key === "rating") {
      const minRating = Math.max(...selected.map((value) => Number(value.replace("+", "")) || 0))
      if (product.rating < minRating) return false
      continue
    }
    if (key === "discount") {
      const minDiscount = Math.max(...selected.map((value) => Number(String(value).replace(/\D/g, "")) || 0))
      if (product.discountPercent < minDiscount) return false
      continue
    }
    if (!selected.some((value) => values.includes(value))) return false
  }
  return true
}

export const sortProducts = (products: DiscoveryProduct[], sort: DiscoverySort) => {
  const next = [...products]
  const created = (product: DiscoveryProduct) => (product.createdAt ? Date.parse(product.createdAt) : 0)
  switch (sort) {
    case "price-low-high":
      return next.sort((a, b) => a.finalPrice - b.finalPrice || a.name.localeCompare(b.name))
    case "price-high-low":
      return next.sort((a, b) => b.finalPrice - a.finalPrice || a.name.localeCompare(b.name))
    case "highest-rated":
      return next.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount || a.name.localeCompare(b.name))
    case "highest-discount":
      return next.sort((a, b) => b.discountPercent - a.discountPercent || a.finalPrice - b.finalPrice)
    case "new-arrivals":
      return next.sort((a, b) => Number(b.isNewArrival) - Number(a.isNewArrival) || created(b) - created(a))
    case "best-sellers":
      return next.sort((a, b) => b.salesQty - a.salesQty || Number(b.isBestSeller) - Number(a.isBestSeller) || b.rating - a.rating)
    case "popular":
      return next.sort((a, b) => b.salesQty - a.salesQty || b.reviewCount - a.reviewCount || Number(b.isFeatured) - Number(a.isFeatured))
    default:
      return next.sort((a, b) => {
        const score = (product: DiscoveryProduct) =>
          Number(product.isBestSeller) * 40 +
          Number(product.isFeatured) * 20 +
          Number(product.isNewArrival) * 10 +
          product.salesQty * 2 +
          product.rating * 4 +
          product.reviewCount
        return score(b) - score(a) || created(b) - created(a)
      })
  }
}

const optionLabel = (key: FilterKey, value: string) => {
  if (key === "availability") return value === "in-stock" ? "In stock" : "Out of stock"
  if (key === "rating") return `${value.replace("+", "")} stars and up`
  if (key === "discount") return `${value.replace(/\D/g, "")}% and above`
  return value.replace(/-/g, " ").replace(/\b\w/g, (char) => char.toUpperCase())
}

const countOptions = (products: DiscoveryProduct[], key: FilterKey): FilterOption[] => {
  const counts = new Map<string, { label: string; count: number }>()
  for (const product of products) {
    const values = key === "availability"
      ? [product.available ? "in-stock" : "out-of-stock"]
      : key === "rating"
        ? [4, 3, 2].filter((min) => product.rating >= min).map((min) => `${min}+`)
        : key === "discount"
          ? [10, 20, 30, 50].filter((min) => product.discountPercent >= min).map((min) => `${min}`)
          : unique(product.facets[key] ?? []).map(slugifyValue)
    for (const value of values) {
      if (!value) continue
      const current = counts.get(value) ?? { label: optionLabel(key, value), count: 0 }
      current.count += 1
      counts.set(value, current)
    }
  }
  return [...counts.entries()]
    .map(([value, item]) => ({ value, label: item.label, count: item.count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
}

export const relevantFilterKeys = (
  products: DiscoveryProduct[],
  settings: DiscoverySettings,
  categorySlug?: string,
) => {
  const configured = [...settings.filters].sort((a, b) => a.order - b.order)
  return configured
    .filter((item) => item.visible)
    .filter((item) => !item.categorySlugs.length || !categorySlug || item.categorySlugs.includes(categorySlug))
    .map((item) => item.key)
    .filter((key) => {
      if (key === "price") return products.some((product) => product.finalPrice > 0)
      return countOptions(products, key).length > 0
    })
}

export const buildFilters = (
  catalog: DiscoveryProduct[],
  query: DiscoveryQuery,
  settings: DiscoverySettings,
): DiscoveryFilter[] => {
  const scoped = catalog.filter((product) => matchesSearch(product, query.q ?? "", []) && matchesFilters(product, { ...query, filters: query.locked ?? {}, priceMin: undefined, priceMax: undefined }))
  const keys = relevantFilterKeys(scoped, settings, query.categorySlug)
  return keys.map((key) => {
    const matching = catalog.filter((product) => matchesSearch(product, query.q ?? "", []) && matchesFilters(product, query, key))
    if (key === "price") {
      const prices = matching.map((product) => product.finalPrice).filter((price) => price > 0)
      return {
        key,
        label: FILTER_LABELS[key],
        type: "range" as const,
        options: [],
        min: prices.length ? Math.min(...prices) : 0,
        max: prices.length ? Math.max(...prices) : 0,
      }
    }
    return {
      key,
      label: FILTER_LABELS[key],
      type: key === "availability" ? "single" as const : "multi" as const,
      options: countOptions(matching, key),
    }
  }).filter((filter) => filter.type === "range" ? (filter.max ?? 0) > 0 : filter.options.length > 0)
}

export const parseSort = (value: string | null | undefined, fallback: DiscoverySort): DiscoverySort =>
  DISCOVERY_SORTS.includes(value as DiscoverySort) ? (value as DiscoverySort) : fallback

export const defaultSettings = (): DiscoverySettings => ({
  defaultSort: "recommended",
  pageSize: 12,
  filters: FILTER_KEYS.map((key, index) => ({
    key,
    visible: true,
    order: index,
    categorySlugs: [],
  })),
  card: {
    brand: true,
    benefit: true,
    skinType: true,
    netQuantity: true,
    rating: true,
    shadeCount: true,
    sizeCount: true,
    badges: true,
    secondaryImage: true,
  },
  badges: [
    { key: "sale", label: "Sale", enabled: true },
    { key: "best-seller", label: "Best seller", enabled: true },
    { key: "new", label: "New", enabled: true },
    { key: "sold-out", label: "Sold out", enabled: true },
  ],
})

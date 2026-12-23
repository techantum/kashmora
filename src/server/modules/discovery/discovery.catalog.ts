import { displayPackSize } from "@/lib/product-display"
import { FALLBACK_PRODUCT_IMAGE, normalizeMediaUrl } from "@/lib/storefront-products"
import { pgQuery } from "@/src/server/db/pg"
import { overlayStorefrontProducts } from "@/src/server/modules/inventory/inventory.service"
import { listBundlesPublic } from "@/src/server/modules/bundles/bundles.service"
import { getDynamicRankings } from "@/src/server/modules/products/products.service"
import {
  ATTRIBUTE_FILTER_MAP,
  FILTER_KEYS,
  MASTER_FILTER_MAP,
  type DiscoveryProduct,
  type DiscoveryVariant,
  type FilterKey,
} from "./discovery.types"
import { slugifyValue, splitValues, unique } from "./discovery.engine"

const emptyFacets = (): Record<FilterKey, string[]> =>
  Object.fromEntries(FILTER_KEYS.map((key) => [key, [] as string[]])) as Record<FilterKey, string[]>

const num = (value: unknown, fallback = 0) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

const text = (value: unknown) => String(value ?? "").trim()

const addFacet = (facets: Record<FilterKey, string[]>, key: FilterKey, values: Array<string | null | undefined>) => {
  facets[key] = unique([...facets[key], ...values.map((value) => slugifyValue(String(value ?? ""))).filter(Boolean)])
}

const parseVariantAttributes = (value: unknown): Record<string, string> => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {}
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .filter(([key, item]) => key !== "custom" && String(item ?? "").trim())
      .map(([key, item]) => [key, String(item).trim()]),
  )
}

const discountOf = (price: number, mrp: number, stored?: unknown) => {
  const explicit = num(stored)
  if (explicit > 0) return Math.round(explicit)
  if (mrp > price && mrp > 0) return Math.round(((mrp - price) / mrp) * 100)
  return 0
}

const netQuantityOf = (product: Record<string, unknown>, variant?: DiscoveryVariant) => {
  const quantity = text(variant?.weight) || [text(product.netQuantity), text(product.netQuantityUnit)].filter(Boolean).join(" ") || text(product.weight)
  return displayPackSize(quantity)
}

let catalogCache: { at: number; products: DiscoveryProduct[] } | null = null
const CATALOG_TTL_MS = 20_000

export const invalidateDiscoveryCatalog = () => {
  catalogCache = null
}

export const loadDiscoveryCatalog = async (): Promise<DiscoveryProduct[]> => {
  if (catalogCache && Date.now() - catalogCache.at < CATALOG_TTL_MS) return catalogCache.products

  const products = await pgQuery<any[]>(`
      SELECT p.id, p.name, p.slug, p.sku, p.description, p.price, p."basePrice", p."salePrice", p."discountPercent",
             p.thumbnail, p.status, p.type, p.weight, p."isBestSeller", p."isFeatured", p."isNewArrival",
             p."brandId", p."createdAt", p."netQuantity", p."netQuantityUnit", p."keyBenefits", p."shortDescription",
             p."totalStock", p."stockStatus", p."subcategoryId", p."allowReturn"
      FROM "Product" p
      WHERE p.status = 'published' AND p."isActive" = true
    `)
  const categories = await pgQuery<any[]>(`
      SELECT pc."productId", c.id, c.slug, c.name, c."parentId", parent.slug AS "parentSlug"
      FROM "ProductCategory" pc
      JOIN "Category" c ON c.id = pc."categoryId"
      LEFT JOIN "Category" parent ON parent.id = c."parentId"
    `)
  const brands = await pgQuery<any[]>(`SELECT id, name, slug FROM "Brand"`).catch(() => [])
  const variants = await pgQuery<any[]>(`
      SELECT id, "productId", name, sku, price, mrp, stock, "isDefault", weight, "discountPercent", attributes, "netQuantity", "netQuantityUnit"
      FROM "ProductVariant"
    `).catch(() => [])
  const images = await pgQuery<any[]>(`
      SELECT "productId", url, position, "isPrimary"
      FROM "ProductImage"
      ORDER BY position ASC
    `).catch(() => [])
  const tags = await pgQuery<any[]>(`
      SELECT pt."productId", t.name
      FROM "ProductTag" pt
      JOIN "Tag" t ON t.id = pt."tagId"
    `).catch(() => [])
  const masters = await pgQuery<any[]>(`
      SELECT pma."productId", mv.label, mv.value, mg.key AS "groupKey"
      FROM product_master_assignment pma
      JOIN master_values mv ON mv.id = pma."masterValueId"
      JOIN master_groups mg ON mg.id = mv.group_id
    `).catch(() => [])
  const attributes = await pgQuery<any[]>(`
      SELECT pav."productId", pav.value, a.code, a.name
      FROM "ProductAttributeValue" pav
      JOIN "AttributeDef" a ON a.id = pav."attributeId"
    `).catch(() => [])
  const ingredients = await pgQuery<any[]>(`
      SELECT pi."productId", i.name, i.slug
      FROM product_ingredient pi
      JOIN ingredient i ON i.id = pi."ingredientId"
    `).catch(() => [])
  const certifications = await pgQuery<any[]>(`SELECT "productId", name FROM product_certification`).catch(() => [])
  const claims = await pgQuery<any[]>(`SELECT "productId", "claimKey", label FROM product_claim WHERE approved = true`).catch(() => [])
  const reviews = await pgQuery<any[]>(`
      SELECT "productId", AVG(rating)::float AS rating, COUNT(*)::int AS "reviewCount"
      FROM "ProductReview"
      WHERE status = 'published'
      GROUP BY "productId"
    `).catch(() => [])
  const sales = await pgQuery<any[]>(`
      SELECT oi."productId", SUM(oi.quantity)::int AS qty
      FROM "OrderItem" oi
      JOIN "Order" o ON o.id = oi."orderId"
      WHERE o.status NOT IN ('cancelled', 'pending')
      GROUP BY oi."productId"
    `).catch(() => [])
  const rankings = await getDynamicRankings().catch(() => ({ bestSellerIds: new Set<string>(), trendingIds: new Set<string>() }))
  const bundles = await listBundlesPublic({ page: 1, limit: 100 }).catch(() => ({ items: [] }))

  const brandById = new Map(brands.map((row) => [String(row.id), row]))
  const variantsByProduct = groupBy(variants, "productId")
  const imagesByProduct = groupBy(images, "productId")
  const tagsByProduct = groupBy(tags, "productId")
  const mastersByProduct = groupBy(masters, "productId")
  const attributesByProduct = groupBy(attributes, "productId")
  const ingredientsByProduct = groupBy(ingredients, "productId")
  const certsByProduct = groupBy(certifications, "productId")
  const claimsByProduct = groupBy(claims, "productId")
  const categoriesByProduct = groupBy(categories, "productId")
  const reviewByProduct = new Map(reviews.map((row) => [String(row.productId), row]))
  const salesByProduct = new Map(sales.map((row) => [String(row.productId), num(row.qty)]))

  const hydrated = products.map((row) => {
    const id = String(row.id)
    const productVariants = (variantsByProduct.get(id) ?? []).map((variant) => {
      const attrs = parseVariantAttributes(variant.attributes)
      const price = num(variant.price)
      const mrp = num(variant.mrp, price)
      return {
        id: String(variant.id),
        name: text(variant.name),
        sku: text(variant.sku) || text(row.sku),
        price,
        mrp,
        stock: num(variant.stock),
        isDefault: Boolean(variant.isDefault),
        weight: text(variant.netQuantity) ? [text(variant.netQuantity), text(variant.netQuantityUnit)].filter(Boolean).join(" ") : text(variant.weight) || text(variant.name),
        discountPercent: variant.discountPercent == null ? null : num(variant.discountPercent),
        attributes: attrs,
      } satisfies DiscoveryVariant
    })
    return {
      ...row,
      variants: productVariants,
    }
  })

  const withStock = await overlayStorefrontProducts(hydrated)
  const discoveryProducts = withStock.map((row) => toDiscoveryProduct(row, {
    brandById,
    images: imagesByProduct.get(String(row.id)) ?? [],
    tags: tagsByProduct.get(String(row.id)) ?? [],
    masters: mastersByProduct.get(String(row.id)) ?? [],
    attributes: attributesByProduct.get(String(row.id)) ?? [],
    ingredients: ingredientsByProduct.get(String(row.id)) ?? [],
    certifications: certsByProduct.get(String(row.id)) ?? [],
    claims: claimsByProduct.get(String(row.id)) ?? [],
    categories: categoriesByProduct.get(String(row.id)) ?? [],
    review: reviewByProduct.get(String(row.id)),
    salesQty: salesByProduct.get(String(row.id)) ?? 0,
    rankings,
  }))

  const comboProducts = ((bundles as any).items ?? []).map(toComboProduct)
  const catalog = [...discoveryProducts, ...comboProducts]
  catalogCache = { at: Date.now(), products: catalog }
  return catalog
}

const groupBy = (rows: any[], key: string) => {
  const map = new Map<string, any[]>()
  for (const row of rows) {
    const id = String(row[key] ?? "")
    if (!id) continue
    const list = map.get(id) ?? []
    list.push(row)
    map.set(id, list)
  }
  return map
}

const toDiscoveryProduct = (
  row: any,
  extra: {
    brandById: Map<string, any>
    images: any[]
    tags: any[]
    masters: any[]
    attributes: any[]
    ingredients: any[]
    certifications: any[]
    claims: any[]
    categories: any[]
    review?: any
    salesQty: number
    rankings: { bestSellerIds: Set<string>; trendingIds: Set<string> }
  },
): DiscoveryProduct => {
  const facets = emptyFacets()
  const categorySlugs = unique(extra.categories.map((item) => item.slug))
  const subcategorySlugs = unique(extra.categories.filter((item) => item.parentId).map((item) => item.slug))
  const parentSlugs = unique(extra.categories.map((item) => item.parentSlug || (!item.parentId ? item.slug : "")))
  addFacet(facets, "category", parentSlugs.length ? parentSlugs : categorySlugs)
  addFacet(facets, "subcategory", subcategorySlugs)
  const brand = extra.brandById.get(String(row.brandId ?? ""))
  if (brand) addFacet(facets, "brand", [brand.slug || brand.name])

  for (const master of extra.masters) {
    const key = MASTER_FILTER_MAP[String(master.groupKey)]
    if (key) addFacet(facets, key, [master.value || master.label])
  }
  for (const attribute of extra.attributes) {
    const key = ATTRIBUTE_FILTER_MAP[String(attribute.code ?? "").toLowerCase()]
    if (key) addFacet(facets, key, splitValues(attribute.value))
  }
  addFacet(facets, "ingredient", extra.ingredients.map((item) => item.slug || item.name))
  addFacet(facets, "certification", extra.certifications.map((item) => item.name))
  addFacet(facets, "certification", extra.claims.map((item) => item.claimKey || item.label))

  const variants: DiscoveryVariant[] = (row.variants ?? []).map((variant: any) => ({
    ...variant,
    stock: num(variant.stock),
    price: num(variant.price),
    mrp: num(variant.mrp, num(variant.price)),
  }))
  for (const variant of variants) {
    for (const [rawKey, value] of Object.entries(variant.attributes ?? {})) {
      const key = ATTRIBUTE_FILTER_MAP[rawKey.toLowerCase()]
      if (key) addFacet(facets, key, [value])
    }
    if (variant.weight) {
      addFacet(facets, "size", [variant.weight])
      if (/ml/i.test(variant.weight)) addFacet(facets, "volume", [variant.weight])
      if (/\bg\b|kg/i.test(variant.weight)) addFacet(facets, "weight", [variant.weight])
    }
  }

  const defaultVariant = variants.find((item) => item.isDefault && item.stock > 0) ?? variants.find((item) => item.stock > 0) ?? variants[0]
  const price = defaultVariant?.price || num(row.salePrice ?? row.price)
  const oldPrice = defaultVariant?.mrp || num(row.basePrice ?? price)
  const finalPrice = price
  const stock = variants.length ? variants.reduce((sum, variant) => sum + variant.stock, 0) : num(row.totalStock ?? row.stock)
  const available = stock > 0
  addFacet(facets, "availability", [available ? "in-stock" : "out-of-stock"])
  const discountPercent = discountOf(finalPrice, oldPrice, defaultVariant?.discountPercent ?? row.discountPercent)
  if (discountPercent > 0) addFacet(facets, "discount", [String(discountPercent)])
  const rating = num(extra.review?.rating)
  const reviewCount = num(extra.review?.reviewCount)
  if (rating > 0) addFacet(facets, "rating", [`${Math.floor(rating)}+`])

  const gallery = unique([
    normalizeMediaUrl(row.thumbnail),
    ...extra.images.map((image) => normalizeMediaUrl(image.url)),
  ].filter((url): url is string => Boolean(url)))
  const image = gallery[0] ?? FALLBACK_PRODUCT_IMAGE
  const secondaryImage = gallery.find((url) => url !== image) ?? null
  const shadeValues = unique([...(facets.shade ?? []), ...(facets.colour ?? [])])
  const sizeValues = unique([...(facets.size ?? []), ...(facets.volume ?? []), ...(facets.weight ?? []), ...(facets.packSize ?? [])])
  const isBestSeller = Boolean(row.isBestSeller) || extra.rankings.bestSellerIds.has(String(row.id))
  const isFeatured = Boolean(row.isFeatured) || extra.rankings.trendingIds.has(String(row.id))
  const isNewArrival = Boolean(row.isNewArrival)
  const badges = [
    !available ? { key: "sold-out", label: "Sold out" } : null,
    discountPercent > 0 ? { key: "sale", label: "Sale" } : null,
    isBestSeller ? { key: "best-seller", label: "Best seller" } : null,
    isNewArrival ? { key: "new", label: "New" } : null,
    ...extra.claims.map((claim) => ({ key: String(claim.claimKey), label: String(claim.label) })),
  ].filter((item): item is { key: string; label: string } => Boolean(item))

  const skinTypes = extra.masters.filter((item) => item.groupKey === "SKIN_TYPE").map((item) => item.label)
  const benefits = extra.masters.filter((item) => item.groupKey === "PRODUCT_BENEFIT").map((item) => item.label)
  const primaryBenefit = benefits[0] || text(row.keyBenefits).split(/[.\n]/)[0] || null
  const tags = extra.tags.map((item) => text(item.name)).filter(Boolean)
  const netQuantity = netQuantityOf(row, defaultVariant)
  if (netQuantity) {
    addFacet(facets, "size", [netQuantity])
    if (/ml/i.test(netQuantity)) addFacet(facets, "volume", [netQuantity])
    if (/\bg\b|kg/i.test(netQuantity)) addFacet(facets, "weight", [netQuantity])
    addFacet(facets, "packSize", [netQuantity])
  }

  const searchText = unique([
    row.name,
    row.sku,
    row.slug,
    brand?.name,
    ...categorySlugs,
    ...extra.categories.map((item) => item.name),
    ...tags,
    ...extra.ingredients.map((item) => item.name),
    ...extra.masters.map((item) => item.label),
    ...extra.attributes.map((item) => item.value),
    primaryBenefit,
    text(row.description),
    text(row.shortDescription),
    ...variants.map((variant) => `${variant.name} ${variant.sku} ${Object.values(variant.attributes).join(" ")}`),
  ]).join(" ")

  return {
    id: String(row.id),
    name: text(row.name),
    slug: text(row.slug),
    sku: text(row.sku),
    productKind: variants.length || row.type === "variant" ? "variant" : "simple",
    brand: brand?.name ?? null,
    brandSlug: brand?.slug ?? null,
    image,
    secondaryImage,
    gallery: gallery.length ? gallery : [FALLBACK_PRODUCT_IMAGE],
    price: finalPrice,
    oldPrice,
    finalPrice,
    discountPercent,
    stock,
    stockStatus: available ? "in_stock" : "out_of_stock",
    available,
    isBestSeller,
    isFeatured,
    isNewArrival,
    isCombo: false,
    createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : null,
    salesQty: extra.salesQty,
    rating,
    reviewCount,
    allowReturn: row.allowReturn !== false,
    netQuantity,
    primaryBenefit,
    skinTypes,
    shadeCount: shadeValues.length || (variants.length > 1 && shadeValues.length === 0 ? 0 : shadeValues.length),
    sizeCount: sizeValues.length > 1 ? sizeValues.length : variants.length > 1 ? variants.length : sizeValues.length,
    requiresSelection: variants.length > 1,
    badges,
    category: categorySlugs[0] ?? "all",
    categorySlugs,
    subcategorySlugs,
    tags,
    searchText,
    facets,
    variants,
    labels: [],
    description: text(row.description),
    weight: netQuantity,
    status: "published",
  }
}

const toComboProduct = (bundle: any): DiscoveryProduct => {
  const facets = emptyFacets()
  const price = num(bundle.effectivePrice ?? bundle.comboPrice)
  const oldPrice = num(bundle.dynamicPrice ?? price)
  const available = Boolean(bundle.isAvailable) && num(bundle.maxPurchasableQty) > 0
  addFacet(facets, "availability", [available ? "in-stock" : "out-of-stock"])
  addFacet(facets, "category", ["combos"])
  const discountPercent = discountOf(price, oldPrice)
  const image = normalizeMediaUrl(bundle.image) ?? FALLBACK_PRODUCT_IMAGE
  return {
    id: String(bundle.id),
    name: text(bundle.name),
    slug: text(bundle.slug),
    sku: `BUNDLE-${String(bundle.id).slice(0, 8).toUpperCase()}`,
    productKind: "simple",
    brand: null,
    brandSlug: null,
    image,
    secondaryImage: null,
    gallery: [image],
    price,
    oldPrice,
    finalPrice: price,
    discountPercent,
    stock: available ? num(bundle.maxPurchasableQty) : 0,
    stockStatus: available ? "in_stock" : "out_of_stock",
    available,
    isBestSeller: false,
    isFeatured: false,
    isNewArrival: false,
    isCombo: true,
    createdAt: bundle.createdAt ? new Date(bundle.createdAt).toISOString() : null,
    salesQty: 0,
    rating: 0,
    reviewCount: 0,
    netQuantity: `${num(bundle.includedProductsCount)} items`,
    primaryBenefit: text(bundle.description) || "Combo kit",
    skinTypes: [],
    shadeCount: 0,
    sizeCount: 0,
    requiresSelection: false,
    badges: available ? [{ key: "combo", label: "Combo" }] : [{ key: "sold-out", label: "Sold out" }],
    category: "combos",
    categorySlugs: ["combos"],
    subcategorySlugs: [],
    tags: ["combo"],
    searchText: `${bundle.name} ${bundle.slug} combo kit`,
    facets,
    variants: [],
    labels: [],
    description: text(bundle.description),
    weight: `${num(bundle.includedProductsCount)} items`,
    status: "published",
  }
}

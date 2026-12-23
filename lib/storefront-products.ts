import { parseVariantAttributes, type ProductPdpData } from "@/lib/product-pdp"
import type { VariantAttributes } from "@/src/server/modules/products/product-management.types"

export type StorefrontProduct = {
  id: string
  name: string
  slug: string
  sku: string
  productKind: "simple" | "variant"
  price: number
  oldPrice: number
  stockStatus?: string
  stock?: number
  shelfLife?: string | null
  minRemainingShelfLifeDays?: number | null
  lowStock?: boolean
  showLowStock?: boolean
  requiresExpiry?: boolean
  description: string
  image: string
  status: string
  gallery: string[]
  amazonLink: string | null
  videoUrl: string | null
  weight: string
  type: "veg" | "non-veg"
  saleName?: string | null
  isFeatured?: boolean
  isNewArrival?: boolean
  spiceLevel: string | null
  preparationType: string | null
  isBestSeller?: boolean
  tags?: Array<{ tag: { name: string } }>
  category: string
  categorySlugs?: string[]
  labels: Array<{ label: string; color: string | null }>
  features: Array<{ title: string; icon: string | null }>
  details: Array<{ title: string; content: string }>
  sections: Array<{ id: string; title: string; description: string; sort_order: number; is_active: boolean }>
  variants: Array<{
    id: string
    name: string
    weight: string
    price: number
    sku: string
    stock: number
    isDefault: boolean
    discountPercent?: number | null
    mrp?: number | null
    promotion?: { name: string; kind: string } | null
    lowStock?: boolean
    outOfStock?: boolean
    attributes?: VariantAttributes
    netQuantity?: string | null
    netQuantityUnit?: string | null
    unitPrice?: number | null
    images?: Array<{ url: string; role?: string | null; mediaType?: "image" | "video"; variantId?: string | null }>
  }>
  discountPercent?: number | null
  finalPrice?: number | null
  promotion?: { name: string; kind: string } | null
  brand?: string | null
  shortDescription?: string | null
  netQuantity?: string | null
  allowReturn?: boolean
  pdp?: ProductPdpData
}

type ApiProduct = {
  id: string
  name: string
  slug: string
  sku: string
  description?: string
  stockStatus?: string
  totalStock?: number
  shelfLife?: string | null
  minRemainingShelfLifeDays?: number | null
  lowStock?: boolean
  showLowStock?: boolean
  requiresExpiry?: boolean
  price: string | number
  basePrice?: string | number | null
  salePrice?: string | number | null
  discountPercent?: string | number | null
  finalPrice?: string | number | null
  promotion?: { name: string; kind: string } | null
  thumbnail?: string | null
  videoUrl?: string | null
  isBestSeller?: boolean
  amazonLink?: string | null
  isFeatured?: boolean
  isNewArrival?: boolean
  status?: string
  images?: Array<{ url: string }>
  type?: "simple" | "variant"
  saleName?: string | null
  weight?: string | null
    spiceLevel: string | null
  preparationType: string | null
  variants?: Array<{
    id: string
    name: string
    weight?: string | null
    price: string | number
    sku: string
    stock: number
    isDefault?: boolean
    discountPercent?: number | null
    mrp?: number | null
    promotion?: { name: string; kind: string } | null
    lowStock?: boolean
    outOfStock?: boolean
    attributes?: unknown
    netQuantity?: string | null
    netQuantityUnit?: string | null
    unitPrice?: number | null
    images?: Array<{ url: string; role?: string | null; mediaType?: "image" | "video"; variantId?: string | null }>
  }>
  brand?: { name?: string | null } | string | null
  shortDescription?: string | null
  netQuantity?: string | null
  netQuantityUnit?: string | null
  allowReturn?: boolean
  pdp?: ProductPdpData
  tags?: Array<{ tag: { name: string } }>
  labels?: Array<{ label: string; color: string | null }>
  features?: Array<{ title: string; icon: string | null }>
  details?: Array<{ title: string; content: string }>
  sections?: Array<{ id: string; title: string; description: string; sort_order: number; is_active: boolean }>
  categories?: Array<{ category: { slug: string } }>
}

/** Served from `public/fallback-product.png` — Kashmora placeholder when media is missing or fails. */
export const FALLBACK_PRODUCT_IMAGE = "/fallback-product.png"

const DEFAULT_IMAGE = FALLBACK_PRODUCT_IMAGE

const toLocalUploadsPath = (value: string) => {
  const clean = value.replace(/^\/+/, "")
  return clean ? `/api/v1/uploads/${clean}` : null
}

export const normalizeMediaUrl = (value: string | null | undefined) => {
  const raw = (value ?? "").trim()
  if (!raw) return null
  // Keep local upload-proxy URLs as-is in local/dev.
  if (raw.startsWith("/api/v1/uploads/")) {
    return raw
  }
  // Local assets (or already-local paths) should be returned as-is.
  if (raw.startsWith("/")) return raw
  if (/^https?:\/\//i.test(raw)) {
    try {
      const parsed = new URL(raw)
      if (parsed.origin === process.env.NEXT_PUBLIC_CDN_ORIGIN) {
        // CDN may be unavailable in local/dev; rewrite to local uploads route.
        return toLocalUploadsPath(parsed.pathname)
      }
      return raw
    } catch {
      return null
    }
  }
  // Handle plain relative media keys/paths coming from legacy rows.
  return toLocalUploadsPath(raw)
}

export const toStorefrontProduct = (p: ApiProduct): StorefrontProduct => {
  const variants = p.variants ?? []
  const firstVariant = variants[0]
  const id = String((p as any).id ?? "").trim() || "0"
  const name = String((p as any).name ?? "").trim() || "Unknown Product"
  const slug =
    String((p as any).slug ?? "")
      .trim()
      .toLowerCase() || `product-${id}`
  const rawSku = String((p as any).sku ?? "").trim()
  const sku = rawSku || slug.replace(/-/g, "").slice(0, 12).toUpperCase() || `SKU${id.slice(0, 6).toUpperCase()}`

  const sale = Number(p.price ?? firstVariant?.price ?? 0)
  const oldPrice = Number(p.basePrice ?? sale)
  const tags = (p.tags ?? [])
    .map((t: any) => String(t?.tag?.name ?? t?.name ?? "").trim().toLowerCase())
    .filter(Boolean)
  const isVeg = tags.some((t) => t === "veg" || t === "vegetarian")
  const sections =
    (p.sections ?? [])
      .filter((s) => s.is_active)
      .sort((a, b) => a.sort_order - b.sort_order) ??
    []
  const fallbackDetails = p.details ?? []
  const normalizedThumb = normalizeMediaUrl(p.thumbnail)
  const normalizedGallery = (p.images ?? [])
    .filter((i) => (i as { mediaType?: string }).mediaType !== "video")
    .map((i) => normalizeMediaUrl(i.url))
    .filter((url): url is string => Boolean(url))

  const categorySlug = (() => {
    const c0: any = (p as any).categories?.[0]
    if (!c0) return "all"
    const direct = String(c0.slug ?? "").trim()
    if (direct) return direct
    const nested = String(c0.category?.slug ?? "").trim()
    if (nested) return nested
    return "all"
  })()
  return {
    id,
    name,
    slug,
    status: p.status ?? "published",
    sku,
    productKind: p.type ?? (variants.length ? "variant" : "simple"),
    price: sale || 0,
    stockStatus: p.stockStatus ?? "out_of_stock",
    stock: p.type === "variant" ? 0 : p.totalStock || 0,
    shelfLife: p.shelfLife ?? null,
    minRemainingShelfLifeDays: p.minRemainingShelfLifeDays ?? null,
    lowStock: Boolean(p.lowStock),
    showLowStock: p.showLowStock !== false,
    requiresExpiry: p.requiresExpiry !== false,
    oldPrice: oldPrice || 0,
    discountPercent: p.discountPercent ? Number(p.discountPercent) : null,
    finalPrice: p.finalPrice ? Number(p.finalPrice) : null,
    promotion: p.promotion ?? null,
    description: p.description ?? "",
    image: normalizedThumb ?? normalizedGallery[0] ?? DEFAULT_IMAGE,
    gallery: normalizedGallery ?? [DEFAULT_IMAGE],
    videoUrl: p.videoUrl ?? null,
    weight: (p.type ?? (variants.length ? "variant" : "simple")) === "variant"
      ? (firstVariant?.weight ?? firstVariant?.name ?? "")
      : (p.weight ?? ""),
    type: isVeg ? "veg" : "non-veg",
    category: categorySlug,
    categorySlugs: (p.categories ?? []).map(c => c.category?.slug).filter(Boolean),
    labels: p.labels ?? [],
    isBestSeller: p.isBestSeller ?? false,
    tags: p.tags ?? [],
    amazonLink: p.amazonLink ?? null,
    isFeatured: p.isFeatured ?? false,
    isNewArrival: p.isNewArrival ?? false,
      spiceLevel: p.spiceLevel ?? null,
  preparationType: p.preparationType ?? null,
    features: p.features ?? [],
    saleName:p?.saleName ?? null,
    details:
      sections.length > 0
        ? sections.map((s) => ({ title: s.title, content: s.description }))
        : fallbackDetails,
    sections,
    variants: variants.map((v) => ({
      id: String((v as any).id ?? "").trim() || crypto.randomUUID(),
      name: String((v as any).name ?? "").trim() || "",
      weight: v.weight ?? v.name ?? "",
      mrp: Number(v.mrp) || 0,
      sku: String((v as any).sku ?? "").trim() || sku,
      stock: v.stock ?? 0,
      isDefault: Boolean(v.isDefault),
      lowStock: Boolean(v.lowStock),
      outOfStock: Boolean(v.outOfStock) || (v.stock ?? 0) <= 0,
      discountPercent: v.discountPercent ? Number(v.discountPercent) : null,
      price: v.price ? Number(v.price) : 0,
      promotion: v.promotion ?? null,
      attributes: parseVariantAttributes((v as any).attributes),
      netQuantity: (v as any).netQuantity ?? null,
      netQuantityUnit: (v as any).netQuantityUnit ?? null,
      unitPrice: (v as any).unitPrice == null ? null : Number((v as any).unitPrice),
      images: (v as any).images ?? [],
    })) || [],
    brand: typeof p.brand === "string" ? p.brand : p.brand?.name ?? p.pdp?.brandName ?? null,
    shortDescription: p.shortDescription ?? p.pdp?.shortDescription ?? null,
    netQuantity: p.netQuantity ?? p.pdp?.netQuantity ?? null,
    allowReturn: p.allowReturn !== false && p.pdp?.allowReturn !== false,
    pdp: p.pdp,
  }
}

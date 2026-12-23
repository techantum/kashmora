export const DISCOVERY_SORTS = [
  "recommended",
  "popular",
  "best-sellers",
  "new-arrivals",
  "price-low-high",
  "price-high-low",
  "highest-rated",
  "highest-discount",
] as const

export type DiscoverySort = (typeof DISCOVERY_SORTS)[number]

export const FILTER_KEYS = [
  "category",
  "subcategory",
  "brand",
  "price",
  "discount",
  "skinType",
  "hairType",
  "skinConcern",
  "hairConcern",
  "bodyConcern",
  "ingredient",
  "benefit",
  "formulation",
  "texture",
  "finish",
  "shade",
  "colour",
  "undertone",
  "spf",
  "fragrance",
  "gender",
  "certification",
  "size",
  "volume",
  "weight",
  "packSize",
  "rating",
  "availability",
] as const

export type FilterKey = (typeof FILTER_KEYS)[number]

export const FILTER_LABELS: Record<FilterKey, string> = {
  category: "Category",
  subcategory: "Subcategory",
  brand: "Brand",
  price: "Price range",
  discount: "Discount",
  skinType: "Skin type",
  hairType: "Hair type",
  skinConcern: "Skin concern",
  hairConcern: "Hair concern",
  bodyConcern: "Body concern",
  ingredient: "Ingredients",
  benefit: "Product benefits",
  formulation: "Formulation",
  texture: "Texture",
  finish: "Finish",
  shade: "Shade",
  colour: "Colour",
  undertone: "Undertone",
  spf: "SPF",
  fragrance: "Fragrance",
  gender: "Gender suitability",
  certification: "Certifications",
  size: "Size",
  volume: "Volume",
  weight: "Weight",
  packSize: "Pack size",
  rating: "Customer ratings",
  availability: "Availability",
}

export const ATTRIBUTE_FILTER_MAP: Record<string, FilterKey> = {
  skin_type: "skinType",
  hair_type: "hairType",
  skin_concern: "skinConcern",
  hair_concern: "hairConcern",
  body_concern: "bodyConcern",
  ingredient: "ingredient",
  ingredients: "ingredient",
  product_benefit: "benefit",
  benefit: "benefit",
  benefits: "benefit",
  formulation: "formulation",
  texture: "texture",
  finish: "finish",
  shade: "shade",
  colour: "colour",
  color: "colour",
  undertone: "undertone",
  spf: "spf",
  spf_value: "spf",
  fragrance: "fragrance",
  gender: "gender",
  certification: "certification",
  certifications: "certification",
  size: "size",
  volume: "volume",
  weight: "weight",
  pack_size: "packSize",
  pack_count: "packSize",
  packsize: "packSize",
}

export const MASTER_FILTER_MAP: Record<string, FilterKey> = {
  SKIN_TYPE: "skinType",
  HAIR_TYPE: "hairType",
  SKIN_CONCERN: "skinConcern",
  HAIR_CONCERN: "hairConcern",
  BODY_CONCERN: "bodyConcern",
  PRODUCT_BENEFIT: "benefit",
  PRODUCT_FORMULATION: "formulation",
  PRODUCT_TEXTURE: "texture",
  PRODUCT_FINISH: "finish",
  SHADE: "shade",
  SKIN_UNDERTONE: "undertone",
  SPF_VALUE: "spf",
  FRAGRANCE: "fragrance",
  GENDER: "gender",
  CERTIFICATION: "certification",
}

export const LANDING_SLUGS = [
  "skin-type",
  "hair-type",
  "concern",
  "ingredient",
  "brand",
  "offers",
  "best-sellers",
  "new-arrivals",
  "combos",
] as const

export type LandingSlug = (typeof LANDING_SLUGS)[number]

export type DiscoveryCollection =
  | "all"
  | "offers"
  | "best-sellers"
  | "new-arrivals"
  | "combos"
  | "featured"

export type DiscoveryVariant = {
  id: string
  name: string
  sku: string
  price: number
  mrp: number
  stock: number
  isDefault: boolean
  weight: string
  discountPercent: number | null
  attributes: Record<string, string>
}

export type DiscoveryProduct = {
  id: string
  name: string
  slug: string
  sku: string
  productKind: "simple" | "variant"
  brand: string | null
  brandSlug: string | null
  image: string
  secondaryImage: string | null
  gallery: string[]
  price: number
  oldPrice: number
  finalPrice: number
  discountPercent: number
  stock: number
  stockStatus: string
  available: boolean
  isBestSeller: boolean
  isFeatured: boolean
  isNewArrival: boolean
  isCombo: boolean
  createdAt: string | null
  salesQty: number
  rating: number
  reviewCount: number
  allowReturn?: boolean
  netQuantity: string
  primaryBenefit: string | null
  skinTypes: string[]
  shadeCount: number
  sizeCount: number
  requiresSelection: boolean
  badges: Array<{ key: string; label: string }>
  category: string
  categorySlugs: string[]
  subcategorySlugs: string[]
  tags: string[]
  searchText: string
  facets: Record<FilterKey, string[]>
  variants: DiscoveryVariant[]
  labels: Array<{ label: string; color: string | null }>
  description: string
  weight: string
  status: string
}

export type FilterOption = {
  value: string
  label: string
  count: number
}

export type DiscoveryFilter = {
  key: FilterKey
  label: string
  type: "multi" | "range" | "single"
  options: FilterOption[]
  min?: number
  max?: number
}

export type DiscoveryQuery = {
  q?: string
  collection?: DiscoveryCollection
  sort?: DiscoverySort
  page?: number
  pageSize?: number
  priceMin?: number
  priceMax?: number
  filters: Partial<Record<FilterKey, string[]>>
  locked?: Partial<Record<FilterKey, string[]>>
  categorySlug?: string
  concernSlug?: string
  includeCombos?: boolean
  trackSearch?: boolean
}

export type DiscoveryCardVisibility = {
  brand: boolean
  benefit: boolean
  skinType: boolean
  netQuantity: boolean
  rating: boolean
  shadeCount: boolean
  sizeCount: boolean
  badges: boolean
  secondaryImage: boolean
}

export type DiscoveryBadgeConfig = {
  key: string
  label: string
  enabled: boolean
}

export type DiscoveryFilterConfig = {
  key: FilterKey
  visible: boolean
  order: number
  categorySlugs: string[]
}

export type DiscoverySettings = {
  defaultSort: DiscoverySort
  pageSize: number
  filters: DiscoveryFilterConfig[]
  card: DiscoveryCardVisibility
  badges: DiscoveryBadgeConfig[]
}

export type DiscoveryLanding = {
  slug: string
  title: string
  intro: string | null
  description: string | null
  banner: string | null
  seoTitle: string | null
  metaDescription: string | null
  defaultSort: DiscoverySort
  relatedProductIds: string[]
  isPublished: boolean
}

export type SearchSuggestion = {
  type: "product" | "category" | "ingredient" | "concern" | "brand" | "query"
  label: string
  href: string
  image?: string | null
  meta?: string | null
}

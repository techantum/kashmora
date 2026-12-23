export const MEDIA_ROLES = [
  "front",
  "back",
  "packaging",
  "label",
  "texture",
  "benefits_infographic",
  "ingredients_infographic",
  "howto_infographic",
  "application_video",
  "shade_swatch",
  "skin_tone_preview",
  "before_after",
  "lifestyle",
  "usage",
  "gallery",
] as const

export type MediaRole = (typeof MEDIA_ROLES)[number]

export const RELATION_TYPES = [
  "related",
  "frequently_bought_together",
  "complementary",
  "alternative",
  "complete_routine",
] as const

export type RelationType = (typeof RELATION_TYPES)[number]

export const CLAIM_BADGES = [
  { key: "vegan", label: "Vegan" },
  { key: "cruelty_free", label: "Cruelty-Free" },
  { key: "dermatologically_tested", label: "Dermatologically Tested" },
  { key: "paraben_free", label: "Paraben-Free" },
  { key: "sulphate_free", label: "Sulphate-Free" },
  { key: "fragrance_free", label: "Fragrance-Free" },
  { key: "alcohol_free", label: "Alcohol-Free" },
  { key: "non_comedogenic", label: "Non-Comedogenic" },
  { key: "organic", label: "Organic" },
  { key: "clinically_tested", label: "Clinically Tested" },
] as const

export const VARIANT_ATTRIBUTE_KEYS = [
  "size",
  "volume",
  "weight",
  "shade",
  "colour",
  "undertone",
  "fragrance",
  "packSize",
  "material",
] as const

export type VariantAttributes = {
  size?: string
  volume?: string
  weight?: string
  shade?: string
  colour?: string
  undertone?: string
  fragrance?: string
  packSize?: string
  material?: string
  custom?: Array<{ key: string; value: string }>
}

export type ProductMediaItem = {
  id?: string
  url: string
  alt?: string | null
  caption?: string | null
  role?: string | null
  position: number
  isPrimary?: boolean
  variantId?: string | null
  variantSku?: string | null
  mediaType?: "image" | "video"
  thumbnailUrl?: string | null
}

export type ProductVariantManagement = {
  id?: string
  name: string
  sku: string
  barcode?: string | null
  price: number
  mrp?: number | null
  discountPercent?: number | null
  costPrice?: number | null
  taxConfig?: Record<string, unknown>
  stock: number
  isDefault?: boolean
  status?: string
  netQuantity?: string | null
  netQuantityUnit?: string | null
  measurementUnit?: string | null
  unitPrice?: number | null
  shippingWeight?: string | null
  shippingWeightUnit?: string | null
  lengthCm?: number | null
  widthCm?: number | null
  heightCm?: number | null
  weight?: string | null
  attributes?: VariantAttributes
  lowStockThreshold?: number | null
  trackInventory?: boolean
  images?: ProductMediaItem[]
}

export type ProductIngredientDetail = {
  id?: string
  variantId?: string | null
  variantSku?: string | null
  ingredientId?: string | null
  name: string
  percentage?: number | null
  percentageVerified?: boolean
  benefits?: string | null
  description?: string | null
  precautions?: string | null
  sortOrder?: number
  isKey?: boolean
}

export type ProductFaqItem = {
  id?: string
  question: string
  answer: string
  sortOrder: number
  isPublished: boolean
}

export type ProductClaimItem = {
  id?: string
  claimKey: string
  label: string
  supportingInfo?: string | null
  documentUrl?: string | null
  approved?: boolean
}

export type ProductCertificationItem = {
  id?: string
  name: string
  documentUrl?: string | null
  licenceNumber?: string | null
  sortOrder?: number
}

export type ProductUsageProfile = {
  steps: Array<{ title: string; instruction: string; imageUrl?: string | null; videoUrl?: string | null }>
  recommendedQuantity?: string | null
  applicationArea?: string | null
  usageTime?: string | null
  usageFrequency?: string | null
  routineStep?: string | null
  precautions?: string | null
  storageInstructions?: string | null
  patchTestInstructions?: string | null
  expectedResults?: string | null
  expectedResultsSubstantiated?: boolean
  beforeAfterApproved?: boolean
}

export type ProductManagementProfile = {
  productId: string
  shortDescription?: string | null
  productTypeLabel?: string | null
  brandId?: string | null
  categoryId?: string | null
  subcategoryId?: string | null
  additionalCategoryIds: string[]
  collectionIds: string[]
  isNewArrival: boolean
  isTrending: boolean
  netQuantity?: string | null
  netQuantityUnit?: string | null
  shippingWeight?: string | null
  shippingWeightUnit?: string | null
  lengthCm?: number | null
  widthCm?: number | null
  heightCm?: number | null
  lowStockThreshold?: number | null
  trackInventory: boolean
  deliveryRestrictions?: string | null
  manufacturerName?: string | null
  manufacturerAddress?: string | null
  marketerName?: string | null
  marketerAddress?: string | null
  importerName?: string | null
  importerAddress?: string | null
  countryOfOrigin?: string | null
  customerCareEmail?: string | null
  customerCarePhone?: string | null
  periodAfterOpening?: string | null
  licenceInfo?: string | null
  authenticityDetails?: string | null
  canonicalUrl?: string | null
  socialImage?: string | null
  scheduledPublishAt?: string | null
  fullIngredientList?: string | null
  keyBenefits?: string | null
  approvedClaims?: string | null
  costPrice?: number | null
  completionScore: number
  missingFields: string[]
  attributes: Array<{ attributeId: string; value: string | null }>
  masterValueIds: string[]
  variants: ProductVariantManagement[]
  media: ProductMediaItem[]
  ingredients: ProductIngredientDetail[]
  usage: ProductUsageProfile
  faqs: ProductFaqItem[]
  relations: Array<{ relatedProductId: string; relationType: RelationType; sortOrder: number; name?: string; slug?: string }>
  claims: ProductClaimItem[]
  certifications: ProductCertificationItem[]
}

export const combinationKeyOf = (attributes: VariantAttributes | undefined, fallback: string) => {
  const parts: string[] = []
  for (const key of VARIANT_ATTRIBUTE_KEYS) {
    const value = String(attributes?.[key] ?? "").trim()
    if (value) parts.push(`${key}=${value.toLowerCase()}`)
  }
  for (const custom of attributes?.custom ?? []) {
    const key = custom.key.trim().toLowerCase()
    const value = custom.value.trim().toLowerCase()
    if (key && value) parts.push(`${key}=${value}`)
  }
  return parts.length ? parts.sort().join("|") : fallback.trim().toLowerCase()
}

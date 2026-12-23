export const FORM_SECTIONS = [
  { id: "basic", label: "Basic Information" },
  { id: "beauty", label: "Beauty Attributes" },
  { id: "ingredients", label: "Ingredients and Benefits" },
  { id: "usage", label: "Product Usage" },
  { id: "pricing", label: "Pricing and Variants" },
  { id: "media", label: "Images and Videos" },
  { id: "inventory", label: "Inventory and Shipping" },
  { id: "manufacturer", label: "Manufacturer and Product Information" },
  { id: "faqs", label: "Product FAQs" },
  { id: "related", label: "Related Products" },
  { id: "seo", label: "SEO and Publishing" },
] as const

export type FormSectionId = (typeof FORM_SECTIONS)[number]["id"]

export const MEDIA_ROLE_OPTIONS = [
  { value: "front", label: "Product front image" },
  { value: "back", label: "Back image" },
  { value: "packaging", label: "Packaging image" },
  { value: "label", label: "Product label" },
  { value: "texture", label: "Texture image" },
  { value: "benefits_infographic", label: "Benefits infographic" },
  { value: "ingredients_infographic", label: "Ingredients infographic" },
  { value: "howto_infographic", label: "How-to-use infographic" },
  { value: "application_video", label: "Application video" },
  { value: "shade_swatch", label: "Shade swatch" },
  { value: "skin_tone_preview", label: "Skin tone preview" },
  { value: "before_after", label: "Before-and-after media" },
  { value: "lifestyle", label: "Lifestyle image" },
  { value: "usage", label: "Usage image" },
  { value: "gallery", label: "Gallery image" },
] as const

export const RELATION_OPTIONS = [
  { value: "related", label: "Related products" },
  { value: "frequently_bought_together", label: "Frequently bought together" },
  { value: "complementary", label: "Complementary products" },
  { value: "alternative", label: "Alternative products" },
  { value: "complete_routine", label: "Complete your routine" },
] as const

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

export type CategoryOption = { id: string; name: string; slug: string; parentId?: string | null; isActive?: boolean }
export type BrandOption = { id: string; name: string }
export type TagOption = { id: string; name: string; isActive?: boolean }
export type CollectionOption = { id: string; name: string; slug: string }
export type IngredientOption = { id: string; name: string; benefits?: string | null; precautions?: string | null; description?: string | null }
export type MasterGroup = { key: string; values: Array<{ id: string; label: string; value: string }> }
export type AttributeField = {
  id: string
  name: string
  code: string
  fieldType: string
  isRequired: boolean
  isMultiple: boolean
  masterGroupKey?: string | null
  options?: string[]
  inherited?: boolean
}

export type MediaDraft = {
  id?: string
  url: string
  alt: string
  caption: string
  role: string
  position: number
  isPrimary: boolean
  variantSku: string
  mediaType: "image" | "video"
  thumbnailUrl: string
}

export type VariantDraft = {
  id?: string
  name: string
  sku: string
  barcode: string
  price: string
  mrp: string
  discountPercent: string
  costPrice: string
  taxClass: string
  stock: string
  isDefault: boolean
  status: string
  netQuantity: string
  netQuantityUnit: string
  measurementUnit: string
  shippingWeight: string
  shippingWeightUnit: string
  lengthCm: string
  widthCm: string
  heightCm: string
  lowStockThreshold: string
  trackInventory: boolean
  size: string
  volume: string
  weight: string
  shade: string
  colour: string
  undertone: string
  fragrance: string
  packSize: string
  material: string
  customAttributes: string
}

export type IngredientDraft = {
  ingredientId: string
  name: string
  percentage: string
  percentageVerified: boolean
  benefits: string
  description: string
  precautions: string
  variantSku: string
  isKey: boolean
}

export type FaqDraft = { question: string; answer: string; isPublished: boolean }
export type ClaimDraft = { claimKey: string; label: string; supportingInfo: string; documentUrl: string; approved: boolean }
export type CertificationDraft = { name: string; documentUrl: string; licenceNumber: string }
export type UsageStepDraft = { title: string; instruction: string; imageUrl: string; videoUrl: string }

export const emptyVariant = (sku = ""): VariantDraft => ({
  name: "",
  sku,
  barcode: "",
  price: "",
  mrp: "",
  discountPercent: "",
  costPrice: "",
  taxClass: "",
  stock: "0",
  isDefault: true,
  status: "active",
  netQuantity: "",
  netQuantityUnit: "ml",
  measurementUnit: "ml",
  shippingWeight: "",
  shippingWeightUnit: "g",
  lengthCm: "",
  widthCm: "",
  heightCm: "",
  lowStockThreshold: "",
  trackInventory: true,
  size: "",
  volume: "",
  weight: "",
  shade: "",
  colour: "",
  undertone: "",
  fragrance: "",
  packSize: "",
  material: "",
  customAttributes: "",
})

export const slugifyName = (value: string) =>
  value
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-_]/g, "")
    .replace(/[-_]{2,}/g, "-")
    .replace(/^[-_]+|[-_]+$/g, "")

export const combinationKey = (variant: VariantDraft) => {
  const parts = [
    variant.size && `size=${variant.size}`,
    variant.volume && `volume=${variant.volume}`,
    variant.weight && `weight=${variant.weight}`,
    variant.shade && `shade=${variant.shade}`,
    variant.colour && `colour=${variant.colour}`,
    variant.undertone && `undertone=${variant.undertone}`,
    variant.fragrance && `fragrance=${variant.fragrance}`,
    variant.packSize && `pack=${variant.packSize}`,
    variant.material && `material=${variant.material}`,
    variant.customAttributes,
  ]
    .map((part) => String(part || "").trim().toLowerCase())
    .filter(Boolean)
  return parts.length ? parts.sort().join("|") : (variant.netQuantity || variant.name || variant.sku).trim().toLowerCase()
}

export const categoryNeedsIngredients = (codes: string[]) =>
  codes.some((code) =>
    ["formulation", "skin_type", "hair_type", "skin_concern", "hair_concern", "body_concern", "spf"].includes(code),
  )

export const categoryIsTool = (codes: string[]) =>
  codes.includes("bristle_type") || (codes.includes("material") && !codes.includes("formulation"))

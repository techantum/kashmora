import { displayPackSize } from "@/lib/product-display"
import { VARIANT_ATTRIBUTE_KEYS, type VariantAttributes } from "@/src/server/modules/products/product-management.types"

export type PdpMedia = {
  url: string
  alt?: string | null
  caption?: string | null
  role?: string | null
  mediaType?: "image" | "video"
  thumbnailUrl?: string | null
  variantId?: string | null
}

export type PdpVariant = {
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
  images?: PdpMedia[]
}

export type PdpAttribute = { code: string; name: string; value: string }
export type PdpMaster = { groupKey: string; label: string; value: string }
export type PdpIngredient = {
  name: string
  benefits?: string | null
  image?: string | null
  slug?: string | null
  isKey?: boolean
  variantId?: string | null
  percentage?: number | null
  percentageVerified?: boolean
}
export type PdpUsageStep = {
  title: string
  instruction: string
  imageUrl?: string | null
  videoUrl?: string | null
}
export type PdpFaq = { question: string; answer: string }
export type PdpClaim = { key: string; label: string }
export type PdpCertification = { name: string; licenceNumber?: string | null; documentUrl?: string | null }
export type PdpRelation = { id: string; slug: string; name: string; relationType: string }
export type PdpOffer = { name: string; kind?: string | null }
export type PdpBeforeAfter = {
  id: string
  beforeImage: string
  afterImage: string
  usageDuration?: string | null
  description?: string | null
  supportingInfo?: string | null
}

export type ProductPdpData = {
  brandName?: string | null
  brandSlug?: string | null
  shortDescription?: string | null
  productTypeLabel?: string | null
  netQuantity?: string | null
  netQuantityUnit?: string | null
  taxIncluded?: boolean
  allowReturn?: boolean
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
  fullIngredientList?: string | null
  keyBenefits?: string | null
  categoryNames?: string[]
  attributes: PdpAttribute[]
  masters: PdpMaster[]
  media: PdpMedia[]
  ingredients: PdpIngredient[]
  usage: {
    steps: PdpUsageStep[]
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
  faqs: PdpFaq[]
  claims: PdpClaim[]
  certifications: PdpCertification[]
  relations: PdpRelation[]
  offers: PdpOffer[]
  rating?: number | null
  reviewCount?: number
  beforeAfterResults?: PdpBeforeAfter[]
}

const TOOL_CATEGORY_SLUGS = new Set([
  "makeup-brushes",
  "brushes",
  "sponges",
  "applicators",
  "beauty-tools",
  "tools-and-accessories",
])

const HAIR_CATEGORY_SLUGS = new Set(["hair-care", "shampoo", "conditioner", "hair-oil", "hair-mask", "hair-serum"])
const MAKEUP_SHADE_SLUGS = new Set(["lipstick", "lip-gloss", "mascara", "foundation", "concealer", "blush", "kajal", "eyeliner", "eyeshadow", "makeup"])

const ATTRIBUTE_LABELS: Record<string, string> = {
  size: "Size",
  volume: "Volume",
  weight: "Weight",
  shade: "Shade",
  colour: "Colour",
  undertone: "Undertone",
  fragrance: "Fragrance",
  packSize: "Pack",
  material: "Material",
}

const QUICK_INFO_ORDER = [
  { key: "skinType", label: "Suitable skin type" },
  { key: "hairType", label: "Suitable hair type" },
  { key: "concerns", label: "Target concerns" },
  { key: "benefits", label: "Key benefits" },
  { key: "ingredients", label: "Key ingredients" },
  { key: "formulation", label: "Formulation" },
  { key: "texture", label: "Texture" },
  { key: "finish", label: "Finish" },
  { key: "usageTime", label: "Usage time" },
  { key: "applicationArea", label: "Application area" },
  { key: "spf", label: "SPF" },
  { key: "fragrance", label: "Fragrance" },
  { key: "routineStep", label: "Routine step" },
] as const

export const text = (value: unknown) => String(value ?? "").trim()

export const filled = (value: unknown) => Boolean(text(value))

export function parseVariantAttributes(value: unknown): VariantAttributes {
  if (!value) return {}
  if (typeof value === "string") {
    try {
      return parseVariantAttributes(JSON.parse(value))
    } catch {
      return {}
    }
  }
  if (typeof value !== "object" || Array.isArray(value)) return {}
  const source = value as Record<string, unknown>
  const attributes: VariantAttributes = {}
  for (const key of VARIANT_ATTRIBUTE_KEYS) {
    const next = text(source[key])
    if (next) attributes[key] = next
  }
  if (Array.isArray(source.custom)) {
    attributes.custom = source.custom
      .map((item) => ({ key: text((item as { key?: string }).key), value: text((item as { value?: string }).value) }))
      .filter((item) => item.key && item.value)
  }
  return attributes
}

export function variantAttributeEntries(attributes?: VariantAttributes | null) {
  const entries: Array<{ key: string; label: string; value: string }> = []
  for (const key of VARIANT_ATTRIBUTE_KEYS) {
    const value = text(attributes?.[key])
    if (value) entries.push({ key, label: ATTRIBUTE_LABELS[key] ?? key, value })
  }
  for (const custom of attributes?.custom ?? []) {
    const key = text(custom.key)
    const value = text(custom.value)
    if (key && value) entries.push({ key: `custom:${key}`, label: key, value })
  }
  return entries
}

export function variantDisplayName(variant: Pick<PdpVariant, "name" | "weight" | "sku" | "attributes" | "netQuantity" | "netQuantityUnit">) {
  const attrs = variantAttributeEntries(variant.attributes)
  if (attrs.length) return attrs.map((item) => item.value).join(" · ")
  const quantity = displayPackSize([text(variant.netQuantity), text(variant.netQuantityUnit)].filter(Boolean).join(" ") || variant.weight)
  return [...new Set([text(variant.name), quantity].filter(Boolean))].join(" · ") || variant.sku
}

export function netQuantityLabel(product: { netQuantity?: string | null; netQuantityUnit?: string | null; weight?: string | null }, variant?: PdpVariant) {
  const variantQty = variant
    ? displayPackSize([text(variant.netQuantity), text(variant.netQuantityUnit)].filter(Boolean).join(" ") || variant.weight)
    : ""
  if (variantQty) return variantQty
  return displayPackSize([text(product.netQuantity), text(product.netQuantityUnit)].filter(Boolean).join(" ") || product.weight)
}

export function unitPriceLabel(price: number, quantityLabel: string, storedUnitPrice?: number | null) {
  if (storedUnitPrice && storedUnitPrice > 0) {
    const unit = quantityLabel.replace(/[\d.,\s]/g, "") || "unit"
    return `${formatMoney(storedUnitPrice)} / ${unit}`
  }
  const match = quantityLabel.trim().match(/^([\d.]+)\s*([a-zA-Z]+)$/)
  if (!match) return ""
  const amount = Number(match[1])
  const unit = match[2]
  if (!amount || amount <= 0 || !price) return ""
  return `${formatMoney(price / amount)} / ${unit}`
}

export function formatMoney(amount: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(amount)
}

export function discountPercent(price: number, mrp?: number | null, stored?: number | null) {
  if (stored && stored > 0) return Math.round(stored)
  if (mrp && mrp > price && mrp > 0) return Math.round(((mrp - price) / mrp) * 100)
  return 0
}

export function isToolProduct(categorySlugs: string[] = []) {
  return categorySlugs.some((slug) => TOOL_CATEGORY_SLUGS.has(slug))
}

export function isHairProduct(categorySlugs: string[] = []) {
  return categorySlugs.some((slug) => HAIR_CATEGORY_SLUGS.has(slug) || slug.includes("hair"))
}

export function isMakeupShadeProduct(categorySlugs: string[] = [], variants: PdpVariant[] = []) {
  if (variants.some((variant) => text(variant.attributes?.shade) || text(variant.attributes?.colour))) return true
  return categorySlugs.some((slug) => MAKEUP_SHADE_SLUGS.has(slug))
}

export function attributeValue(attributes: PdpAttribute[], codes: string[]) {
  const match = attributes.find((item) => codes.includes(item.code) && filled(item.value))
  return match?.value ?? ""
}

export function masterLabels(masters: PdpMaster[], groupKeys: string[]) {
  return [...new Set(masters.filter((item) => groupKeys.includes(item.groupKey)).map((item) => item.label).filter(Boolean))]
}

export function splitList(value?: string | null) {
  return text(value)
    .split(/[,;\n]/)
    .map((item) => item.trim())
    .filter(Boolean)
}

export function quickInfoItems(input: {
  categorySlugs: string[]
  attributes: PdpAttribute[]
  masters: PdpMaster[]
  keyBenefits?: string | null
  ingredients: PdpIngredient[]
  usage: ProductPdpData["usage"]
}) {
  const tool = isToolProduct(input.categorySlugs)
  const values: Record<(typeof QUICK_INFO_ORDER)[number]["key"], string> = {
    skinType: tool ? "" : masterLabels(input.masters, ["SKIN_TYPE"]).join(", ") || attributeValue(input.attributes, ["skin_type"]),
    hairType: tool ? "" : masterLabels(input.masters, ["HAIR_TYPE"]).join(", ") || attributeValue(input.attributes, ["hair_type"]),
    concerns: tool
      ? ""
      : masterLabels(input.masters, ["SKIN_CONCERN", "HAIR_CONCERN", "BODY_CONCERN"]).join(", ")
        || [attributeValue(input.attributes, ["skin_concern"]), attributeValue(input.attributes, ["hair_concern"]), attributeValue(input.attributes, ["body_concern"])].filter(Boolean).join(", "),
    benefits: tool ? "" : text(input.keyBenefits) || attributeValue(input.attributes, ["benefits"]),
    ingredients: tool ? "" : input.ingredients.filter((item) => item.isKey !== false).map((item) => item.name).filter(Boolean).join(", "),
    formulation: tool ? "" : attributeValue(input.attributes, ["formulation"]),
    texture: attributeValue(input.attributes, ["texture"]),
    finish: attributeValue(input.attributes, ["finish"]),
    usageTime: text(input.usage.usageTime) || attributeValue(input.attributes, ["usage_time"]),
    applicationArea: text(input.usage.applicationArea) || attributeValue(input.attributes, ["application_area"]),
    spf: tool ? "" : attributeValue(input.attributes, ["spf"]),
    fragrance: tool ? "" : attributeValue(input.attributes, ["fragrance"]),
    routineStep: text(input.usage.routineStep),
  }
  return QUICK_INFO_ORDER
    .map((item) => ({ ...item, value: values[item.key] }))
    .filter((item) => filled(item.value))
}

export function variantAxes(variants: PdpVariant[]) {
  const axes = new Map<string, { key: string; label: string; values: string[] }>()
  for (const variant of variants) {
    for (const entry of variantAttributeEntries(variant.attributes)) {
      const current = axes.get(entry.key) ?? { key: entry.key, label: entry.label, values: [] }
      if (!current.values.includes(entry.value)) current.values.push(entry.value)
      axes.set(entry.key, current)
    }
  }
  if (axes.size) return [...axes.values()]
  const names = [...new Set(variants.map((variant) => variantDisplayName(variant)).filter(Boolean))]
  return names.length > 1 ? [{ key: "option", label: "Option", values: names }] : []
}

export function selectedAttributesOf(variant?: PdpVariant | null) {
  const selected: Record<string, string> = {}
  for (const entry of variantAttributeEntries(variant?.attributes)) selected[entry.key] = entry.value
  if (!Object.keys(selected).length && variant) selected.option = variantDisplayName(variant)
  return selected
}

export function variantMatches(variant: PdpVariant, selected: Record<string, string>, ignoreKey?: string) {
  const attrs = selectedAttributesOf(variant)
  return Object.entries(selected).every(([key, value]) => {
    if (!value || key === ignoreKey) return true
    return attrs[key] === value
  })
}

export function findVariant(variants: PdpVariant[], selected: Record<string, string>) {
  return variants.find((variant) => variantMatches(variant, selected))
}

export function optionAvailability(variants: PdpVariant[], selected: Record<string, string>, key: string, value: string) {
  const matches = variants.filter((variant) => variantMatches(variant, { ...selected, [key]: value }))
  return {
    exists: matches.length > 0,
    available: matches.some((variant) => variant.stock > 0),
  }
}

export function resolveVariantSelection(variants: PdpVariant[], current: PdpVariant | undefined, key: string, value: string) {
  const selected = { ...selectedAttributesOf(current), [key]: value }
  const exact = findVariant(variants, selected)
  if (exact) return exact
  const fallback = variants.find((variant) => selectedAttributesOf(variant)[key] === value && variant.stock > 0)
    ?? variants.find((variant) => selectedAttributesOf(variant)[key] === value)
  return fallback ?? current
}

export function galleryForVariant(media: PdpMedia[], fallback: string[], variantId?: string | null) {
  const usable = media.filter((item) => filled(item.url))
  const variantMedia = variantId ? usable.filter((item) => item.variantId === variantId) : []
  const shared = usable.filter((item) => !item.variantId)
  const source = [...variantMedia, ...shared]
  const images = source.filter((item) => item.mediaType !== "video")
  const videos = source.filter((item) => item.mediaType === "video")
  const urls = [...new Set((images.length ? images.map((item) => item.url) : fallback).filter(Boolean))]
  return { images: urls, videos, items: source }
}

export function ingredientsForVariant(ingredients: PdpIngredient[], variantId?: string | null) {
  const specific = variantId ? ingredients.filter((item) => item.variantId === variantId) : []
  const shared = ingredients.filter((item) => !item.variantId)
  return specific.length ? [...specific, ...shared.filter((item) => !specific.some((row) => row.name === item.name))] : shared.length ? shared : ingredients
}

export function shadeMeta(variant: PdpVariant, attributes: PdpAttribute[]) {
  const shade = text(variant.attributes?.shade) || text(variant.attributes?.colour) || variant.name
  const colour = text(variant.attributes?.colour)
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(colour) ? colour : ""
  return {
    name: shade,
    code: variant.sku,
    hex,
    undertone: text(variant.attributes?.undertone) || attributeValue(attributes, ["undertone"]),
    finish: attributeValue(attributes, ["finish"]),
    coverage: attributeValue(attributes, ["coverage"]),
  }
}

const RECENT_KEY = "storefront-recently-viewed"
const VARIANT_KEY = "storefront-selected-variant"

export function rememberRecentlyViewed(slug: string) {
  if (typeof window === "undefined" || !slug) return
  const next = [slug, ...readRecentlyViewed().filter((item) => item !== slug)].slice(0, 12)
  window.localStorage.setItem(RECENT_KEY, JSON.stringify(next))
}

export function readRecentlyViewed() {
  if (typeof window === "undefined") return [] as string[]
  try {
    const parsed = JSON.parse(window.localStorage.getItem(RECENT_KEY) || "[]")
    return Array.isArray(parsed) ? parsed.map((item) => String(item)).filter(Boolean) : []
  } catch {
    return []
  }
}

export function rememberSelectedVariant(slug: string, variantId?: string | null) {
  if (typeof window === "undefined" || !slug) return
  const current = readSelectedVariants()
  if (variantId) current[slug] = variantId
  else delete current[slug]
  window.localStorage.setItem(VARIANT_KEY, JSON.stringify(current))
}

export function readSelectedVariant(slug: string) {
  return readSelectedVariants()[slug] ?? ""
}

function readSelectedVariants() {
  if (typeof window === "undefined") return {} as Record<string, string>
  try {
    const parsed = JSON.parse(window.localStorage.getItem(VARIANT_KEY) || "{}")
    return parsed && typeof parsed === "object" ? parsed as Record<string, string> : {}
  } catch {
    return {}
  }
}

export function emptyPdpData(): ProductPdpData {
  return {
    attributes: [],
    masters: [],
    media: [],
    ingredients: [],
    usage: { steps: [] },
    faqs: [],
    claims: [],
    certifications: [],
    relations: [],
    offers: [],
    reviewCount: 0,
    beforeAfterResults: [],
  }
}

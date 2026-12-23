import { renderBrandText } from "@/lib/brand"

export type ShopItem = {
  title?: string
  eyebrow?: string
  description?: string
  subtitle?: string
  image?: string
  mobileImage?: string
  label?: string
  url?: string
  category?: string
  source?: string
  slug?: string
  body?: string
  date?: string
  author?: string
  icon?: string
  tone?: string
  align?: string
  campaign?: string
  coupon?: string
  startAt?: string
  endAt?: string
  kind?: string
  verified?: boolean
  relatedProducts?: string[]
  relatedArticles?: string[]
  children?: ShopItem[]
}

export type ShopSection = ShopItem & {
  items: ShopItem[]
  hidden?: boolean
  enabled?: boolean
  limit?: number
  productIds?: string[]
  categorySlugs?: string[]
  concernSlugs?: string[]
  ingredientSlugs?: string[]
  comboIds?: string[]
}

export type ShopSections = Record<string, ShopSection | undefined>
export type ShopCategory = {
  name: string
  slug: string
  count: number
  image?: string | null
  icon?: string | null
  parentId?: string | null
  parentSlug?: string | null
}
export type ShopFacet = {
  name: string
  slug: string
  image?: string | null
  count: number
  group?: string
}
export type ShopCombo = {
  id: string
  name: string
  slug: string
  image?: string | null
  price?: number | null
}
export type ShopNavLink = {
  title: string
  url: string
  children?: ShopNavLink[]
}

const TEXT_KEYS = new Set([
  "title",
  "eyebrow",
  "description",
  "subtitle",
  "label",
  "body",
  "author",
  "campaign",
  "coupon",
])
const URL_KEYS = new Set(["url", "image", "mobileImage"])
const PLAIN_KEYS = new Set([
  "category",
  "source",
  "icon",
  "date",
  "slug",
  "tone",
  "align",
  "startAt",
  "endAt",
  "kind",
])
const LIST_KEYS = new Set([
  "productIds",
  "categorySlugs",
  "concernSlugs",
  "ingredientSlugs",
  "comboIds",
  "relatedProducts",
  "relatedArticles",
])

export function shopUrl(raw: unknown) {
  if (typeof raw !== "string") return undefined
  const url = raw.trim()
  if (!url || /[\u0000-\u001f\\]/.test(url)) return undefined
  return /^(?:\/(?!\/)|https?:\/\/|#[\w-])/.test(url) ? url : undefined
}

export function inSchedule(startAt?: string, endAt?: string, now = new Date()) {
  const time = now.getTime()
  if (startAt) {
    const start = Date.parse(startAt)
    if (!Number.isNaN(start) && time < start) return false
  }
  if (endAt) {
    const end = Date.parse(endAt)
    if (!Number.isNaN(end) && time > end) return false
  }
  return true
}

function stringList(value: unknown) {
  if (!Array.isArray(value)) return undefined
  const items = value.map((entry) => String(entry ?? "").trim()).filter(Boolean)
  return items.length ? items : undefined
}

function itemFromJson(raw: unknown, brand: string): ShopItem {
  const item: ShopItem = {}
  if (!raw || typeof raw !== "object") return item
  for (const [key, value] of Object.entries(raw)) {
    if (key === "verified" && typeof value === "boolean") {
      item.verified = value
      continue
    }
    if (LIST_KEYS.has(key)) {
      const list = stringList(value)
      if (list && (key === "relatedProducts" || key === "relatedArticles")) {
        item[key] = list
      }
      continue
    }
    if (key === "children" && Array.isArray(value)) {
      item.children = value.map((child) => itemFromJson(child, brand)).filter((child) => child.title)
      continue
    }
    if (typeof value !== "string" || !value.trim()) continue
    if (URL_KEYS.has(key)) item[key as "url" | "image" | "mobileImage"] = shopUrl(value)
    else if (TEXT_KEYS.has(key)) item[key as keyof ShopItem] = renderBrandText(value.trim(), brand) as never
    else if (PLAIN_KEYS.has(key)) item[key as keyof ShopItem] = value.trim() as never
  }
  return item
}

function sectionFromJson(raw: unknown, brand: string): ShopSection | null {
  if (!raw || typeof raw !== "object") return null
  const data = raw as Record<string, unknown>
  if (data.hidden === true || data.enabled === false) return null
  const items = Array.isArray(data.items)
    ? data.items.map((item) => itemFromJson(item, brand)).filter((item) => inSchedule(item.startAt, item.endAt))
    : []
  const section: ShopSection = { ...itemFromJson(data, brand), items }
  if (typeof data.limit === "number" && data.limit > 0) section.limit = Math.min(24, Math.floor(data.limit))
  if (typeof data.limit === "string" && Number(data.limit) > 0) section.limit = Math.min(24, Math.floor(Number(data.limit)))
  for (const key of ["productIds", "categorySlugs", "concernSlugs", "ingredientSlugs", "comboIds"] as const) {
    const list = stringList(data[key])
    if (list) section[key] = list
  }
  if (!inSchedule(section.startAt, section.endAt)) return null
  return section
}

// Only project display fields. Keep CMS drafts and raw editor JSON out of the storefront.
export function shopSections(
  page: {
    status: string
    sections: { sectionType: string; position?: number; contentJson: unknown }[]
  } | null,
  brand: string,
  options?: { preview?: boolean },
): ShopSections {
  const sections: ShopSections = {}
  if (!page) return sections
  if (!options?.preview && page.status !== "published") return sections
  const rows = [...page.sections].sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
  for (const row of rows) {
    if (!/^[a-z][a-z0-9-]*$/.test(row.sectionType)) continue
    const section = sectionFromJson(row.contentJson, brand)
    if (!section) continue
    sections[row.sectionType] = section
  }
  return sections
}

export function shopSectionOrder(
  page: {
    status: string
    sections: { sectionType: string; position?: number; contentJson: unknown }[]
  } | null,
  options?: { preview?: boolean },
) {
  if (!page) return []
  if (!options?.preview && page.status !== "published") return []
  return [...page.sections]
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
    .map((row) => row.sectionType)
    .filter((type) => /^[a-z][a-z0-9-]*$/.test(type))
}

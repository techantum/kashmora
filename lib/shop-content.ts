import { renderBrandText } from "@/lib/brand"

export type ShopItem = {
  title?: string
  eyebrow?: string
  description?: string
  image?: string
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
}

export type ShopSection = ShopItem & {
  items: ShopItem[]
  hidden?: boolean
}

export type ShopSections = Record<string, ShopSection | undefined>
export type ShopCategory = { name: string; slug: string; count: number; image?: string | null; icon?: string | null }

export function shopUrl(raw: unknown) {
  if (typeof raw !== "string") return undefined
  const url = raw.trim()
  if (!url || /[\u0000-\u001f\\]/.test(url)) return undefined
  return /^(?:\/(?!\/)|https?:\/\/|#[\w-])/.test(url) ? url : undefined
}

function itemFromJson(raw: unknown, brand: string): ShopItem {
  const item: ShopItem = {}
  if (!raw || typeof raw !== "object") return item
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value !== "string" || !value.trim()) continue
    switch (key) {
      case "url": case "image":
        item[key] = shopUrl(value)
        break
      case "title": case "eyebrow": case "description": case "label": case "body": case "author":
        item[key] = renderBrandText(value.trim(), brand)
        break
      case "category": case "source": case "icon": case "date": case "slug": case "tone":
        item[key] = value.trim()
    }
  }
  return item
}

// Only project display fields. Keep CMS drafts and raw editor JSON out of the storefront.
export function shopSections(page: {
  status: string
  sections: { sectionType: string; contentJson: unknown }[]
} | null, brand: string): ShopSections {
  const sections: ShopSections = {}
  if (page?.status !== "published") return sections
  for (const row of page.sections) {
    const data = row.contentJson as Partial<ShopSection> | null
    if (!data || data.hidden || !/^[a-z][a-z0-9-]*$/.test(row.sectionType)) continue
    const items = Array.isArray(data.items) ? data.items.map(item => itemFromJson(item, brand)) : []
    sections[row.sectionType] = { ...itemFromJson(data, brand), items }
  }
  return sections
}

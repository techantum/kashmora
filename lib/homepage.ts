import type { StorefrontProduct } from "@/lib/storefront-products"
import type { ShopCategory, ShopCombo, ShopFacet, ShopItem, ShopNavLink, ShopSection, ShopSections } from "@/lib/shop-content"

export const HOME_SECTION_ORDER = [
  "hero",
  "categories",
  "concerns",
  "bestsellers",
  "skin-types",
  "featured",
  "ingredients",
  "combos",
  "routine",
  "why",
  "reviews",
  "guides",
  "newsletter",
] as const

export type HomeSectionType = (typeof HOME_SECTION_ORDER)[number]

export const HOME_SECTION_LABELS: Record<HomeSectionType, string> = {
  hero: "Hero banner",
  categories: "Shop by category",
  concerns: "Shop by concern",
  bestsellers: "Best sellers",
  "skin-types": "Shop by skin type",
  featured: "Featured products / new arrivals",
  ingredients: "Shop by ingredients",
  combos: "Combos and kits",
  routine: "Build your routine",
  why: "Why Kashmora",
  reviews: "Real customer reviews",
  guides: "Beauty tips and guides",
  newsletter: "Newsletter",
}

export const LEGACY_HOME_ALIASES: Record<string, HomeSectionType | "skip"> = {
  shortcuts: "categories",
  spotlight: "categories",
  collections: "bestsellers",
  testimonials: "reviews",
  news: "guides",
  benefits: "why",
  promotion: "skip",
  campaigns: "skip",
  partners: "skip",
  socials: "skip",
}

export type HomepageCatalog = {
  products: StorefrontProduct[]
  categories: ShopCategory[]
  concerns: ShopFacet[]
  skinTypes: ShopFacet[]
  ingredients: ShopFacet[]
  combos: ShopCombo[]
  reviews: ShopItem[]
}

export type ResolvedHomeSection = {
  type: HomeSectionType
  section: ShopSection
  products?: StorefrontProduct[]
  categories?: ShopCategory[]
  facets?: ShopFacet[]
  combos?: ShopCombo[]
  reviews?: ShopItem[]
}

const DEFAULT_TITLES: Record<HomeSectionType, { title: string; subtitle?: string }> = {
  hero: { title: "Beauty collections" },
  categories: { title: "Shop by Category", subtitle: "Browse published beauty categories." },
  concerns: { title: "Shop by Concern", subtitle: "Find products matched to a published concern." },
  bestsellers: { title: "Our Best Sellers", subtitle: "Kashmora Favourites chosen by customers." },
  "skin-types": { title: "Shop by Skin Type", subtitle: "Open a listing filtered to your skin type." },
  featured: { title: "Featured Products", subtitle: "New arrivals and editor picks." },
  ingredients: { title: "Shop by Ingredients", subtitle: "Explore published ingredient profiles." },
  combos: { title: "Combos and Kits", subtitle: "Complete sets for a simpler routine." },
  routine: { title: "Complete Your Beauty Routine", subtitle: "Build a routine from available categories." },
  why: { title: "Why Kashmora" },
  reviews: { title: "Real Customer Reviews" },
  guides: { title: "Beauty Tips and Guides" },
  newsletter: { title: "Join Our Newsletter" },
}

export function normalizeHomeSections(sections: ShopSections): ShopSections {
  const next: ShopSections = { ...sections }
  for (const [legacy, mapped] of Object.entries(LEGACY_HOME_ALIASES)) {
    if (mapped === "skip") continue
    if (!next[mapped] && next[legacy]) next[mapped] = next[legacy]
  }
  if (!next.categories && next.shortcuts) next.categories = next.shortcuts
  if (!next.bestsellers && next.collections) {
    next.bestsellers = { ...next.collections, source: next.collections.source || "bestsellers" }
  }
  if (!next.featured && sections.featured) next.featured = sections.featured
  if (!next.guides && next.news) next.guides = next.news
  if (!next.why && next.benefits) next.why = next.benefits
  if (!next.reviews && next.testimonials) next.reviews = next.testimonials
  return next
}

export function homeSectionOrder(cmsOrder: string[], sections: ShopSections) {
  const mapped = cmsOrder
    .map((type) => (LEGACY_HOME_ALIASES[type] && LEGACY_HOME_ALIASES[type] !== "skip" ? LEGACY_HOME_ALIASES[type] : type))
    .filter((type): type is HomeSectionType => HOME_SECTION_ORDER.includes(type as HomeSectionType))
  const unique = [...new Set(mapped)]
  for (const type of HOME_SECTION_ORDER) {
    if (!unique.includes(type) && (sections[type] || DEFAULT_TITLES[type])) unique.push(type)
  }
  return unique.filter((type) => HOME_SECTION_ORDER.includes(type))
}

function withDefaults(type: HomeSectionType, section?: ShopSection): ShopSection {
  const defaults = DEFAULT_TITLES[type]
  return {
    items: [],
    ...section,
    title: section?.title || defaults.title,
    subtitle: section?.subtitle || section?.description || defaults.subtitle,
    description: section?.description || defaults.subtitle,
  }
}

function unused(products: StorefrontProduct[], used: Set<string>) {
  return products.filter((product) => !used.has(product.id))
}

export function pickSectionProducts(
  products: StorefrontProduct[],
  section: ShopSection,
  used: Set<string>,
  fallback: (product: StorefrontProduct) => boolean,
  allowAnyUnused = false,
) {
  const limit = section.limit ?? 8
  const selected = section.productIds?.length
    ? section.productIds
        .map((id) => products.find((product) => product.id === id || product.slug === id))
        .filter((product): product is StorefrontProduct => Boolean(product))
    : products.filter(fallback)
  const picked: StorefrontProduct[] = []
  for (const product of selected) {
    if (used.has(product.id)) continue
    picked.push(product)
    used.add(product.id)
    if (picked.length >= limit) break
  }
  if (!picked.length && !section.productIds?.length && allowAnyUnused) {
    for (const product of unused(products, used)) {
      picked.push(product)
      used.add(product.id)
      if (picked.length >= limit) break
    }
  }
  return picked
}

function selectedCategories(categories: ShopCategory[], section: ShopSection) {
  const available = categories.filter((category) => category.count > 0)
  if (section.categorySlugs?.length) {
    return section.categorySlugs
      .map((slug) => available.find((category) => category.slug === slug))
      .filter((category): category is ShopCategory => Boolean(category))
  }
  if (section.items.length) {
    const fromItems = section.items
      .map((item) => available.find((category) => category.slug === item.category))
      .filter((category): category is ShopCategory => Boolean(category))
    if (fromItems.length) {
      const listed = new Set(fromItems.map((category) => category.slug))
      const extras = available.filter((category) => !listed.has(category.slug))
      return [...fromItems, ...extras].slice(0, section.limit ?? 8)
    }
  }
  return available.slice(0, section.limit ?? 8)
}

function selectedFacets(facets: ShopFacet[], slugs: string[] | undefined, items: ShopItem[], limit?: number) {
  const available = facets.filter((facet) => facet.count > 0)
  const wanted = slugs?.length ? slugs : items.map((item) => item.slug || item.category || "").filter(Boolean)
  if (wanted.length) {
    return wanted
      .map((slug) => available.find((facet) => facet.slug === slug))
      .filter((facet): facet is ShopFacet => Boolean(facet))
  }
  return available.slice(0, limit ?? 8)
}

export function resolveHomepage(sectionsInput: ShopSections, cmsOrder: string[], catalog: HomepageCatalog): ResolvedHomeSection[] {
  const sections = normalizeHomeSections(sectionsInput)
  const order = homeSectionOrder(cmsOrder, sections)
  const used = new Set<string>()
  const resolved: ResolvedHomeSection[] = []

  for (const type of order) {
    const section = withDefaults(type, sections[type])

    if (type === "hero") {
      const slides = section.items.filter((item) => item.title && (item.image || item.mobileImage))
      if (!slides.length) continue
      resolved.push({ type, section: { ...section, items: slides } })
      continue
    }

    if (type === "categories") {
      const categories = selectedCategories(catalog.categories, section)
      if (!categories.length) continue
      resolved.push({ type, section, categories })
      continue
    }

    if (type === "concerns") {
      const facets = selectedFacets(catalog.concerns, section.concernSlugs, section.items, section.limit)
      if (!facets.length) continue
      resolved.push({ type, section, facets })
      continue
    }

    if (type === "skin-types") {
      const facets = selectedFacets(catalog.skinTypes, section.categorySlugs, section.items, section.limit)
      if (!facets.length) continue
      resolved.push({ type, section, facets })
      continue
    }

    if (type === "ingredients") {
      const facets = selectedFacets(catalog.ingredients, section.ingredientSlugs, section.items, section.limit)
      if (!facets.length) continue
      resolved.push({ type, section, facets })
      continue
    }

    if (type === "bestsellers") {
      const products = pickSectionProducts(catalog.products, { ...section, source: section.source || "bestsellers" }, used, (product) => Boolean(product.isBestSeller))
      if (!products.length) continue
      resolved.push({ type, section, products })
      continue
    }

    if (type === "featured") {
      const products = pickSectionProducts(
        catalog.products,
        section,
        used,
        (product) => Boolean(product.isFeatured || product.isNewArrival),
      )
      if (!products.length) continue
      resolved.push({ type, section, products })
      continue
    }

    if (type === "combos") {
      const combos = (section.comboIds?.length
        ? section.comboIds.map((id) => catalog.combos.find((combo) => combo.id === id || combo.slug === id)).filter(Boolean)
        : catalog.combos
      ).slice(0, section.limit ?? 8) as ShopCombo[]
      if (!combos.length) continue
      resolved.push({ type, section, combos })
      continue
    }

    if (type === "routine") {
      const steps = (section.items.length
        ? section.items
        : catalog.categories
            .filter((category) => ["skin-care", "makeup", "body-care", "hair-care"].includes(category.slug) && category.count > 0)
            .map((category) => ({
              title: category.name,
              category: category.slug,
              url: `/shop/category/${category.slug}`,
              image: category.image || category.icon || undefined,
            }))
      ).filter((item) => item.title && (item.url || item.category))
      const products = pickSectionProducts(catalog.products, { ...section, limit: section.limit ?? 4 }, used, () => true, true)
      if (steps.length < 2 && products.length < 2) continue
      resolved.push({ type, section: { ...section, items: steps }, products })
      continue
    }

    if (type === "why") {
      const items = section.items.filter((item) => item.verified && item.title && item.description)
      if (!items.length && !section.description) continue
      resolved.push({ type, section: { ...section, items } })
      continue
    }

    if (type === "reviews") {
      const reviews = catalog.reviews.filter((item) => item.description)
      if (!reviews.length) continue
      resolved.push({ type, section, reviews })
      continue
    }

    if (type === "guides") {
      const items = section.items.filter((item) => item.slug && item.title && item.body)
      if (!items.length) continue
      resolved.push({ type, section: { ...section, items } })
      continue
    }

    if (type === "newsletter") {
      if (!section.title && !section.description) continue
      resolved.push({ type, section })
    }
  }

  return resolved
}

const NAV_DEFAULTS: Array<{ title: string; url?: string; category?: string; source?: string }> = [
  { title: "Home", url: "/" },
  { title: "Shop", url: "/products" },
  { title: "Skin Care", category: "skin-care" },
  { title: "Hair Care", category: "hair-care" },
  { title: "Body Care", category: "body-care" },
  { title: "Makeup", category: "makeup" },
  { title: "Shop by Concern", url: "/shop/concern", source: "concerns" },
  { title: "Combos and Kits", url: "/products?combo=true", source: "combos" },
  { title: "Offers", url: "/products?sale=true", source: "offers" },
  { title: "Beauty Guide", url: "/guides", source: "guides" },
]

function categoryUrl(slug: string) {
  return `/shop/category/${encodeURIComponent(slug)}`
}

export function buildStorefrontNav(input: {
  items?: ShopItem[]
  categories: ShopCategory[]
  concerns: ShopFacet[]
  ingredients: ShopFacet[]
  combos: ShopCombo[]
  hasOffers: boolean
  hasGuides: boolean
}): ShopNavLink[] {
  const source = input.items?.length ? input.items : NAV_DEFAULTS
  const links: ShopNavLink[] = []

  for (const item of source) {
    const title = item.title?.trim()
    if (!title || item.source === "pages" || title.toLowerCase() === "pages" || title.toLowerCase() === "our products") continue

    if (item.source === "catalog") continue

    if (item.category) {
      const category = input.categories.find((entry) => entry.slug === item.category && entry.count > 0)
      if (!category) continue
      const children = input.categories
        .filter((entry) => entry.parentSlug === category.slug && entry.count > 0)
        .map((entry) => ({ title: entry.name, url: categoryUrl(entry.slug) }))
      links.push({ title: category.name, url: categoryUrl(category.slug), children: children.length ? children : undefined })
      continue
    }

    if (item.source === "concerns" || title.toLowerCase() === "shop by concern") {
      if (!input.concerns.length) continue
      links.push({
        title: "Shop by Concern",
        url: "/shop/concern",
        children: input.concerns.slice(0, 10).map((concern) => ({
          title: concern.name,
          url: `/shop/concern/${encodeURIComponent(concern.slug)}`,
        })),
      })
      continue
    }

    if (item.source === "ingredients") {
      if (!input.ingredients.length) continue
      links.push({
        title: title,
        url: "/shop/ingredient",
        children: input.ingredients.slice(0, 10).map((ingredient) => ({
          title: ingredient.name,
          url: `/shop/ingredient/${encodeURIComponent(ingredient.slug)}`,
        })),
      })
      continue
    }

    if (item.source === "combos" || /combo/i.test(title)) {
      if (!input.combos.length) continue
      links.push({
        title: "Combos and Kits",
        url: "/products?combo=true",
        children: input.combos.slice(0, 8).map((combo) => ({ title: combo.name, url: `/combo/${combo.slug}` })),
      })
      continue
    }

    if (item.source === "offers" || title.toLowerCase() === "offers") {
      if (!input.hasOffers) continue
      links.push({ title: "Offers", url: "/products?sale=true" })
      continue
    }

    if (item.source === "guides" || /beauty guide|guides/i.test(title)) {
      if (!input.hasGuides) continue
      links.push({ title: "Beauty Guide", url: "/guides" })
      continue
    }

    if (item.url) {
      const children = "children" in item && Array.isArray(item.children)
        ? item.children.map((child) => ({ title: child.title || "", url: child.url || "" })).filter((child) => child.title && child.url)
        : undefined
      links.push({ title, url: item.url, children })
    }
  }

  if (!links.some((link) => link.url === "/")) links.unshift({ title: "Home", url: "/" })
  if (!links.some((link) => link.url === "/products")) {
    const homeIndex = links.findIndex((link) => link.url === "/")
    links.splice(homeIndex + 1, 0, { title: "Shop", url: "/products" })
  }
  return links
}

export function announcementMessages(section?: ShopSection) {
  if (!section) return []
  const items = section.items.filter((item) => item.title || item.description)
  if (items.length) return items
  if (section.description || section.title) {
    return [{ title: section.title, description: section.description, url: section.url, coupon: section.coupon, label: section.label }]
  }
  return []
}

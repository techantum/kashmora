/** Legacy storefront slugs that must keep working after a rename. */
export const PRODUCT_SLUG_ALIASES: Record<string, string> = {
  "lip-gloss": "velvet-matte-lipstick",
}

const PLACEHOLDER_PACK_SIZES = new Set(["100 g", "100g", "100 gm", "100gm"])

export function resolveProductSlug(slug: string) {
  const clean = slug.trim().toLowerCase()
  return PRODUCT_SLUG_ALIASES[clean] ?? clean
}

export function canonicalFavoriteSlug(slug: string) {
  return resolveProductSlug(slug)
}

/** Hide unverified seed placeholders. Do not invent a replacement quantity. */
export function displayPackSize(weight?: string | null) {
  const value = (weight ?? "").trim()
  if (!value) return ""
  if (PLACEHOLDER_PACK_SIZES.has(value.toLowerCase())) return ""
  return value
}

export function formatInr(amount: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(amount)
}

const BROAD_CATEGORY_SLUGS = new Set(["all", "cosmetics", "makeup"])

export function relatedCategorySlugs(slugs: string[]) {
  const unique = [...new Set(slugs.filter((slug) => slug && slug !== "all"))]
  const specific = unique.filter((slug) => !BROAD_CATEGORY_SLUGS.has(slug))
  return specific.length ? specific : unique
}

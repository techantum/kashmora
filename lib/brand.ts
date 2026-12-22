export const DEFAULT_BRAND_NAME = "My Store"
export const BRAND_NAME_MAX_LENGTH = 64

export function resolveBrandName(value: unknown): string {
  if (typeof value !== "string") return DEFAULT_BRAND_NAME
  const name = value.trim()
  return name && name.length <= BRAND_NAME_MAX_LENGTH && !/[\r\n\u0000]/.test(name)
    ? name
    : DEFAULT_BRAND_NAME
}

// Use a callback so names containing "$&" or "$1" are inserted literally.
export function renderBrandText(text: string, brandName: string): string {
  return text.replace(/\{\{\s*store_name\s*\}\}/g, () => brandName)
}

export function escapeHtml(text: string): string {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#39;")
}

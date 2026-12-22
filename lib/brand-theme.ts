export const HEADING_FONTS = ["Montserrat", "Poppins", "Inter", "Playfair Display", "Lora", "Roboto", "Nunito"] as const
export const BODY_FONTS = ["Open Sans", "Inter", "Roboto", "Lato", "Nunito Sans", "Source Sans 3", "Poppins"] as const
export const LOGO_FONTS = ["Great Vibes", "Pacifico", "Dancing Script", "Allura", "Sacramento", "Montserrat"] as const

export type BrandTheme = {
  primaryColor: string
  secondaryColor: string
  accentColor: string
  textColor: string
  headingFont: string
  bodyFont: string
  logoFont: string
  logoUrl: string
  footerLogoUrl: string
  adminLogoUrl: string
  loaderImageUrl: string
}

export const DEFAULT_BRAND_THEME: BrandTheme = {
  primaryColor: "#f44e50",
  secondaryColor: "#191819",
  accentColor: "#fff2ef",
  textColor: "#191819",
  headingFont: "Montserrat",
  bodyFont: "Open Sans",
  logoFont: "Great Vibes",
  logoUrl: "",
  footerLogoUrl: "",
  adminLogoUrl: "",
  loaderImageUrl: "",
}

const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/

export function safeColor(value: unknown, fallback: string) {
  return typeof value === "string" && HEX.test(value.trim()) ? value.trim().toLowerCase() : fallback
}

export function safeLogoUrl(value: unknown) {
  if (typeof value !== "string") return ""
  const url = value.trim()
  if (!url || url.length > 2048 || /[\u0000-\u001f\\"'<>]/.test(url)) return ""
  return /^(?:\/(?!\/)|https?:\/\/)/.test(url) ? url : ""
}

function safeFont(value: unknown, allowed: readonly string[], fallback: string) {
  return typeof value === "string" && allowed.includes(value) ? value : fallback
}

export function normalizeBrandTheme(value: unknown): BrandTheme {
  const o = value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
  const d = DEFAULT_BRAND_THEME
  return {
    primaryColor: safeColor(o.primaryColor, d.primaryColor),
    secondaryColor: safeColor(o.secondaryColor, d.secondaryColor),
    accentColor: safeColor(o.accentColor, d.accentColor),
    textColor: safeColor(o.textColor, d.textColor),
    headingFont: safeFont(o.headingFont, HEADING_FONTS, d.headingFont),
    bodyFont: safeFont(o.bodyFont, BODY_FONTS, d.bodyFont),
    logoFont: safeFont(o.logoFont, LOGO_FONTS, d.logoFont),
    logoUrl: safeLogoUrl(o.logoUrl),
    footerLogoUrl: safeLogoUrl(o.footerLogoUrl),
    adminLogoUrl: safeLogoUrl(o.adminLogoUrl),
    loaderImageUrl: safeLogoUrl(o.loaderImageUrl),
  }
}

function fontFamily(name: string, fallback: string) {
  return `"${name}", ${fallback}`
}

function channel(value: number) {
  const c = value / 255
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

export function luminance(hex: string) {
  let value = hex.replace("#", "")
  if (value.length === 3) value = value.split("").map((c) => c + c).join("")
  const r = channel(parseInt(value.slice(0, 2), 16))
  const g = channel(parseInt(value.slice(2, 4), 16))
  const b = channel(parseInt(value.slice(4, 6), 16))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** White text stays on brand surfaces unless the surface is too light for it to remain readable. */
export function readableForeground(background: string) {
  const contrastWithWhite = 1.05 / (luminance(background) + 0.05)
  return contrastWithWhite >= 3 ? "#ffffff" : "#191819"
}

export function brandThemeCss(theme: BrandTheme) {
  const headingFallback = theme.headingFont === "Playfair Display" || theme.headingFont === "Lora" ? "serif" : "sans-serif"
  const logoFallback = theme.logoFont === "Montserrat" ? "sans-serif" : "cursive"
  return `html:root{
--primary:${theme.primaryColor};
--primary-strong:color-mix(in srgb, ${theme.primaryColor} 78%, #000);
--primary-foreground:${readableForeground(theme.primaryColor)};
--secondary:${theme.secondaryColor};
--secondary-foreground:${readableForeground(theme.secondaryColor)};
--blush:${theme.accentColor};
--foreground:${theme.textColor};
--ring:${theme.primaryColor};
--font-heading:${fontFamily(theme.headingFont, headingFallback)};
--font-body:${fontFamily(theme.bodyFont, "sans-serif")};
--font-logo:${fontFamily(theme.logoFont, logoFallback)};
}
html{font-family:var(--font-body),sans-serif;}
.bg-primary.text-white,.bg-primary-strong.text-white{color:var(--primary-foreground);}
.bg-secondary.text-white{color:var(--secondary-foreground);}
.shop-footer{color:var(--secondary-foreground, #fff);}
:is(.shop-photo small,.shop-tabs button){color:var(--secondary-foreground, #fff);}
.shop-footer .font-logo{color:var(--secondary-foreground, #fff);}`
}

export function brandThemeFontHref(theme: BrandTheme) {
  const families = new Set([theme.headingFont, theme.bodyFont, theme.logoFont])
  const query = [...families]
    .map((name) => {
      const family = name.replaceAll(" ", "+")
      return name === "Great Vibes" || name === "Pacifico" || name === "Allura" || name === "Sacramento"
        ? `family=${family}`
        : `family=${family}:wght@400;500;600;700`
    })
    .join("&")
  return `https://fonts.googleapis.com/css2?${query}&display=swap`
}

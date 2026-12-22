import type { Metadata } from "next"
import { unstable_noStore as noStore } from "next/cache"
import { cache } from "react"
import { renderBrandText, resolveBrandName } from "@/lib/brand"
import { normalizeBrandTheme, type BrandTheme } from "@/lib/brand-theme"
import { pgQuery } from "@/src/server/db/pg"

export type SiteFaviconJson = {
  faviconIco?: string | null
  favicon16?: string | null
  favicon32?: string | null
  appleTouch?: string | null
  svg?: string | null
}

export type StorefrontSeoJson = {
  storeName?: string | null
  tagline?: string | null
  defaultMetaTitle?: string | null
  defaultMetaDescription?: string | null
  canonicalBaseUrl?: string | null
  defaultOgImageUrl?: string | null
  twitterSite?: string | null
}

const isTransientDbError = (error: unknown): boolean => {
  if (!error) return false
  if (error instanceof AggregateError && Array.isArray(error.errors)) {
    return error.errors.some((e) => isTransientDbError(e))
  }
  const anyErr = error as { code?: string; message?: string }
  const code = typeof anyErr.code === "string" ? anyErr.code : undefined
  const message = typeof anyErr.message === "string" ? anyErr.message : ""
  if (code === "ECONNREFUSED" || code === "ECONNRESET" || code === "ETIMEDOUT" || code === "ENOTFOUND") {
    return true
  }
  if (message.includes("ECONNREFUSED") || message.includes("password authentication failed")) return true
  return false
}

async function getSettingValue(group: string, key: string): Promise<unknown | null> {
  try {
    const rows = await pgQuery<Array<{ valueJson: unknown }>>(
      `SELECT "valueJson" FROM "Setting" WHERE "group" = $1 AND key = $2 LIMIT 1`,
      [group, key],
    )
    const raw = rows[0]?.valueJson
    if (raw == null) return null
    return raw
  } catch (error) {
    if (isTransientDbError(error) || (error as { code?: string })?.code === "42P01") {
      console.warn(`Settings DB unavailable for ${group}/${key}. Using defaults.`)
      return null
    }
    throw error
  }
}

function asRecord(v: unknown): Record<string, unknown> | null {
  return v != null && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null
}

function str(v: unknown): string | null {
  if (typeof v !== "string") return null
  const t = v.trim()
  return t.length ? t : null
}

export async function getSiteFavicons(): Promise<SiteFaviconJson> {
  const raw = await getSettingValue("site", "favicons")
  const o = asRecord(raw)
  if (!o) return {}
  return {
    faviconIco: str(o.faviconIco),
    favicon16: str(o.favicon16),
    favicon32: str(o.favicon32),
    appleTouch: str(o.appleTouch),
    svg: str(o.svg),
  }
}

// Request-scoped: metadata, layouts and server components share one read.
export const getStorefrontSeo = cache(async (): Promise<StorefrontSeoJson> => {
  const raw = await getSettingValue("seo", "storefront")
  const o = asRecord(raw)
  if (!o) return {}
  return {
    storeName: str(o.storeName),
    tagline: str(o.tagline),
    defaultMetaTitle: str(o.defaultMetaTitle),
    defaultMetaDescription: str(o.defaultMetaDescription),
    canonicalBaseUrl: str(o.canonicalBaseUrl),
    defaultOgImageUrl: str(o.defaultOgImageUrl),
    twitterSite: str(o.twitterSite),
  }
})

export const getBrandTheme = cache(async (): Promise<BrandTheme> => {
  return normalizeBrandTheme(await getSettingValue("site", "theme"))
})

export async function getBrandName(): Promise<string> {
  return resolveBrandName((await getStorefrontSeo()).storeName)
}

function buildIcons(f: SiteFaviconJson): Metadata["icons"] {
  const fallback: Metadata["icons"] = {
    icon: [
      { url: "/icon-light-32x32.png", media: "(prefers-color-scheme: light)" },
      { url: "/icon-dark-32x32.png", media: "(prefers-color-scheme: dark)" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: "/apple-icon.png",
  }

  type IconDesc = { url: string; sizes?: string; type?: string; media?: string }
  const icon: IconDesc[] = []

  if (f.svg) icon.push({ url: f.svg, type: "image/svg+xml" })
  if (f.favicon16) icon.push({ url: f.favicon16, sizes: "16x16" })
  if (f.favicon32) icon.push({ url: f.favicon32, sizes: "32x32" })

  // `.ico` alone must appear as rel="icon"` — `shortcut` is not enough for most browsers.
  const listed = new Set(icon.map((i) => i.url))
  if (f.faviconIco && !listed.has(f.faviconIco)) {
    icon.push({ url: f.faviconIco })
  }

  const useCustom = icon.length > 0
  const next: Metadata["icons"] = {
    icon: useCustom ? icon : fallback.icon,
    apple: f.appleTouch ?? fallback.apple,
  }

  if (f.faviconIco) {
    next.shortcut = f.faviconIco
  }

  return next
}

/** Root layout metadata from Settings (`site` / `seo` groups). Safe for public read. */
export async function getRootLayoutMetadata(): Promise<Metadata> {
  noStore()
  const [favicons, seo] = await Promise.all([getSiteFavicons(), getStorefrontSeo()])

  const brandName = resolveBrandName(seo.storeName)
  const title = renderBrandText(
    seo.defaultMetaTitle ?? (seo.tagline ? `{{store_name}} — ${seo.tagline}` : "{{store_name}}"),
    brandName,
  )
  const description = renderBrandText(seo.defaultMetaDescription ?? "Shop online at {{store_name}}.", brandName)

  const metadata: Metadata = {
    applicationName: brandName,
    title,
    description,
    openGraph: { siteName: brandName, title, description },
    icons: buildIcons(favicons),
  }

  const base = seo.canonicalBaseUrl?.replace(/\/$/, "")
  if (base) {
    try {
      metadata.metadataBase = new URL(base.endsWith("/") ? base : `${base}/`)
    } catch {
      /* ignore invalid URL */
    }
  }

  if (seo.defaultOgImageUrl) {
    metadata.openGraph = {
      ...metadata.openGraph,
      images: [{ url: seo.defaultOgImageUrl }],
    }
    metadata.twitter = {
      card: "summary_large_image",
      title,
      description,
      images: [seo.defaultOgImageUrl],
      ...(seo.twitterSite ? { site: seo.twitterSite } : {}),
    }
  }

  return metadata
}

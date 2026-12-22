"use client"

import { useEffect, useState } from "react"
import { Loader2, Save } from "lucide-react"
import { authedFetch, authedPost } from "@/lib/dashboard-fetch"
import ImageUploader from "@/components/admin/cms/ImageUploader"
import { useRefreshBrand } from "@/components/providers/brand-provider"
import { toast } from "@/lib/toast"
import {
  BODY_FONTS,
  DEFAULT_BRAND_THEME,
  HEADING_FONTS,
  LOGO_FONTS,
  normalizeBrandTheme,
  type BrandTheme,
} from "@/lib/brand-theme"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

type SettingRow = { key: string; valueJson: unknown }

const colorFields: { key: keyof BrandTheme; label: string; hint: string }[] = [
  { key: "primaryColor", label: "Primary brand color", hint: "Buttons, links, badges and highlights." },
  { key: "secondaryColor", label: "Secondary brand color", hint: "Secondary actions, footer and dark surfaces." },
  { key: "accentColor", label: "Accent background", hint: "Header and soft section backgrounds." },
  { key: "textColor", label: "Text color", hint: "Main text across the storefront and admin." },
]

const fontFields: { key: keyof BrandTheme; label: string; options: readonly string[] }[] = [
  { key: "headingFont", label: "Heading font", options: HEADING_FONTS },
  { key: "bodyFont", label: "Body font", options: BODY_FONTS },
  { key: "logoFont", label: "Logo font", options: LOGO_FONTS },
]

const logoFields: { key: keyof BrandTheme; label: string; hint: string }[] = [
  { key: "logoUrl", label: "Main logo", hint: "Used in the website header and customer login pages. Falls back to the CMS header logo." },
  { key: "footerLogoUrl", label: "Footer logo", hint: "Used in the website footer. Falls back to the main logo, then the CMS footer logo." },
  { key: "adminLogoUrl", label: "Admin logo", hint: "Used in the admin sidebar and admin login. Falls back to the main logo." },
]

export default function BrandAppearanceSettings() {
  const refreshBrand = useRefreshBrand()
  const [form, setForm] = useState<BrandTheme>(DEFAULT_BRAND_THEME)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    let cancelled = false
    authedFetch<SettingRow[]>("/api/v1/settings?group=site")
      .then((rows) => {
        if (cancelled) return
        setForm(normalizeBrandTheme(rows.find((row) => row.key === "theme")?.valueJson))
      })
      .catch((e: Error) => {
        if (!cancelled) setError(e.message)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const save = async () => {
    setSaving(true)
    setError("")
    try {
      await authedPost("/api/v1/settings", { group: "site", key: "theme", valueJson: form })
      refreshBrand()
      toast.success("Brand appearance saved")
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed")
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <p className="text-sm text-muted-foreground">Loading appearance settings…</p>

  return (
    <div className="space-y-6 border border-border bg-white p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-heading text-xl font-bold text-foreground">Brand appearance</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Colors, fonts, logos and the page loader image apply globally to the website.
            Only super admin can change these settings.
          </p>
        </div>
        <Button type="button" onClick={() => void save()} disabled={saving} className="gap-2 bg-primary text-white hover:bg-secondary">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {saving ? "Saving…" : "Save appearance"}
        </Button>
      </div>
      {error ? <p className="bg-blush px-3 py-2 text-sm text-destructive">{error}</p> : null}

      <div>
        <h3 className="mb-3 font-heading text-sm font-semibold uppercase tracking-wide">Colors</h3>
        <div className="grid gap-4 md:grid-cols-2">
          {colorFields.map((field) => (
            <div key={field.key} className="space-y-2">
              <Label htmlFor={`theme-${field.key}`}>{field.label}</Label>
              <div className="flex items-center gap-3">
                <input
                  id={`theme-${field.key}`}
                  type="color"
                  value={form[field.key]}
                  onChange={(e) => setForm((prev) => ({ ...prev, [field.key]: e.target.value }))}
                  className="h-10 w-14 cursor-pointer border border-border bg-white"
                />
                <Input
                  aria-label={`${field.label} hex value`}
                  value={form[field.key]}
                  maxLength={7}
                  onChange={(e) => setForm((prev) => ({ ...prev, [field.key]: e.target.value }))}
                  className="max-w-36 border-border font-mono"
                />
              </div>
              <p className="text-xs text-muted-foreground">{field.hint}</p>
            </div>
          ))}
        </div>
      </div>

      <div>
        <h3 className="mb-3 font-heading text-sm font-semibold uppercase tracking-wide">Fonts</h3>
        <div className="grid gap-4 md:grid-cols-3">
          {fontFields.map((field) => (
            <div key={field.key} className="space-y-2">
              <Label htmlFor={`theme-${field.key}`}>{field.label}</Label>
              <select
                id={`theme-${field.key}`}
                value={form[field.key]}
                onChange={(e) => setForm((prev) => ({ ...prev, [field.key]: e.target.value }))}
                className="h-10 w-full border border-border bg-white px-3 text-sm"
              >
                {field.options.map((font) => (
                  <option key={font} value={font}>{font}</option>
                ))}
              </select>
              <p className="text-lg" style={{ fontFamily: `"${form[field.key]}"` }}>{form[field.key]}</p>
            </div>
          ))}
        </div>
      </div>

      <div>
        <h3 className="mb-3 font-heading text-sm font-semibold uppercase tracking-wide">Logos</h3>
        <div className="grid gap-4 md:grid-cols-3">
          {logoFields.map((field) => (
            <div key={field.key} className={`space-y-3 border border-border p-4 ${field.key === "footerLogoUrl" ? "bg-secondary text-white" : "bg-blush"}`}>
              <Label>{field.label}</Label>
              <ImageUploader
                folder="site/logos"
                value={form[field.key] || ""}
                onChange={(url) => setForm((prev) => ({ ...prev, [field.key]: url }))}
                className="w-full"
              />
              <p className={`text-xs ${field.key === "footerLogoUrl" ? "text-white/70" : "text-muted-foreground"}`}>{field.hint}</p>
            </div>
          ))}
        </div>
      </div>

      <div>
        <h3 className="mb-3 font-heading text-sm font-semibold uppercase tracking-wide">Page loader</h3>
        <div className="max-w-sm space-y-3 border border-border bg-blush p-4">
          <Label>Loader image</Label>
          <ImageUploader
            folder="site/loader"
            value={form.loaderImageUrl || ""}
            onChange={(url) => setForm((prev) => ({ ...prev, loaderImageUrl: url }))}
            className="w-full"
          />
          <p className="text-xs text-muted-foreground">
            Shown on the website page loader. Leave empty to use the default spinner.
          </p>
        </div>
      </div>
    </div>
  )
}

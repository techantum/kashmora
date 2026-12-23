"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { ChevronDown, ChevronUp, Eye, Loader2, Save } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { authedFetch, authedPost } from "@/lib/dashboard-fetch"
import { toast } from "@/lib/toast"
import ImageUploader from "./ImageUploader"
import DynamicList from "./DynamicList"
import { HOME_SECTION_LABELS, HOME_SECTION_ORDER, type HomeSectionType } from "@/lib/homepage"

type CmsSection = { sectionType: string; position: number; contentJson: Record<string, any> }
type CmsPage = { slug: string; title: string; status: "draft" | "published"; sections: CmsSection[]; metaTitle?: string; metaDescription?: string }
type Option = { id: string; label: string; slug?: string }

const emptySection = (type: string): Record<string, any> => ({
  title: HOME_SECTION_LABELS[type as HomeSectionType] || type,
  subtitle: "",
  hidden: false,
  enabled: true,
  limit: 8,
  items: [],
})

function move<T>(list: T[], index: number, direction: -1 | 1) {
  const next = [...list]
  const target = index + direction
  if (target < 0 || target >= next.length) return list
  ;[next[index], next[target]] = [next[target], next[index]]
  return next
}

export default function HomepageManager() {
  const [page, setPage] = useState<CmsPage | null>(null)
  const [header, setHeader] = useState<CmsPage | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [open, setOpen] = useState<string>("hero")
  const [products, setProducts] = useState<Option[]>([])
  const [categories, setCategories] = useState<Option[]>([])
  const [concerns, setConcerns] = useState<Option[]>([])
  const [skinTypes, setSkinTypes] = useState<Option[]>([])
  const [ingredients, setIngredients] = useState<Option[]>([])
  const [combos, setCombos] = useState<Option[]>([])

  useEffect(() => {
    const controller = new AbortController()
    Promise.all([
      authedFetch<CmsPage | null>("/api/v1/cms/pages?edit=1&slug=home", { signal: controller.signal }),
      authedFetch<CmsPage | null>("/api/v1/cms/pages?edit=1&slug=home-draft", { signal: controller.signal }),
      authedFetch<CmsPage | null>("/api/v1/cms/pages?edit=1&slug=header", { signal: controller.signal }),
      authedFetch<CmsPage | null>("/api/v1/cms/pages?edit=1&slug=header-draft", { signal: controller.signal }),
      fetch("/api/v1/products?page=1&limit=100").then((r) => r.json()),
      fetch("/api/v1/categories").then((r) => r.json()),
      fetch("/api/v1/catalog").then((r) => r.json()).catch(() => null),
      fetch("/api/v1/ingredients").then((r) => r.json()).catch(() => null),
      fetch("/api/v1/bundles?limit=50").then((r) => r.json()).catch(() => null),
    ]).then(([homePage, homeDraft, headerPage, headerDraft, productPayload, categoryPayload, catalogPayload, ingredientPayload, bundlePayload]) => {
      const publishedHome = homePage || { slug: "home", title: "Home Page", status: "draft" as const, sections: [] }
      const home = homeDraft?.sections?.length ? { ...homeDraft, status: publishedHome.status } : publishedHome
      const existing = new Map(home.sections.map((section) => [section.sectionType, section]))
      const orderedTypes = [
        ...home.sections.sort((a, b) => a.position - b.position).map((section) => section.sectionType),
        ...HOME_SECTION_ORDER.filter((type) => !existing.has(type)),
      ]
      const sections = [...new Set(orderedTypes)].map((type, position) => existing.get(type) || { sectionType: type, position, contentJson: emptySection(type) })
      setPage({ ...home, sections })
      const publishedHeader = headerPage || { slug: "header", title: "Header Settings", status: "published" as const, sections: [] }
      setHeader(headerDraft?.sections?.length ? { ...headerDraft, status: publishedHeader.status } : publishedHeader)
      const productItems = productPayload?.data?.items || productPayload?.items || []
      setProducts(productItems.map((item: any) => ({ id: item.id, label: item.name, slug: item.slug })))
      const cats = categoryPayload?.data || categoryPayload || []
      setCategories((Array.isArray(cats) ? cats : []).map((item: any) => ({ id: item.slug, label: item.name, slug: item.slug })))
      const catalog = catalogPayload?.data || catalogPayload || {}
      const concernRows = catalog.concerns || catalog.SKIN_CONCERN || []
      setConcerns((Array.isArray(concernRows) ? concernRows : []).map((item: any) => ({ id: item.value || item.slug, label: item.label || item.name, slug: item.value || item.slug })))
      setSkinTypes([])
      const ings = ingredientPayload?.data || ingredientPayload || []
      setIngredients((Array.isArray(ings) ? ings : []).map((item: any) => ({ id: item.slug, label: item.name, slug: item.slug })))
      const bundles = bundlePayload?.data?.items || bundlePayload?.data || bundlePayload?.items || []
      setCombos((Array.isArray(bundles) ? bundles : []).map((item: any) => ({ id: item.id, label: item.name, slug: item.slug })))
    }).catch(() => undefined).finally(() => {
      if (!controller.signal.aborted) setLoading(false)
    })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    fetch("/api/master/all?activeOnly=true").then((r) => r.json()).then((payload) => {
      const groups = payload?.data || payload || []
      const values = (Array.isArray(groups) ? groups : []).flatMap((group: any) =>
        (group.values || []).map((value: any) => ({ ...value, groupKey: value.groupKey || group.key })),
      )
      setConcerns(values.filter((item: any) => String(item.groupKey || "").includes("CONCERN")).map((item: any) => ({ id: item.value, label: item.label, slug: item.value })))
      setSkinTypes(values.filter((item: any) => item.groupKey === "SKIN_TYPE").map((item: any) => ({ id: item.value, label: item.label, slug: item.value })))
    }).catch(() => undefined)
  }, [])

  const announcement = useMemo(() => header?.sections.find((section) => section.sectionType === "announcement")?.contentJson || { items: [] }, [header])
  const nav = useMemo(() => header?.sections.find((section) => section.sectionType === "header")?.contentJson || { items: [] }, [header])

  function updateHomeSection(type: string, content: Record<string, any>) {
    if (!page) return
    const sections = page.sections.some((section) => section.sectionType === type)
      ? page.sections.map((section) => section.sectionType === type ? { ...section, contentJson: content } : section)
      : [...page.sections, { sectionType: type, position: page.sections.length, contentJson: content }]
    setPage({ ...page, sections })
  }

  function updateHeaderSection(type: string, content: Record<string, any>) {
    if (!header) return
    const sections = header.sections.some((section) => section.sectionType === type)
      ? header.sections.map((section) => section.sectionType === type ? { ...section, contentJson: content } : section)
      : [...header.sections, { sectionType: type, position: header.sections.length, contentJson: content }]
    setHeader({ ...header, sections })
  }

  async function save(status: "draft" | "published") {
    if (!page || !header) return
    setSaving(true)
    try {
      const homeSections = page.sections.map((section, position) => ({ ...section, position }))
      const headerSections = header.sections.map((section, position) => ({ ...section, position }))
      await authedPost("/api/v1/cms/pages", {
        slug: "home-draft",
        title: page.title || "Home Page",
        status: "draft",
        sections: homeSections,
        metaTitle: page.metaTitle || "",
        metaDescription: page.metaDescription || "",
      })
      await authedPost("/api/v1/cms/pages", {
        slug: "header-draft",
        title: header.title || "Header Settings",
        status: "draft",
        sections: headerSections,
      })
      if (status === "published") {
        await authedPost("/api/v1/cms/pages", {
          slug: "home",
          title: page.title || "Home Page",
          status: "published",
          sections: homeSections,
          metaTitle: page.metaTitle || "",
          metaDescription: page.metaDescription || "",
        })
        await authedPost("/api/v1/cms/pages", {
          slug: "header",
          title: header.title || "Header Settings",
          status: "published",
          sections: headerSections,
        })
      }
      setPage({ ...page, status: status === "published" ? "published" : page.status })
      toast.success(status === "published" ? "Homepage published" : "Draft saved")
    } catch {
      toast.error("Could not save homepage")
    } finally {
      setSaving(false)
    }
  }

  if (loading || !page) {
    return <div className="flex h-64 items-center justify-center"><Loader2 className="h-8 w-8 animate-spin" /></div>
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Homepage management</h2>
          <p className="text-sm text-muted-foreground">Enable, reorder and edit each customer-facing section. Preview the draft before publishing.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild><Link href="/admin/cms/preview" target="_blank"><Eye className="mr-2 h-4 w-4" />Preview draft</Link></Button>
          <Button variant="outline" disabled={saving} onClick={() => void save("draft")}>Save draft</Button>
          <Button disabled={saving} onClick={() => void save("published")}>{saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}Publish</Button>
        </div>
      </div>

      <section className="rounded-lg border p-4 space-y-3">
        <h3 className="font-semibold">Announcement bar</h3>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={announcement.hidden !== true} onChange={(e) => updateHeaderSection("announcement", { ...announcement, hidden: !e.target.checked })} />
          Show announcement bar
        </label>
        <DynamicList
          title="Messages"
          items={announcement.items || []}
          onChange={(items) => updateHeaderSection("announcement", { ...announcement, items })}
          renderItem={(item: any, index: number) => (
            <div className="grid gap-3 sm:grid-cols-2">
              <Input placeholder="Promotional message" value={item.title || ""} onChange={(e) => {
                const items = [...(announcement.items || [])]; items[index] = { ...item, title: e.target.value }; updateHeaderSection("announcement", { ...announcement, items })
              }} />
              <Input placeholder="Shipping offer or supporting text" value={item.description || ""} onChange={(e) => {
                const items = [...(announcement.items || [])]; items[index] = { ...item, description: e.target.value }; updateHeaderSection("announcement", { ...announcement, items })
              }} />
              <Input placeholder="Coupon code" value={item.coupon || ""} onChange={(e) => {
                const items = [...(announcement.items || [])]; items[index] = { ...item, coupon: e.target.value }; updateHeaderSection("announcement", { ...announcement, items })
              }} />
              <Input placeholder="Link" value={item.url || ""} onChange={(e) => {
                const items = [...(announcement.items || [])]; items[index] = { ...item, url: e.target.value }; updateHeaderSection("announcement", { ...announcement, items })
              }} />
              <Input type="datetime-local" value={item.startAt || ""} onChange={(e) => {
                const items = [...(announcement.items || [])]; items[index] = { ...item, startAt: e.target.value }; updateHeaderSection("announcement", { ...announcement, items })
              }} />
              <Input type="datetime-local" value={item.endAt || ""} onChange={(e) => {
                const items = [...(announcement.items || [])]; items[index] = { ...item, endAt: e.target.value }; updateHeaderSection("announcement", { ...announcement, items })
              }} />
            </div>
          )}
        />
      </section>

      <section className="rounded-lg border p-4 space-y-3">
        <h3 className="font-semibold">Header and navigation</h3>
        <DynamicList
          title="Menu items"
          items={nav.items || []}
          onChange={(items) => updateHeaderSection("header", { ...nav, items })}
          renderItem={(item: any, index: number) => (
            <div className="grid gap-3 sm:grid-cols-2">
              <Input placeholder="Label" value={item.title || ""} onChange={(e) => {
                const items = [...(nav.items || [])]; items[index] = { ...item, title: e.target.value }; updateHeaderSection("header", { ...nav, items })
              }} />
              <Input placeholder="Link" value={item.url || ""} onChange={(e) => {
                const items = [...(nav.items || [])]; items[index] = { ...item, url: e.target.value }; updateHeaderSection("header", { ...nav, items })
              }} />
              <Input placeholder="Category slug" value={item.category || ""} onChange={(e) => {
                const items = [...(nav.items || [])]; items[index] = { ...item, category: e.target.value }; updateHeaderSection("header", { ...nav, items })
              }} />
              <select className="rounded-md border px-3 py-2 text-sm" value={item.source || ""} onChange={(e) => {
                const items = [...(nav.items || [])]; items[index] = { ...item, source: e.target.value }; updateHeaderSection("header", { ...nav, items })
              }}>
                <option value="">Direct link</option>
                <option value="concerns">Shop by concern</option>
                <option value="ingredients">Shop by ingredients</option>
                <option value="combos">Combos and kits</option>
                <option value="offers">Offers</option>
                <option value="guides">Beauty guide</option>
              </select>
            </div>
          )}
        />
      </section>

      <div className="space-y-3">
        {page.sections.map((section, index) => {
          const content = section.contentJson || {}
          const visible = content.hidden !== true && content.enabled !== false
          return (
            <section key={section.sectionType} className="rounded-lg border">
              <div className="flex flex-wrap items-center gap-2 p-4">
                <button className="font-semibold" onClick={() => setOpen(open === section.sectionType ? "" : section.sectionType)}>
                  {HOME_SECTION_LABELS[section.sectionType as HomeSectionType] || section.sectionType}
                </button>
                <label className="ml-auto flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={visible} onChange={(e) => updateHomeSection(section.sectionType, { ...content, hidden: !e.target.checked, enabled: e.target.checked })} />
                  Enabled
                </label>
                <Button type="button" variant="ghost" size="sm" onClick={() => setPage({ ...page, sections: move(page.sections, index, -1) })} disabled={index === 0}><ChevronUp className="h-4 w-4" /></Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => setPage({ ...page, sections: move(page.sections, index, 1) })} disabled={index === page.sections.length - 1}><ChevronDown className="h-4 w-4" /></Button>
              </div>
              {open === section.sectionType && (
                <div className="space-y-4 border-t p-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Label>Title<Input value={content.title || ""} onChange={(e) => updateHomeSection(section.sectionType, { ...content, title: e.target.value })} /></Label>
                    <Label>Subtitle<Input value={content.subtitle || ""} onChange={(e) => updateHomeSection(section.sectionType, { ...content, subtitle: e.target.value })} /></Label>
                    <Label>Section limit<Input type="number" min={1} max={24} value={content.limit || 8} onChange={(e) => updateHomeSection(section.sectionType, { ...content, limit: Number(e.target.value) })} /></Label>
                    <Label>Campaign start<Input type="datetime-local" value={content.startAt || ""} onChange={(e) => updateHomeSection(section.sectionType, { ...content, startAt: e.target.value })} /></Label>
                    <Label>Campaign end<Input type="datetime-local" value={content.endAt || ""} onChange={(e) => updateHomeSection(section.sectionType, { ...content, endAt: e.target.value })} /></Label>
                  </div>
                  {section.sectionType === "hero" && (
                    <DynamicList title="Banners" items={content.items || []} onChange={(items) => updateHomeSection("hero", { ...content, items })} renderItem={(item: any, itemIndex: number) => (
                      <div className="grid gap-3 sm:grid-cols-2">
                        <Input placeholder="Heading" value={item.title || ""} onChange={(e) => { const items = [...content.items]; items[itemIndex] = { ...item, title: e.target.value }; updateHomeSection("hero", { ...content, items }) }} />
                        <Input placeholder="Supporting text" value={item.description || ""} onChange={(e) => { const items = [...content.items]; items[itemIndex] = { ...item, description: e.target.value }; updateHomeSection("hero", { ...content, items }) }} />
                        <Input placeholder="CTA label" value={item.label || ""} onChange={(e) => { const items = [...content.items]; items[itemIndex] = { ...item, label: e.target.value }; updateHomeSection("hero", { ...content, items }) }} />
                        <Input placeholder="CTA destination" value={item.url || ""} onChange={(e) => { const items = [...content.items]; items[itemIndex] = { ...item, url: e.target.value }; updateHomeSection("hero", { ...content, items }) }} />
                        <select className="rounded-md border px-3 py-2 text-sm" value={item.align || "left"} onChange={(e) => { const items = [...content.items]; items[itemIndex] = { ...item, align: e.target.value }; updateHomeSection("hero", { ...content, items }) }}>
                          <option value="left">Left</option><option value="center">Center</option><option value="right">Right</option>
                        </select>
                        <Input placeholder="Campaign name" value={item.campaign || item.eyebrow || ""} onChange={(e) => { const items = [...content.items]; items[itemIndex] = { ...item, campaign: e.target.value, eyebrow: e.target.value }; updateHomeSection("hero", { ...content, items }) }} />
                        <div><p className="mb-1 text-xs">Desktop banner</p><ImageUploader value={item.image || ""} onChange={(image) => { const items = [...content.items]; items[itemIndex] = { ...item, image }; updateHomeSection("hero", { ...content, items }) }} /></div>
                        <div><p className="mb-1 text-xs">Mobile banner</p><ImageUploader value={item.mobileImage || ""} onChange={(mobileImage) => { const items = [...content.items]; items[itemIndex] = { ...item, mobileImage }; updateHomeSection("hero", { ...content, items }) }} /></div>
                        <Input type="datetime-local" value={item.startAt || ""} onChange={(e) => { const items = [...content.items]; items[itemIndex] = { ...item, startAt: e.target.value }; updateHomeSection("hero", { ...content, items }) }} />
                        <Input type="datetime-local" value={item.endAt || ""} onChange={(e) => { const items = [...content.items]; items[itemIndex] = { ...item, endAt: e.target.value }; updateHomeSection("hero", { ...content, items }) }} />
                      </div>
                    )} />
                  )}
                  {["bestsellers", "featured", "routine"].includes(section.sectionType) && (
                    <Picker label="Selected products" options={products} values={content.productIds || []} onChange={(productIds) => updateHomeSection(section.sectionType, { ...content, productIds })} />
                  )}
                  {section.sectionType === "categories" && (
                    <Picker label="Selected categories" options={categories} values={content.categorySlugs || []} onChange={(categorySlugs) => updateHomeSection(section.sectionType, { ...content, categorySlugs })} />
                  )}
                  {section.sectionType === "concerns" && (
                    <Picker label="Selected concerns" options={concerns} values={content.concernSlugs || []} onChange={(concernSlugs) => updateHomeSection(section.sectionType, { ...content, concernSlugs })} />
                  )}
                  {section.sectionType === "skin-types" && (
                    <Picker label="Selected skin types" options={skinTypes} values={content.categorySlugs || []} onChange={(categorySlugs) => updateHomeSection(section.sectionType, { ...content, categorySlugs })} />
                  )}
                  {section.sectionType === "ingredients" && (
                    <Picker label="Selected ingredients" options={ingredients} values={content.ingredientSlugs || []} onChange={(ingredientSlugs) => updateHomeSection(section.sectionType, { ...content, ingredientSlugs })} />
                  )}
                  {section.sectionType === "combos" && (
                    <Picker label="Selected combos" options={combos} values={content.comboIds || []} onChange={(comboIds) => updateHomeSection(section.sectionType, { ...content, comboIds })} />
                  )}
                  {section.sectionType === "why" && (
                    <DynamicList title="Verified trust points" items={content.items || []} onChange={(items) => updateHomeSection("why", { ...content, items })} renderItem={(item: any, itemIndex: number) => (
                      <div className="grid gap-3">
                        <Input placeholder="Title" value={item.title || ""} onChange={(e) => { const items = [...content.items]; items[itemIndex] = { ...item, title: e.target.value }; updateHomeSection("why", { ...content, items }) }} />
                        <Textarea placeholder="Verified information only" value={item.description || ""} onChange={(e) => { const items = [...content.items]; items[itemIndex] = { ...item, description: e.target.value }; updateHomeSection("why", { ...content, items }) }} />
                        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={item.verified === true} onChange={(e) => { const items = [...content.items]; items[itemIndex] = { ...item, verified: e.target.checked }; updateHomeSection("why", { ...content, items }) }} /> Approved for display</label>
                      </div>
                    )} />
                  )}
                  {section.sectionType === "guides" && (
                    <DynamicList title="Guides" items={content.items || []} onChange={(items) => updateHomeSection("guides", { ...content, items })} renderItem={(item: any, itemIndex: number) => (
                      <div className="grid gap-3 sm:grid-cols-2">
                        <Input placeholder="Title" value={item.title || ""} onChange={(e) => { const items = [...content.items]; items[itemIndex] = { ...item, title: e.target.value }; updateHomeSection("guides", { ...content, items }) }} />
                        <Input placeholder="Slug" value={item.slug || ""} onChange={(e) => { const items = [...content.items]; items[itemIndex] = { ...item, slug: e.target.value }; updateHomeSection("guides", { ...content, items }) }} />
                        <select className="rounded-md border px-3 py-2 text-sm" value={item.kind || ""} onChange={(e) => { const items = [...content.items]; items[itemIndex] = { ...item, kind: e.target.value }; updateHomeSection("guides", { ...content, items }) }}>
                          <option value="">Guide type</option>
                          <option>Skin care guides</option>
                          <option>Hair care guides</option>
                          <option>Makeup tutorials</option>
                          <option>Ingredient education</option>
                          <option>Product usage</option>
                          <option>Beauty routines</option>
                        </select>
                        <Input placeholder="Related product slugs, comma separated" value={(item.relatedProducts || []).join(", ")} onChange={(e) => { const items = [...content.items]; items[itemIndex] = { ...item, relatedProducts: e.target.value.split(",").map((part: string) => part.trim()).filter(Boolean) }; updateHomeSection("guides", { ...content, items }) }} />
                        <Textarea className="sm:col-span-2" placeholder="Article text" value={item.body || ""} onChange={(e) => { const items = [...content.items]; items[itemIndex] = { ...item, body: e.target.value }; updateHomeSection("guides", { ...content, items }) }} />
                        <ImageUploader value={item.image || ""} onChange={(image) => { const items = [...content.items]; items[itemIndex] = { ...item, image }; updateHomeSection("guides", { ...content, items }) }} />
                      </div>
                    )} />
                  )}
                  {section.sectionType === "routine" && (
                    <DynamicList title="Routine steps" items={content.items || []} onChange={(items) => updateHomeSection("routine", { ...content, items })} renderItem={(item: any, itemIndex: number) => (
                      <div className="grid gap-3 sm:grid-cols-2">
                        <Input placeholder="Step title" value={item.title || ""} onChange={(e) => { const items = [...content.items]; items[itemIndex] = { ...item, title: e.target.value }; updateHomeSection("routine", { ...content, items }) }} />
                        <Input placeholder="Category slug" value={item.category || ""} onChange={(e) => { const items = [...content.items]; items[itemIndex] = { ...item, category: e.target.value }; updateHomeSection("routine", { ...content, items }) }} />
                        <Input placeholder="Link" value={item.url || ""} onChange={(e) => { const items = [...content.items]; items[itemIndex] = { ...item, url: e.target.value }; updateHomeSection("routine", { ...content, items }) }} />
                      </div>
                    )} />
                  )}
                  {section.sectionType === "newsletter" && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Input placeholder="Email placeholder" value={content.eyebrow || ""} onChange={(e) => updateHomeSection("newsletter", { ...content, eyebrow: e.target.value })} />
                      <Input placeholder="Button label" value={content.label || ""} onChange={(e) => updateHomeSection("newsletter", { ...content, label: e.target.value })} />
                      <Textarea placeholder="Description" value={content.description || ""} onChange={(e) => updateHomeSection("newsletter", { ...content, description: e.target.value })} />
                    </div>
                  )}
                </div>
              )}
            </section>
          )
        })}
      </div>
    </div>
  )
}

function Picker({ label, options, values, onChange }: { label: string; options: Option[]; values: string[]; onChange: (values: string[]) => void }) {
  return (
    <div>
      <p className="mb-2 text-sm font-medium">{label}</p>
      <div className="grid max-h-48 gap-2 overflow-auto rounded-md border p-3 sm:grid-cols-2">
        {options.length === 0 && <p className="text-sm text-muted-foreground">No published options are available yet.</p>}
        {options.map((option) => {
          const id = option.slug || option.id
          const checked = values.includes(id) || values.includes(option.id)
          return (
            <label key={option.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked ? [...values, id] : values.filter((value) => value !== id && value !== option.id))} />
              {option.label}
            </label>
          )
        })}
      </div>
    </div>
  )
}

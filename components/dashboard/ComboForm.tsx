"use client"

import { useEffect, useMemo, useState } from "react"
import { authedFetch, authedPost, authedPut } from "@/lib/dashboard-fetch"
import ImageUploader from "@/components/admin/cms/ImageUploader"
import { normalizeMediaUrl } from "@/lib/storefront-products"

type ProductLite = { id: string; name: string; slug: string; thumbnail?: string | null; price: number }

type ComboFormProps = {
  bundleId?: string
  onSaved?: (bundleId: string) => void
}

type BundlePayload = {
  name: string
  slug: string
  pricingMode: "fixed" | "dynamic"
  comboPrice?: number | null
  description?: string | null
  image?: string | null
  isActive: boolean
  productIds: string[]
}

export function ComboForm({ bundleId, onSaved }: ComboFormProps) {
  const [name, setName] = useState("")
  const [slug, setSlug] = useState("")
  const [pricingMode, setPricingMode] = useState<"fixed" | "dynamic">("fixed")
  const [comboPrice, setComboPrice] = useState("")
  const [description, setDescription] = useState("")
  const [image, setImage] = useState("")
  const [isActive, setIsActive] = useState(true)
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([])
  const [products, setProducts] = useState<ProductLite[]>([])
  const [search, setSearch] = useState("")
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    Promise.all([
      authedFetch<{ items?: any[] }>("/api/v1/products?page=1&limit=500"),
      bundleId ? authedFetch<any>(`/api/admin/bundles/${bundleId}`) : Promise.resolve(null),
    ])
      .then(([productsRes, bundleRes]) => {
        if (cancelled) return
        const rows = (productsRes as any)?.items ?? (productsRes as any)?.data?.items ?? []
        const lite = (Array.isArray(rows) ? rows : [])
          .filter((p) => p?.id && p?.name && p?.slug && p?.status === "published" && p?.isActive !== false)
          .map((p) => ({
            id: String(p.id),
            name: String(p.name),
            slug: String(p.slug),
            thumbnail: p.thumbnail ? String(p.thumbnail) : null,
            price: Number(p.price ?? 0)
          }))
        setProducts(lite)
        if (bundleRes) {
          setName(bundleRes.name ?? "")
          setSlug(bundleRes.slug ?? "")
          setPricingMode(bundleRes.pricingMode === "dynamic" ? "dynamic" : "fixed")
          setComboPrice(bundleRes.comboPrice != null ? String(bundleRes.comboPrice) : "")
          setDescription(bundleRes.description ?? "")
          setImage(normalizeMediaUrl(bundleRes.image) || bundleRes.image || "")
          setIsActive(bundleRes.isActive !== false)
          setSelectedProductIds(Array.isArray(bundleRes.products) ? bundleRes.products.map((x: any) => String(x.productId)) : [])
        }
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load combo data")
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [bundleId])

  useEffect(() => {
    if (!slug || slug.trim().length === 0 || slug === name) {
      const auto = name
        .trim()
        .toLowerCase()
        .replace(/\s+/g, "-")
        .replace(/[^a-z0-9_-]/g, "")
      setSlug(auto)
    }
  }, [name])

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return products
    return products.filter((p) => p.name.toLowerCase().includes(q) || p.slug.toLowerCase().includes(q))
  }, [products, search])

  const sumOfSelectedPrices = useMemo(() => {
    return selectedProductIds.reduce((sum, id) => {
      const prod = products.find((p) => p.id === id)
      return sum + (prod?.price ?? 0)
    }, 0)
  }, [selectedProductIds, products])

  const isPriceTooHigh = useMemo(() => {
    if (pricingMode !== "fixed" || selectedProductIds.length === 0 || !comboPrice) return false
    const priceNum = Number(comboPrice)
    return priceNum >= sumOfSelectedPrices
  }, [pricingMode, selectedProductIds, comboPrice, sumOfSelectedPrices])

  const canSave = useMemo(() => {
    if (name.trim().length < 2) return false
    if (!slug || !/^[a-z0-9_-]+$/.test(slug)) return false
    if (!image || image.trim().length === 0) return false
    if (selectedProductIds.length < 1 || selectedProductIds.length > 3) return false
    if (pricingMode === "fixed") {
      const n = Number(comboPrice)
      if (!Number.isFinite(n) || n <= 0) return false
      if (n >= sumOfSelectedPrices) return false
    }
    return true
  }, [name, slug, image, selectedProductIds, pricingMode, comboPrice, sumOfSelectedPrices])

  const toggleProduct = (productId: string) => {
    setSelectedProductIds((prev) => {
      if (prev.includes(productId)) return prev.filter((id) => id !== productId)
      if (prev.length >= 3) return prev
      return [...prev, productId]
    })
  }

  const save = async () => {
    if (!canSave) return
    setSaving(true)
    setError("")
    const payload: BundlePayload = {
      name: name.trim(),
      slug: slug.trim(),
      pricingMode,
      comboPrice: pricingMode === "fixed" ? Number(comboPrice) : null,
      description: description.trim() || null,
      image: image.trim() || null,
      isActive,
      productIds: selectedProductIds,
    }
    try {
      const result = bundleId
        ? await authedPut<any>(`/api/admin/bundles/${bundleId}`, payload)
        : await authedPost<any>("/api/admin/bundles", payload)
      onSaved?.(String(result.id))
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save combo")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="rounded-2xl border border-border bg-white p-5 md:p-6 space-y-4">
      {error ? <p className="rounded bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p> : null}
      {loading ? <p className="text-sm text-muted-foreground">Loading...</p> : null}
      <div className="grid gap-3 md:grid-cols-2">
        <label className="block text-sm">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Combo name</span>
          <input className="mt-1 w-full rounded border px-3 py-2 text-sm" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="block text-sm">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Slug</span>
          <input className="mt-1 w-full rounded border px-3 py-2 text-sm" value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/\s+/g, "-"))} />
        </label>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <label className="block text-sm">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Pricing mode</span>
          <select className="mt-1 w-full rounded border px-3 py-2 text-sm" value={pricingMode} onChange={(e) => setPricingMode(e.target.value as "fixed" | "dynamic")}>
            <option value="fixed">Fixed</option>
            <option value="dynamic">Dynamic</option>
          </select>
        </label>
        <div className="space-y-1">
          <label className="block text-sm">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Combo price</span>
            <input className="mt-1 w-full rounded border px-3 py-2 text-sm disabled:bg-gray-50" type="number" min={1} step="0.01" value={comboPrice} disabled={pricingMode !== "fixed"} onChange={(e) => setComboPrice(e.target.value)} />
          </label>
          {pricingMode === "fixed" && selectedProductIds.length > 0 && (
            <p className="text-[11px] text-muted-foreground">
              Total price of selected products: <span className="font-semibold text-black">Rs.{sumOfSelectedPrices.toFixed(2)}</span>
            </p>
          )}
          {isPriceTooHigh && (
            <p className="text-xs text-red-600 font-medium">
              the price of the combo should be less than the total price of all products in that combo
            </p>
          )}
        </div>
        <label className="flex items-center gap-2 pt-6 text-sm">
          <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
          Active
        </label>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <label className="block text-sm">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Combo image <span className="text-red-500">*</span></span>
          <div className="mt-1">
            <ImageUploader folder="bundles/cover" value={image} onChange={setImage} className="w-full max-w-xs" />
          </div>
        </label>
        <label className="block text-sm">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Description</span>
          <input className="mt-1 w-full rounded border px-3 py-2 text-sm" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional" />
        </label>
      </div>
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Products (max 3)
        </p>
        <input className="w-full rounded border px-3 py-2 text-sm" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search products..." />
        <div className="grid max-h-72 gap-2 overflow-auto rounded border p-2 md:grid-cols-2">
          {filteredProducts.map((p) => {
            const checked = selectedProductIds.includes(p.id)
            const blocked = !checked && selectedProductIds.length >= 3
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => toggleProduct(p.id)}
                disabled={blocked}
                className={`rounded border px-3 py-2 text-left text-sm flex justify-between items-center transition-all ${
                  checked ? "border-primary-strong bg-blush shadow-sm" : "border-border hover:border-primary-strong/50"
                } disabled:opacity-50`}
              >
                <div>
                  <p className="font-semibold text-foreground">{p.name}</p>
                  <p className="text-xs text-muted-foreground">{p.slug}</p>
                </div>
                <div className="ml-2 flex-shrink-0 text-right">
                  <span className="rounded-full bg-blush px-2 py-0.5 text-[11px] font-semibold text-primary-strong">
                    Rs.{p.price.toFixed(2)}
                  </span>
                </div>
              </button>
            )
          })}
        </div>
      </div>
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => void save()}
          disabled={!canSave || saving}
          className="rounded-full bg-primary-strong px-5 py-2 text-xs font-semibold uppercase tracking-wide text-white disabled:opacity-50"
        >
          {saving ? "Saving..." : bundleId ? "Update combo" : "Create combo"}
        </button>
      </div>
    </div>
  )
}

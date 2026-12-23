"use client"

import { useEffect, useState } from "react"
import { authedFetch } from "@/lib/dashboard-fetch"
import { uploadAdminImage } from "@/lib/admin-upload"

type ProductOption = { id: string; name: string }
type RecordRow = {
  id: string
  productId: string
  productName?: string | null
  beforeImage: string
  afterImage: string
  usageDuration?: string | null
  description?: string | null
  supportingInfo?: string | null
  consentRecord?: string | null
  consentConfirmed: boolean
  status: string
}

const emptyForm = {
  id: "",
  productId: "",
  beforeImage: "",
  afterImage: "",
  usageDuration: "",
  description: "",
  supportingInfo: "",
  consentRecord: "",
  consentConfirmed: false,
  status: "draft",
}

export default function AdminBeforeAfterPage() {
  const [rows, setRows] = useState<RecordRow[]>([])
  const [products, setProducts] = useState<ProductOption[]>([])
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState("")
  const [message, setMessage] = useState("")

  const load = async () => {
    const [records, catalog] = await Promise.all([
      authedFetch<RecordRow[]>("/api/admin/before-after"),
      authedFetch<{ items?: Array<{ id: string; name: string }>; products?: Array<{ id: string; name: string }> }>("/api/v1/products?page=1&limit=100").catch(() => ({ items: [] as Array<{ id: string; name: string }> })),
    ])
    setRows(records)
    const catalogRows = ("items" in catalog ? catalog.items : undefined) ?? ("products" in catalog ? catalog.products : undefined) ?? []
    setProducts(catalogRows.map((item) => ({ id: item.id, name: item.name })))
  }

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "Unable to load results"))
  }, [])

  const save = async () => {
    setError("")
    setMessage("")
    const response = await fetch("/api/admin/before-after", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${localStorage.getItem("storefront_access_token") || ""}`,
      },
      body: JSON.stringify({
        ...form,
        id: form.id || undefined,
      }),
    })
    const result = await response.json()
    if (!response.ok || result.success === false) {
      setError(result.message || "Save failed")
      return
    }
    setMessage("Saved")
    setForm(emptyForm)
    await load()
  }

  const remove = async (id: string) => {
    await fetch(`/api/admin/before-after?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${localStorage.getItem("storefront_access_token") || ""}` },
    })
    await load()
  }

  return (
    <section className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="font-melon text-2xl font-bold">Before and after results</h1>
        <p className="text-sm text-muted-foreground">Publish only real customer results with consent. Do not upload fabricated transformation images.</p>
      </div>
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
      {message && <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">{message}</p>}

      <div className="grid gap-3 rounded-xl border border-border bg-white p-4 md:grid-cols-2">
        <label className="text-sm">
          Product
          <select value={form.productId} onChange={(e) => setForm({ ...form, productId: e.target.value })} className="mt-1 w-full rounded-md border border-border px-3 py-2">
            <option value="">Select product</option>
            {products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
          </select>
        </label>
        <label className="text-sm">
          Usage duration
          <input value={form.usageDuration} onChange={(e) => setForm({ ...form, usageDuration: e.target.value })} className="mt-1 w-full rounded-md border border-border px-3 py-2" />
        </label>
        <label className="text-sm">
          Before image
          <input type="file" accept="image/*" className="mt-1 block w-full text-xs" onChange={async (e) => {
            const file = e.target.files?.[0]
            if (!file) return
            const url = await uploadAdminImage(file, "before-after")
            setForm((current) => ({ ...current, beforeImage: url }))
          }} />
          {form.beforeImage && <p className="mt-1 truncate text-xs">{form.beforeImage}</p>}
        </label>
        <label className="text-sm">
          After image
          <input type="file" accept="image/*" className="mt-1 block w-full text-xs" onChange={async (e) => {
            const file = e.target.files?.[0]
            if (!file) return
            const url = await uploadAdminImage(file, "before-after")
            setForm((current) => ({ ...current, afterImage: url }))
          }} />
          {form.afterImage && <p className="mt-1 truncate text-xs">{form.afterImage}</p>}
        </label>
        <label className="text-sm md:col-span-2">
          Approved description
          <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} className="mt-1 w-full rounded-md border border-border px-3 py-2" />
        </label>
        <label className="text-sm md:col-span-2">
          Supporting information
          <textarea value={form.supportingInfo} onChange={(e) => setForm({ ...form, supportingInfo: e.target.value })} rows={2} className="mt-1 w-full rounded-md border border-border px-3 py-2" />
        </label>
        <label className="text-sm md:col-span-2">
          Customer consent record
          <input value={form.consentRecord} onChange={(e) => setForm({ ...form, consentRecord: e.target.value })} placeholder="Consent reference, date or file note" className="mt-1 w-full rounded-md border border-border px-3 py-2" />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.consentConfirmed} onChange={(e) => setForm({ ...form, consentConfirmed: e.target.checked })} />
          Customer consent confirmed
        </label>
        <label className="text-sm">
          Publication status
          <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="mt-1 w-full rounded-md border border-border px-3 py-2">
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="archived">Archived</option>
          </select>
        </label>
        <button type="button" onClick={() => void save()} className="rounded-full bg-primary-strong px-4 py-2 text-xs font-semibold uppercase text-white">Save result</button>
      </div>

      <div className="space-y-3">
        {rows.map((row) => (
          <article key={row.id} className="rounded-xl border border-border bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-medium">{row.productName || row.productId}</p>
              <span className="text-xs uppercase">{row.status}</span>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{row.description || "No description"}</p>
            <div className="mt-3 flex gap-2">
              <button type="button" className="text-xs underline" onClick={() => setForm({
                id: row.id,
                productId: row.productId,
                beforeImage: row.beforeImage,
                afterImage: row.afterImage,
                usageDuration: row.usageDuration ?? "",
                description: row.description ?? "",
                supportingInfo: row.supportingInfo ?? "",
                consentRecord: row.consentRecord ?? "",
                consentConfirmed: row.consentConfirmed,
                status: row.status,
              })}>Edit</button>
              <button type="button" className="text-xs underline" onClick={() => void remove(row.id)}>Delete</button>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

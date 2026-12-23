"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { authedFetch, authedFormDataPost, authedPost } from "@/lib/dashboard-fetch"
import { getValidAccessToken } from "@/lib/auth-session"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

type ProductRow = { id: string; name: string; sku: string; status: string }

export function ProductAdminListTools() {
  const [rows, setRows] = useState<ProductRow[]>([])
  const [selected, setSelected] = useState<string[]>([])
  const [completion, setCompletion] = useState<Record<string, { completionScore: number; missingFields: string[] }>>({})
  const [status, setStatus] = useState("draft")
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")
  const [importReport, setImportReport] = useState<any>(null)

  const load = async () => {
    const data = await authedFetch<{ items: ProductRow[] }>("/api/v1/products?page=1&limit=100")
    setRows(data.items ?? [])
    const ids = (data.items ?? []).map((item) => item.id).join(",")
    if (!ids) return
    const scores = await authedFetch<Array<{ id: string; completionScore: number; missingFields: string[] }>>(
      `/api/admin/products/completion?ids=${encodeURIComponent(ids)}`,
    ).catch(() => [])
    setCompletion(Object.fromEntries(scores.map((item) => [item.id, item])))
  }

  useEffect(() => {
    void load().catch((err) => setError(err instanceof Error ? err.message : "Could not load admin tools"))
  }, [])

  const exportCsv = async () => {
    const token = await getValidAccessToken()
    const res = await fetch("/api/admin/products/export", { headers: token ? { Authorization: `Bearer ${token}` } : {} })
    if (!res.ok) throw new Error("Export failed")
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = "products-export.csv"
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <section className="mx-auto mb-4 max-w-7xl space-y-3 rounded-2xl border border-border bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-semibold">Catalog operations</p>
          <p className="text-xs text-muted-foreground">Duplicate products, bulk status changes, CSV export/import, and completion warnings.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => void exportCsv().catch((err) => setError(err.message))}>Export CSV</Button>
          <Link href="/admin/products/bulk-upload" className="rounded-md border px-3 py-2 text-sm">Excel import</Link>
        </div>
      </div>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      {message ? <p className="text-sm text-green-700">{message}</p> : null}
      <div className="flex flex-wrap items-end gap-2">
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="published">Published</SelectItem>
            <SelectItem value="archived">Unpublished</SelectItem>
          </SelectContent>
        </Select>
        <Button
          type="button"
          disabled={!selected.length}
          onClick={() =>
            void authedPost("/api/admin/products/bulk", { ids: selected, status })
              .then(() => {
                setMessage(`Updated ${selected.length} products.`)
                setSelected([])
                return load()
              })
              .catch((err) => setError(err instanceof Error ? err.message : "Bulk update failed"))
          }
        >
          Apply status to selected
        </Button>
        <label className="inline-flex cursor-pointer items-center rounded-md border px-3 py-2 text-sm">
          Import CSV
          <input
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (!file) return
              const form = new FormData()
              form.append("file", file)
              void authedFormDataPost("/api/admin/products/import", form)
                .then((report) => {
                  setImportReport(report)
                  setMessage("CSV import finished.")
                  return load()
                })
                .catch((err) => setError(err instanceof Error ? err.message : "Import failed"))
              e.target.value = ""
            }}
          />
        </label>
      </div>
      <div className="max-h-64 overflow-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-blush/40 text-left text-xs uppercase text-muted-foreground">
              <th className="p-2">Select</th>
              <th>Product</th>
              <th>SKU</th>
              <th>Completion</th>
              <th>Missing</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-t">
                <td className="p-2">
                  <input
                    type="checkbox"
                    checked={selected.includes(row.id)}
                    onChange={() => setSelected((current) => current.includes(row.id) ? current.filter((id) => id !== row.id) : [...current, row.id])}
                  />
                </td>
                <td>{row.name}</td>
                <td><code className="text-xs">{row.sku}</code></td>
                <td>{completion[row.id]?.completionScore ?? "—"}%</td>
                <td className="text-xs text-amber-800">{completion[row.id]?.missingFields?.slice(0, 3).join(", ") || "—"}</td>
                <td className="space-x-2">
                  <Link href={`/admin/products/${row.id}/preview`} className="text-xs underline">Preview</Link>
                  <button
                    type="button"
                    className="text-xs underline"
                    onClick={() =>
                      void authedPost<{ id: string }>(`/api/v1/products/${row.id}/duplicate`, {})
                        .then((created) => {
                          setMessage(`Duplicated as draft ${created.id}`)
                          return load()
                        })
                        .catch((err) => setError(err instanceof Error ? err.message : "Duplicate failed"))
                    }
                  >
                    Duplicate
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {importReport ? (
        <div className="rounded-lg border p-3 text-sm">
          <p>Imported {importReport.summary?.validRows ?? 0} of {importReport.summary?.totalRows ?? 0} rows.</p>
          {(importReport.errors ?? []).slice(0, 8).map((item: any) => (
            <p key={`${item.row}-${item.sku}`} className="text-xs text-red-700">Row {item.row}: {item.message}</p>
          ))}
        </div>
      ) : null}
    </section>
  )
}

"use client"

import { FormEvent, useEffect, useState } from "react"
import { authedFetch } from "@/lib/dashboard-fetch"
import { useMasterValues } from "@/hooks/useMasterData"
import { withRecaptcha } from "@/lib/recaptcha"

type ReturnItem = {
  id: string
  order_id: string
  order_item_id: string
  type: "return" | "replace"
  reason: string
  status: string
  created_at: string
}

export default function MyReturnsPage() {
  const requestTypeMasterQuery = useMasterValues("RETURN_REQUEST_TYPE")
  const reasonMasterQuery = useMasterValues("RETURN_REASON")
  const requestTypeOptions =
    requestTypeMasterQuery.data?.length
      ? requestTypeMasterQuery.data.map((item) => ({ label: item.label, value: item.value }))
      : [
          { label: "Return", value: "return" },
          { label: "Replace", value: "replace" },
        ]
  const reasonOptions =
    reasonMasterQuery.data?.length
      ? reasonMasterQuery.data.map((item) => ({ label: item.label, value: item.value }))
      : [
          { label: "Damaged", value: "Damaged" },
          { label: "Wrong Product", value: "Wrong Product" },
          { label: "Not Satisfied", value: "Not Satisfied" },
          { label: "Other", value: "Other" },
        ]
  const [items, setItems] = useState<ReturnItem[]>([])
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    orderId: "",
    orderItemId: "",
    type: "return" as "return" | "replace",
    reason: "Damaged",
    notes: "",
  })

  const load = async () => {
    try {
      setError("")
      const rows = await authedFetch<ReturnItem[]>("/api/returns/my")
      setItems(rows)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load")
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setError("")
    try {
      await authedFetch("/api/returns/request-v2", {
        method: "POST",
        body: JSON.stringify(await withRecaptcha("RETURN", form)),
      })
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to submit return/replace request")
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="bg-blush">
    <div className="mx-auto max-w-5xl space-y-4 px-4 py-10">
      <div>
        <h1 className="font-melon text-2xl font-bold text-foreground">My Returns / Replacements</h1>
        <p className="text-sm text-muted-foreground">Raise requests and track lifecycle updates.</p>
      </div>
      {error && <p className="rounded bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}

      <form onSubmit={submit} className="grid gap-2 rounded border bg-white p-4 md:grid-cols-2">
        <input className="rounded border px-3 py-2 text-sm" placeholder="Order ID" value={form.orderId} onChange={(e) => setForm((prev) => ({ ...prev, orderId: e.target.value }))} />
        <input className="rounded border px-3 py-2 text-sm" placeholder="Order Item ID" value={form.orderItemId} onChange={(e) => setForm((prev) => ({ ...prev, orderItemId: e.target.value }))} />
        <select className="rounded border px-3 py-2 text-sm" value={form.type} onChange={(e) => setForm((prev) => ({ ...prev, type: e.target.value as "return" | "replace" }))}>
          {requestTypeOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <select className="rounded border px-3 py-2 text-sm" value={form.reason} onChange={(e) => setForm((prev) => ({ ...prev, reason: e.target.value }))}>
          {reasonOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <textarea className="rounded border px-3 py-2 text-sm md:col-span-2" rows={3} placeholder="Optional notes" value={form.notes} onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))} />
        <button disabled={saving} className="bg-primary px-4 py-2 text-xs font-semibold uppercase text-white hover:bg-secondary disabled:opacity-40">Submit Request</button>
      </form>

      <div className="rounded border bg-white">
        <table className="w-full text-sm">
          <thead className="bg-blush">
            <tr>
              <th className="px-3 py-2 text-left">Order</th>
              <th className="px-3 py-2 text-left">Type</th>
              <th className="px-3 py-2 text-left">Reason</th>
              <th className="px-3 py-2 text-left">Status</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id} className="border-t">
                <td className="px-3 py-2 font-mono text-xs">{item.order_id.slice(0, 8)}...</td>
                <td className="px-3 py-2">{item.type}</td>
                <td className="px-3 py-2">{item.reason}</td>
                <td className="px-3 py-2">{item.status}</td>
              </tr>
            ))}
            {!items.length && <tr><td className="px-3 py-6 text-center text-muted-foreground" colSpan={4}>No requests yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
    </section>
  )
}

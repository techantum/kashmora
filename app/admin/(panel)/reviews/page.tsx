"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { authedFetch } from "@/lib/dashboard-fetch"
import { MODERATION_REASONS } from "@/lib/reviews"
import { AdminSecondaryLayout } from "@/components/dashboard/AdminSecondaryLayout"

type ReviewRow = {
  id: string
  productId: string
  userId?: string | null
  rating: number
  status: string
  title: string | null
  body: string | null
  createdAt: string
  verifiedPurchase?: boolean
  helpfulCount?: number
  purchasedLabel?: string | null
  skinType?: string | null
  hairType?: string | null
  moderationReason?: string | null
  adminReply?: string | null
  product?: { name: string; slug: string }
  user?: { email: string | null; name: string | null } | null
  media?: Array<{ id?: string; url: string; mediaType: string; status?: string }>
  reports?: Array<{ id: string; reason: string; details?: string | null; status: string }>
  history?: Array<{ id: string; action: string; reason?: string | null; fromStatus?: string | null; toStatus?: string | null; createdAt: string }>
  openReportCount?: number
}

type Overview = {
  total: number
  pending: number
  published: number
  rejected: number
  reported: number
}

const QUEUES = [
  { id: "all", label: "Overview" },
  { id: "pending", label: "Pending" },
  { id: "published", label: "Approved" },
  { id: "rejected", label: "Rejected" },
  { id: "reported", label: "Reported" },
] as const

export default function AdminReviewsPage() {
  const [overview, setOverview] = useState<Overview | null>(null)
  const [rows, setRows] = useState<ReviewRow[]>([])
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(true)
  const [queue, setQueue] = useState<(typeof QUEUES)[number]["id"]>("all")
  const [searchTerm, setSearchTerm] = useState("")
  const [productId, setProductId] = useState("")
  const [userId, setUserId] = useState("")
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [reason, setReason] = useState("genuine_feedback")
  const [reply, setReply] = useState("")
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    setLoading(true)
    setError("")
    const params = new URLSearchParams()
    if (queue === "reported") params.set("reported", "1")
    else if (queue !== "all") params.set("status", queue)
    if (searchTerm) params.set("q", searchTerm)
    if (productId) params.set("productId", productId)
    if (userId) params.set("userId", userId)
    authedFetch<{ overview: Overview; reviews: ReviewRow[] }>(`/api/admin/reviews?${params.toString()}`)
      .then((data) => {
        setOverview(data.overview)
        setRows(data.reviews)
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false))
  }, [queue, searchTerm, productId, userId])

  useEffect(() => {
    load()
  }, [load])

  const selected = useMemo(() => rows.find((row) => row.id === selectedId) ?? null, [rows, selectedId])

  const patch = async (body: Record<string, unknown>) => {
    setBusy(true)
    setError("")
    try {
      const response = await fetch("/api/admin/reviews", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("storefront_access_token") || ""}`,
        },
        body: JSON.stringify(body),
      })
      const result = await response.json()
      if (!response.ok || result.success === false) throw new Error(result.message || "Update failed")
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Update failed")
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="mx-auto max-w-7xl space-y-4">
      <div>
        <h1 className="font-melon text-2xl font-bold text-foreground">Reviews</h1>
        <p className="text-sm text-muted-foreground">Moderate reviews with published rules. Genuine negative ratings stay eligible for publication.</p>
      </div>

      {overview && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {[
            ["Total", overview.total],
            ["Pending", overview.pending],
            ["Approved", overview.published],
            ["Rejected", overview.rejected],
            ["Reported", overview.reported],
          ].map(([label, value]) => (
            <div key={String(label)} className="rounded-xl border border-border bg-white p-4">
              <p className="text-xs uppercase text-muted-foreground">{label}</p>
              <p className="mt-1 text-2xl font-semibold">{value}</p>
            </div>
          ))}
        </div>
      )}

      <AdminSecondaryLayout
        menuLabel="Review queues"
        activeId={queue}
        onChange={(id) => setQueue(id as typeof queue)}
        items={QUEUES}
      >
      <div className="grid gap-3 md:grid-cols-3">
        <input value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="Search product or customer" className="rounded-full border border-border px-4 py-2 text-sm" />
        <input value={productId} onChange={(e) => setProductId(e.target.value)} placeholder="Filter by product ID" className="rounded-full border border-border px-4 py-2 text-sm" />
        <input value={userId} onChange={(e) => setUserId(e.target.value)} placeholder="Filter by customer ID" className="rounded-full border border-border px-4 py-2 text-sm" />
      </div>

      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
      {loading && <p className="text-sm text-muted-foreground">Loading…</p>}

      <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="space-y-3">
          {rows.map((row) => (
            <button
              key={row.id}
              type="button"
              onClick={() => {
                setSelectedId(row.id)
                setReply(row.adminReply ?? "")
              }}
              className={`w-full rounded-xl border p-4 text-left ${selectedId === row.id ? "border-primary-strong" : "border-border bg-white"}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium">{row.product?.name ?? row.productId}</p>
                <span className="text-xs uppercase">{row.status}{row.openReportCount ? ` · ${row.openReportCount} reports` : ""}</span>
              </div>
              <p className="mt-1 text-sm">{row.rating}★ · {row.user?.name || row.user?.email || "Customer"}</p>
              <p className="mt-1 text-xs text-muted-foreground">{row.title || row.body || "No written review"}</p>
            </button>
          ))}
          {!loading && rows.length === 0 && <p className="text-sm text-muted-foreground">No reviews in this queue.</p>}
        </div>

        {selected && (
          <aside className="space-y-4 rounded-xl border border-border bg-white p-4">
            <div>
              <p className="font-semibold">{selected.product?.name}</p>
              <p className="text-xs text-muted-foreground">{selected.user?.email || selected.userId}</p>
              <p className="mt-2 text-sm">{selected.rating}★ {selected.verifiedPurchase ? "· Verified purchase" : ""}</p>
              {selected.purchasedLabel && <p className="text-xs">Purchased: {selected.purchasedLabel}</p>}
              {(selected.skinType || selected.hairType) && <p className="text-xs">{[selected.skinType, selected.hairType].filter(Boolean).join(" · ")}</p>}
              {selected.title && <p className="mt-2 font-medium">{selected.title}</p>}
              {selected.body && <p className="mt-1 text-sm text-muted-foreground">{selected.body}</p>}
            </div>

            {(selected.media ?? []).length > 0 && (
              <div>
                <p className="text-xs font-semibold uppercase">Media</p>
                <div className="mt-2 space-y-2">
                  {selected.media?.map((media) => (
                    <div key={media.id || media.url} className="flex items-center justify-between gap-2 text-xs">
                      <a href={media.url} target="_blank" rel="noreferrer" className="truncate underline">{media.mediaType}: {media.url}</a>
                      {media.id && (
                        <button type="button" disabled={busy} onClick={() => void patch({ reviewId: selected.id, action: "media", mediaId: media.id, mediaStatus: media.status === "published" ? "rejected" : "published" })}>
                          {media.status === "published" ? "Hide" : "Publish"}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <label className="block text-xs">
              Moderation reason
              <select value={reason} onChange={(e) => setReason(e.target.value)} className="mt-1 w-full rounded-md border border-border px-3 py-2 text-sm">
                {MODERATION_REASONS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={busy} onClick={() => void patch({ reviewId: selected.id, action: "moderate", status: "published", reason })} className="rounded-full bg-primary-strong px-3 py-1.5 text-xs font-semibold uppercase text-white">Approve</button>
              <button type="button" disabled={busy} onClick={() => void patch({ reviewId: selected.id, action: "moderate", status: "rejected", reason })} className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold uppercase">Reject</button>
              <button type="button" disabled={busy} onClick={() => void patch({ reviewId: selected.id, action: "moderate", status: "pending", reason })} className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold uppercase">Mark pending</button>
            </div>

            <label className="block text-xs">
              Admin reply
              <textarea value={reply} onChange={(e) => setReply(e.target.value)} rows={3} className="mt-1 w-full rounded-md border border-border px-3 py-2 text-sm" />
            </label>
            <button type="button" disabled={busy} onClick={() => void patch({ reviewId: selected.id, action: "reply", reply })} className="rounded-full bg-secondary px-3 py-1.5 text-xs font-semibold uppercase text-white">Save reply</button>

            {(selected.reports ?? []).length > 0 && (
              <div>
                <p className="text-xs font-semibold uppercase">Reports</p>
                <ul className="mt-2 space-y-1 text-xs">
                  {selected.reports?.map((report) => <li key={report.id}>{report.reason} · {report.status}</li>)}
                </ul>
                <button type="button" disabled={busy} onClick={() => void patch({ reviewId: selected.id, action: "resolve_reports" })} className="mt-2 text-xs underline">Resolve reports</button>
              </div>
            )}

            <div>
              <p className="text-xs font-semibold uppercase">Moderation history</p>
              <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                {(selected.history ?? []).map((event) => (
                  <li key={event.id}>{new Date(event.createdAt).toLocaleString()} · {event.action}{event.reason ? ` · ${event.reason}` : ""}</li>
                ))}
              </ul>
            </div>
          </aside>
        )}
      </div>
      </AdminSecondaryLayout>
    </section>
  )
}

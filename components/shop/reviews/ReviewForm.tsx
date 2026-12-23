"use client"

import { useEffect, useState } from "react"
import { Star } from "lucide-react"
import { withRecaptcha } from "@/lib/recaptcha"

type Option = { label: string; value: string }

type ReviewFormProps = {
  productId: string
  productName: string
  orderId?: string | null
  variantId?: string | null
  variantLabel?: string | null
  existing?: {
    id: string
    rating: number
    title?: string | null
    body?: string | null
    skinType?: string | null
    hairType?: string | null
    concern?: string | null
    usageDuration?: string | null
    media?: Array<{ url: string; mediaType: "image" | "video" }>
  } | null
  onSubmitted?: (message: string) => void
}

const token = () => (typeof window === "undefined" ? "" : window.localStorage.getItem("storefront_access_token") || "")

async function loadMaster(group: string): Promise<Option[]> {
  try {
    const response = await fetch(`/api/master/values?group=${encodeURIComponent(group)}&activeOnly=true`)
    const payload = await response.json()
    const rows = Array.isArray(payload?.data) ? payload.data : []
    return rows.map((row: { label?: string; value?: string }) => ({
      label: String(row.label ?? row.value ?? ""),
      value: String(row.value ?? row.label ?? ""),
    })).filter((row: Option) => row.value)
  } catch {
    return []
  }
}

async function uploadFiles(files: File[], folder: string) {
  if (!files.length) return [] as string[]
  const fd = new FormData()
  for (const file of files) fd.append("files", file)
  fd.append("folder", folder)
  const response = await fetch("/api/v1/uploads", {
    method: "POST",
    headers: { Authorization: `Bearer ${token()}` },
    body: fd,
  })
  const payload = await response.json()
  if (!response.ok || payload.success === false) throw new Error(payload.message || "Upload failed")
  return ((payload.data?.files ?? []) as Array<{ url?: string; variants?: { original?: string } }>)
    .map((file) => file.variants?.original || file.url || "")
    .filter(Boolean)
}

export function ReviewForm({
  productId,
  productName,
  orderId,
  variantId,
  variantLabel,
  existing,
  onSubmitted,
}: ReviewFormProps) {
  const [rating, setRating] = useState(existing?.rating ?? 5)
  const [title, setTitle] = useState(existing?.title ?? "")
  const [body, setBody] = useState(existing?.body ?? "")
  const [skinType, setSkinType] = useState(existing?.skinType ?? "")
  const [hairType, setHairType] = useState(existing?.hairType ?? "")
  const [concern, setConcern] = useState(existing?.concern ?? "")
  const [usageDuration, setUsageDuration] = useState(existing?.usageDuration ?? "")
  const [images, setImages] = useState<File[]>([])
  const [videos, setVideos] = useState<File[]>([])
  const [skinOptions, setSkinOptions] = useState<Option[]>([])
  const [hairOptions, setHairOptions] = useState<Option[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [confirmation, setConfirmation] = useState("")

  useEffect(() => {
    void Promise.all([loadMaster("SKIN_TYPE"), loadMaster("HAIR_TYPE")]).then(([skin, hair]) => {
      setSkinOptions(skin)
      setHairOptions(hair)
    })
  }, [])

  const submit = async () => {
    setBusy(true)
    setError("")
    setConfirmation("")
    try {
      if (!token()) throw new Error("Please log in to submit a review.")
      if (!rating) throw new Error("Please choose a star rating.")
      if (!title.trim() && !body.trim()) throw new Error("Please add a review title or detailed review.")
      const uploadedImages = images.length ? await uploadFiles(images, "reviews/images") : existing?.media?.filter((item) => item.mediaType !== "video").map((item) => item.url) ?? []
      const uploadedVideos = videos.length ? await uploadFiles(videos, "reviews/videos") : existing?.media?.filter((item) => item.mediaType === "video").map((item) => item.url) ?? []
      const payload = {
        productId,
        orderId: orderId || undefined,
        variantId: variantId || undefined,
        rating,
        title: title.trim(),
        body: body.trim(),
        skinType: skinType || null,
        hairType: hairType || null,
        concern: concern.trim() || null,
        usageDuration: usageDuration.trim() || null,
        images: uploadedImages,
        videos: uploadedVideos,
      }
      const response = await fetch(existing ? `/api/v1/reviews/${existing.id}` : "/api/v1/reviews", {
        method: existing ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token()}`,
        },
        body: JSON.stringify(await withRecaptcha("REVIEW", payload)),
      })
      const result = await response.json()
      if (!response.ok || result.success === false) throw new Error(result.message || "Unable to submit review.")
      const message = result.message || result.data?.confirmation || "Your review was submitted."
      setConfirmation(message)
      onSubmitted?.(message)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to submit review.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-3 rounded-lg border border-neutral-200 bg-white p-4 text-sm">
      <p className="font-semibold">{existing ? "Edit your review" : `Review ${productName}`}</p>
      {variantLabel && <p className="text-xs text-neutral-600">Purchased option: {variantLabel}</p>}
      <div className="flex items-center gap-1" role="radiogroup" aria-label="Star rating">
        {[1, 2, 3, 4, 5].map((value) => (
          <button
            key={value}
            type="button"
            aria-label={`${value} star${value === 1 ? "" : "s"}`}
            onClick={() => setRating(value)}
            className={value <= rating ? "text-primary" : "text-neutral-300"}
          >
            <Star size={20} fill={value <= rating ? "currentColor" : "none"} />
          </button>
        ))}
      </div>
      <input
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        placeholder="Review title"
        className="w-full rounded-md border border-neutral-300 px-3 py-2"
      />
      <textarea
        value={body}
        onChange={(event) => setBody(event.target.value)}
        placeholder="Detailed review"
        rows={4}
        className="w-full rounded-md border border-neutral-300 px-3 py-2"
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-xs">
          Skin type <span className="text-neutral-500">(optional)</span>
          <select value={skinType} onChange={(event) => setSkinType(event.target.value)} className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 text-sm">
            <option value="">Prefer not to say</option>
            {skinOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <label className="block text-xs">
          Hair type <span className="text-neutral-500">(optional)</span>
          <select value={hairType} onChange={(event) => setHairType(event.target.value)} className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 text-sm">
            <option value="">Prefer not to say</option>
            {hairOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <label className="block text-xs">
          Relevant concern <span className="text-neutral-500">(optional)</span>
          <input value={concern} onChange={(event) => setConcern(event.target.value)} className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 text-sm" />
        </label>
        <label className="block text-xs">
          Usage duration <span className="text-neutral-500">(optional)</span>
          <input value={usageDuration} onChange={(event) => setUsageDuration(event.target.value)} placeholder="e.g. 4 weeks" className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 text-sm" />
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-xs">
          Product images <span className="text-neutral-500">(optional)</span>
          <input type="file" accept="image/*" multiple className="mt-1 block w-full text-xs" onChange={(event) => setImages(Array.from(event.target.files ?? []).slice(0, 6))} />
        </label>
        <label className="block text-xs">
          Product videos <span className="text-neutral-500">(optional)</span>
          <input type="file" accept="video/*" multiple className="mt-1 block w-full text-xs" onChange={(event) => setVideos(Array.from(event.target.files ?? []).slice(0, 2))} />
        </label>
      </div>
      {error && <p className="text-xs text-red-700">{error}</p>}
      {confirmation && <p className="text-xs text-green-800">{confirmation}</p>}
      <button
        type="button"
        disabled={busy}
        onClick={() => void submit()}
        className="rounded-md bg-primary-strong px-4 py-2 text-xs font-semibold uppercase text-white disabled:opacity-50"
      >
        {busy ? "Submitting…" : existing ? "Update review" : "Submit review"}
      </button>
    </div>
  )
}

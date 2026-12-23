"use client"

import { useEffect, useMemo, useState } from "react"
import Image from "next/image"
import { Star } from "lucide-react"
import {
  REPORT_REASONS,
  uniqueFilterValues,
  type PublicReview,
  type ReviewSort,
  type ReviewSummary,
} from "@/lib/reviews"
import { ReviewForm } from "@/components/shop/reviews/ReviewForm"
import { withRecaptcha } from "@/lib/recaptcha"
import { normalizeMediaUrl } from "@/lib/storefront-products"

type Eligibility = {
  eligible: boolean
  reason?: string | null
  canEdit?: boolean
  existingReview?: PublicReview | null
  variantId?: string | null
}

const emptySummary: ReviewSummary = {
  averageRating: null,
  totalRatings: 0,
  totalReviews: 0,
  distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  imageCount: 0,
  videoCount: 0,
}

const authHeaders = () => {
  const token = typeof window === "undefined" ? "" : window.localStorage.getItem("storefront_access_token")
  return token ? { Authorization: `Bearer ${token}` } : undefined
}

export function ProductReviews({
  productId,
  productName,
  variants,
}: {
  productId: string
  productName: string
  variants: Array<{ id: string; name: string }>
}) {
  const [summary, setSummary] = useState<ReviewSummary>(emptySummary)
  const [reviews, setReviews] = useState<PublicReview[]>([])
  const [allReviews, setAllReviews] = useState<PublicReview[]>([])
  const [eligibility, setEligibility] = useState<Eligibility | null>(null)
  const [rating, setRating] = useState("")
  const [skinType, setSkinType] = useState("")
  const [hairType, setHairType] = useState("")
  const [shade, setShade] = useState("")
  const [variantId, setVariantId] = useState("")
  const [withImages, setWithImages] = useState(false)
  const [verifiedOnly, setVerifiedOnly] = useState(false)
  const [sort, setSort] = useState<ReviewSort>("recent")
  const [reportId, setReportId] = useState<string | null>(null)
  const [reportReason, setReportReason] = useState("spam")
  const [message, setMessage] = useState("")

  const load = async () => {
    const params = new URLSearchParams({ public: "1", productId, sort })
    if (rating) params.set("rating", rating)
    if (skinType) params.set("skinType", skinType)
    if (hairType) params.set("hairType", hairType)
    if (shade) params.set("shade", shade)
    if (variantId) params.set("variantId", variantId)
    if (withImages) params.set("withImages", "1")
    if (verifiedOnly) params.set("verified", "1")
    const response = await fetch(`/api/v1/reviews?${params.toString()}`, { headers: authHeaders() })
    const payload = await response.json()
    if (payload.success && payload.data) {
      setSummary(payload.data.summary ?? emptySummary)
      setReviews(payload.data.reviews ?? [])
      setAllReviews(payload.data.allReviews ?? payload.data.reviews ?? [])
    }
  }

  useEffect(() => {
    void load().catch(() => undefined)
  }, [productId, rating, skinType, hairType, shade, variantId, withImages, verifiedOnly, sort])

  useEffect(() => {
    const token = window.localStorage.getItem("storefront_access_token")
    if (!token) {
      setEligibility(null)
      return
    }
    fetch(`/api/v1/reviews/eligibility?productId=${encodeURIComponent(productId)}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((response) => response.json())
      .then((payload) => {
        if (payload.success) setEligibility(payload.data)
      })
      .catch(() => undefined)
  }, [productId, message])

  const skinOptions = useMemo(() => uniqueFilterValues(allReviews, "skinType"), [allReviews])
  const hairOptions = useMemo(() => uniqueFilterValues(allReviews, "hairType"), [allReviews])
  const shadeOptions = useMemo(() => uniqueFilterValues(allReviews, "purchasedLabel"), [allReviews])
  const customerMedia = allReviews.flatMap((review) => (review.media ?? []).map((media) => ({ ...media, reviewId: review.id })))

  const vote = async (reviewId: string) => {
    const token = window.localStorage.getItem("storefront_access_token")
    if (!token) {
      setMessage("Please log in to vote.")
      return
    }
    const response = await fetch(`/api/v1/reviews/${reviewId}/helpful`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    })
    const payload = await response.json()
    if (!response.ok || payload.success === false) {
      setMessage(payload.message || "Unable to save vote.")
      return
    }
    await load()
  }

  const report = async () => {
    if (!reportId) return
    const token = window.localStorage.getItem("storefront_access_token")
    if (!token) {
      setMessage("Please log in to report a review.")
      return
    }
    const response = await fetch(`/api/v1/reviews/${reportId}/report`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(await withRecaptcha("REVIEW_REPORT", { reason: reportReason })),
    })
    const payload = await response.json()
    setMessage(payload.message || (response.ok ? "Review reported." : "Unable to report review."))
    setReportId(null)
  }

  return (
    <section id="reviews" className="mt-14 scroll-mt-28 border-t border-neutral-200 pt-10">
      <h2 className="font-heading text-xl font-bold uppercase">Customer reviews</h2>
      <div className="mt-5 grid gap-6 lg:grid-cols-[240px_1fr]">
        <div>
          <p className="text-3xl font-semibold">{summary.averageRating ? summary.averageRating.toFixed(1) : "—"}</p>
          <p className="mt-1 text-sm text-neutral-600">{summary.totalRatings} ratings · {summary.totalReviews} reviews</p>
          <div className="mt-4 space-y-1">
            {[5, 4, 3, 2, 1].map((star) => {
              const count = summary.distribution[star as 1 | 2 | 3 | 4 | 5] ?? 0
              const width = summary.totalRatings ? `${(count / summary.totalRatings) * 100}%` : "0%"
              return (
                <button key={star} type="button" onClick={() => setRating(String(star))} className="flex w-full items-center gap-2 text-xs">
                  <span className="w-8">{star}★</span>
                  <span className="h-2 flex-1 bg-neutral-100"><span className="block h-2 bg-primary" style={{ width }} /></span>
                  <span className="w-6 text-right">{count}</span>
                </button>
              )
            })}
          </div>
        </div>
        <div className="space-y-4">
          {customerMedia.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Customer photos and videos</p>
              <div className="mt-3 flex gap-2 overflow-x-auto">
                {customerMedia.map((media) => (
                  media.mediaType === "video" ? (
                    <video key={`${media.reviewId}-${media.url}`} src={normalizeMediaUrl(media.url) || media.url} controls className="h-24 w-24 shrink-0 bg-black object-cover" />
                  ) : (
                    <div key={`${media.reviewId}-${media.url}`} className="relative h-24 w-24 shrink-0 bg-neutral-100">
                      <Image src={normalizeMediaUrl(media.url) || media.url} alt="" fill sizes="96px" className="object-cover" />
                    </div>
                  )
                ))}
              </div>
            </div>
          )}

          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <select value={rating} onChange={(event) => setRating(event.target.value)} className="rounded-md border border-neutral-300 px-3 py-2 text-sm">
              <option value="">All ratings</option>
              {[5, 4, 3, 2, 1].map((star) => <option key={star} value={star}>{star} stars</option>)}
            </select>
            <select value={skinType} onChange={(event) => setSkinType(event.target.value)} className="rounded-md border border-neutral-300 px-3 py-2 text-sm">
              <option value="">All skin types</option>
              {skinOptions.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
            <select value={hairType} onChange={(event) => setHairType(event.target.value)} className="rounded-md border border-neutral-300 px-3 py-2 text-sm">
              <option value="">All hair types</option>
              {hairOptions.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
            <select value={shade} onChange={(event) => setShade(event.target.value)} className="rounded-md border border-neutral-300 px-3 py-2 text-sm">
              <option value="">All shades</option>
              {shadeOptions.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
            <select value={variantId} onChange={(event) => setVariantId(event.target.value)} className="rounded-md border border-neutral-300 px-3 py-2 text-sm">
              <option value="">All variants</option>
              {variants.map((variant) => <option key={variant.id} value={variant.id}>{variant.name}</option>)}
            </select>
            <select value={sort} onChange={(event) => setSort(event.target.value as ReviewSort)} className="rounded-md border border-neutral-300 px-3 py-2 text-sm">
              <option value="recent">Most recent</option>
              <option value="helpful">Most helpful</option>
              <option value="highest">Highest rating</option>
              <option value="lowest">Lowest rating</option>
            </select>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={withImages} onChange={(event) => setWithImages(event.target.checked)} /> With images</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={verifiedOnly} onChange={(event) => setVerifiedOnly(event.target.checked)} /> Verified purchases</label>
          </div>

          {eligibility?.eligible && (
            <ReviewForm productId={productId} productName={productName} variantId={eligibility.variantId} onSubmitted={setMessage} />
          )}
          {eligibility?.existingReview && eligibility.canEdit && (
            <ReviewForm
              productId={productId}
              productName={productName}
              existing={eligibility.existingReview}
              variantId={eligibility.existingReview.variantId}
              onSubmitted={setMessage}
            />
          )}
          {eligibility && !eligibility.eligible && !eligibility.existingReview && eligibility.reason && (
            <p className="text-sm text-neutral-600">{eligibility.reason}</p>
          )}
          {message && <p className="text-sm text-neutral-700">{message}</p>}

          <div className="divide-y divide-neutral-200">
            {reviews.length === 0 && <p className="py-6 text-sm text-neutral-600">No published reviews match these filters yet.</p>}
            {reviews.map((review) => (
              <article key={review.id} className="py-5 text-sm">
                <div className="flex flex-wrap items-center gap-3">
                  <span aria-label={`${review.rating} out of 5 stars`} className="flex gap-0.5 text-primary">
                    {[1, 2, 3, 4, 5].map((value) => <Star key={value} size={14} fill={value <= review.rating ? "currentColor" : "none"} />)}
                  </span>
                  <span className="font-semibold">{review.user?.name || review.guestName || "Customer"}</span>
                  {review.verifiedPurchase && <span className="rounded-full bg-blush px-2 py-0.5 text-[11px] font-semibold uppercase">Verified purchase</span>}
                  <span className="text-xs text-neutral-500">{new Date(review.createdAt).toLocaleDateString()}</span>
                </div>
                {review.purchasedLabel && <p className="mt-2 text-xs text-neutral-600">Purchased: {review.purchasedLabel}</p>}
                {(review.skinType || review.hairType) && (
                  <p className="mt-1 text-xs text-neutral-600">{[review.skinType && `Skin type: ${review.skinType}`, review.hairType && `Hair type: ${review.hairType}`].filter(Boolean).join(" · ")}</p>
                )}
                {review.title && <h3 className="mt-3 font-semibold">{review.title}</h3>}
                {review.body && <p className="mt-2 whitespace-pre-line break-words leading-6 text-neutral-600">{review.body}</p>}
                {(review.media ?? []).length > 0 && (
                  <div className="mt-3 flex gap-2 overflow-x-auto">
                    {review.media?.map((media) => (
                      media.mediaType === "video"
                        ? <video key={media.url} src={normalizeMediaUrl(media.url) || media.url} controls className="h-24 w-24 bg-black object-cover" />
                        : (
                          <div key={media.url} className="relative h-24 w-24 bg-neutral-100">
                            <Image src={normalizeMediaUrl(media.url) || media.url} alt="" fill sizes="96px" className="object-cover" />
                          </div>
                        )
                    ))}
                  </div>
                )}
                {review.adminReply && (
                  <div className="mt-3 bg-[#f7f7f7] p-3 text-sm">
                    <p className="text-xs font-semibold uppercase">Store response</p>
                    <p className="mt-1 text-neutral-700">{review.adminReply}</p>
                  </div>
                )}
                <div className="mt-3 flex flex-wrap gap-3 text-xs">
                  <button type="button" onClick={() => void vote(review.id)} className="underline underline-offset-4">
                    Helpful ({review.helpfulCount ?? 0})
                  </button>
                  <button type="button" onClick={() => setReportId(review.id)} className="underline underline-offset-4">Report</button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>

      {reportId && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4">
          <div className="w-full max-w-md bg-white p-5">
            <p className="font-semibold">Report this review</p>
            <select value={reportReason} onChange={(event) => setReportReason(event.target.value)} className="mt-3 w-full rounded-md border border-neutral-300 px-3 py-2 text-sm">
              {REPORT_REASONS.map((reason) => <option key={reason.value} value={reason.value}>{reason.label}</option>)}
            </select>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setReportId(null)} className="px-3 py-2 text-sm">Cancel</button>
              <button type="button" onClick={() => void report()} className="bg-primary-strong px-3 py-2 text-sm text-white">Submit report</button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

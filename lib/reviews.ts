export const REVIEW_EDIT_WINDOW_DAYS = 14
export const REVIEW_STATUSES = ["pending", "published", "rejected", "archived"] as const
export type ReviewStatus = (typeof REVIEW_STATUSES)[number]

export const REVIEW_SORTS = ["recent", "helpful", "highest", "lowest"] as const
export type ReviewSort = (typeof REVIEW_SORTS)[number]

export const MODERATION_REASONS = [
  { value: "genuine_feedback", label: "Genuine product feedback" },
  { value: "spam", label: "Spam or promotional content" },
  { value: "offensive", label: "Offensive or abusive language" },
  { value: "personal_data", label: "Personal data or private information" },
  { value: "off_topic", label: "Not about this product" },
  { value: "fake_or_incentivised", label: "Fake, copied or incentivised review" },
  { value: "inappropriate_media", label: "Inappropriate or unrelated media" },
  { value: "duplicate", label: "Duplicate review" },
  { value: "other_policy", label: "Other published policy reason" },
] as const

export const REPORT_REASONS = [
  { value: "spam", label: "Spam" },
  { value: "offensive", label: "Offensive content" },
  { value: "personal_data", label: "Personal information" },
  { value: "not_about_product", label: "Not about this product" },
  { value: "other", label: "Other" },
] as const

export type ReviewMedia = {
  id?: string
  url: string
  mediaType: "image" | "video"
  status?: string
}

export type PublicReview = {
  id: string
  productId: string
  variantId?: string | null
  rating: number
  title?: string | null
  body?: string | null
  status?: string
  createdAt: string
  editedAt?: string | null
  verifiedPurchase?: boolean
  skinType?: string | null
  hairType?: string | null
  concern?: string | null
  usageDuration?: string | null
  helpfulCount?: number
  purchasedLabel?: string | null
  guestName?: string | null
  adminReply?: string | null
  adminReplyAt?: string | null
  user?: { name?: string | null } | null
  media?: ReviewMedia[]
  votedHelpful?: boolean
}

export type ReviewSummary = {
  averageRating: number | null
  totalRatings: number
  totalReviews: number
  distribution: Record<1 | 2 | 3 | 4 | 5, number>
  imageCount: number
  videoCount: number
}

export type ReviewFilters = {
  rating?: number | null
  skinType?: string | null
  hairType?: string | null
  shade?: string | null
  variantId?: string | null
  withImages?: boolean
  verifiedOnly?: boolean
}

const text = (value: unknown) => String(value ?? "").trim()

export const isPublishedReviewStatus = (status: unknown) => text(status).toLowerCase() === "published"

export const canEditReview = (input: {
  createdAt: string | Date
  status?: string | null
  now?: Date
  windowDays?: number
}) => {
  const status = text(input.status).toLowerCase()
  if (status === "rejected" || status === "archived") return false
  const created = new Date(input.createdAt)
  if (Number.isNaN(created.getTime())) return false
  const now = input.now ?? new Date()
  const windowDays = input.windowDays ?? REVIEW_EDIT_WINDOW_DAYS
  const ageMs = now.getTime() - created.getTime()
  return ageMs <= windowDays * 24 * 60 * 60 * 1000
}

export const emptyDistribution = (): Record<1 | 2 | 3 | 4 | 5, number> => ({
  1: 0,
  2: 0,
  3: 0,
  4: 0,
  5: 0,
})

export const summarizeReviews = (reviews: Array<Pick<PublicReview, "rating" | "body" | "title" | "media">>): ReviewSummary => {
  const distribution = emptyDistribution()
  let ratingTotal = 0
  let imageCount = 0
  let videoCount = 0
  for (const review of reviews) {
    const rating = Math.min(5, Math.max(1, Math.round(Number(review.rating) || 0))) as 1 | 2 | 3 | 4 | 5
    distribution[rating] += 1
    ratingTotal += Number(review.rating) || 0
    for (const media of review.media ?? []) {
      if (media.mediaType === "video") videoCount += 1
      else imageCount += 1
    }
  }
  const totalRatings = reviews.length
  const totalReviews = reviews.filter((review) => text(review.body) || text(review.title)).length
  return {
    averageRating: totalRatings ? Number((ratingTotal / totalRatings).toFixed(2)) : null,
    totalRatings,
    totalReviews,
    distribution,
    imageCount,
    videoCount,
  }
}

export const reviewHasImages = (review: Pick<PublicReview, "media">) =>
  (review.media ?? []).some((item) => item.mediaType !== "video")

export const filterReviews = (reviews: PublicReview[], filters: ReviewFilters) =>
  reviews.filter((review) => {
    if (filters.rating && Number(review.rating) !== Number(filters.rating)) return false
    if (filters.skinType && text(review.skinType).toLowerCase() !== text(filters.skinType).toLowerCase()) return false
    if (filters.hairType && text(review.hairType).toLowerCase() !== text(filters.hairType).toLowerCase()) return false
    if (filters.variantId && text(review.variantId) !== text(filters.variantId)) return false
    if (filters.shade) {
      const shade = text(filters.shade).toLowerCase()
      const label = text(review.purchasedLabel).toLowerCase()
      if (!label.includes(shade) && text(review.variantId).toLowerCase() !== shade) return false
    }
    if (filters.withImages && !reviewHasImages(review)) return false
    if (filters.verifiedOnly && !review.verifiedPurchase) return false
    return true
  })

export const sortReviews = (reviews: PublicReview[], sort: ReviewSort = "recent") => {
  const copy = [...reviews]
  copy.sort((a, b) => {
    if (sort === "helpful") return Number(b.helpfulCount ?? 0) - Number(a.helpfulCount ?? 0) || dateValue(b.createdAt) - dateValue(a.createdAt)
    if (sort === "highest") return Number(b.rating) - Number(a.rating) || dateValue(b.createdAt) - dateValue(a.createdAt)
    if (sort === "lowest") return Number(a.rating) - Number(b.rating) || dateValue(b.createdAt) - dateValue(a.createdAt)
    return dateValue(b.createdAt) - dateValue(a.createdAt)
  })
  return copy
}

const dateValue = (value: string) => {
  const time = new Date(value).getTime()
  return Number.isNaN(time) ? 0 : time
}

export const moderationRejectsOnlyForRating = (reason: string | null | undefined, rating: number) => {
  const value = text(reason).toLowerCase()
  if (!value) return false
  if (["low_rating", "negative", "1_star", "2_star", "bad_review"].includes(value)) return true
  return rating <= 2 && value.includes("negative")
}

export const uniqueFilterValues = (reviews: PublicReview[], key: "skinType" | "hairType" | "purchasedLabel") =>
  [...new Set(reviews.map((review) => text(review[key])).filter(Boolean))].sort((a, b) => a.localeCompare(b))

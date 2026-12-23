import test from "node:test"
import assert from "node:assert/strict"
import {
  canEditReview,
  filterReviews,
  moderationRejectsOnlyForRating,
  sortReviews,
  summarizeReviews,
  type PublicReview,
} from "../lib/reviews"
import { isProductReturnable, mergeReturnPolicy, productReturnLabel } from "../lib/return-policy"

const reviews: PublicReview[] = [
  {
    id: "1",
    productId: "p1",
    rating: 5,
    title: "Great",
    body: "Loved it",
    createdAt: "2026-12-20T00:00:00.000Z",
    verifiedPurchase: true,
    skinType: "dry",
    hairType: null,
    helpfulCount: 4,
    purchasedLabel: "Ruby",
    variantId: "ruby",
    media: [{ url: "/a.jpg", mediaType: "image" }],
  },
  {
    id: "2",
    productId: "p1",
    rating: 2,
    title: "Not for me",
    body: "Too drying",
    createdAt: "2026-12-22T00:00:00.000Z",
    verifiedPurchase: true,
    skinType: "oily",
    helpfulCount: 1,
    purchasedLabel: "Nude",
    variantId: "nude",
    media: [],
  },
  {
    id: "3",
    productId: "p1",
    rating: 4,
    title: "Good",
    body: "Works",
    createdAt: "2026-12-21T00:00:00.000Z",
    verifiedPurchase: false,
    helpfulCount: 8,
    media: [{ url: "/b.mp4", mediaType: "video" }],
  },
]

test("review summary counts ratings, written reviews and media", () => {
  const summary = summarizeReviews(reviews)
  assert.equal(summary.totalRatings, 3)
  assert.equal(summary.totalReviews, 3)
  assert.equal(summary.averageRating, 3.67)
  assert.equal(summary.distribution[5], 1)
  assert.equal(summary.distribution[2], 1)
  assert.equal(summary.imageCount, 1)
  assert.equal(summary.videoCount, 1)
})

test("review filters and sorts use customer-provided fields", () => {
  assert.deepEqual(filterReviews(reviews, { rating: 2 }).map((item) => item.id), ["2"])
  assert.deepEqual(filterReviews(reviews, { skinType: "dry" }).map((item) => item.id), ["1"])
  assert.deepEqual(filterReviews(reviews, { withImages: true }).map((item) => item.id), ["1"])
  assert.deepEqual(filterReviews(reviews, { verifiedOnly: true }).map((item) => item.id), ["1", "2"])
  assert.deepEqual(filterReviews(reviews, { shade: "ruby" }).map((item) => item.id), ["1"])
  assert.deepEqual(sortReviews(reviews, "helpful").map((item) => item.id), ["3", "1", "2"])
  assert.deepEqual(sortReviews(reviews, "lowest").map((item) => item.id), ["2", "3", "1"])
  assert.deepEqual(sortReviews(reviews, "recent").map((item) => item.id), ["2", "3", "1"])
})

test("customers can edit pending or published reviews only inside the edit window", () => {
  assert.equal(canEditReview({ createdAt: "2026-12-20T00:00:00.000Z", status: "published", now: new Date("2026-12-23T00:00:00.000Z") }), true)
  assert.equal(canEditReview({ createdAt: "2026-11-01T00:00:00.000Z", status: "published", now: new Date("2026-12-23T00:00:00.000Z") }), false)
  assert.equal(canEditReview({ createdAt: "2026-12-22T00:00:00.000Z", status: "rejected", now: new Date("2026-12-23T00:00:00.000Z") }), false)
})

test("moderation cannot reject a genuine review only because the rating is low", () => {
  assert.equal(moderationRejectsOnlyForRating("low_rating", 1), true)
  assert.equal(moderationRejectsOnlyForRating("genuine_feedback", 1), false)
  assert.equal(moderationRejectsOnlyForRating("spam", 1), false)
})

test("product return labels stay consistent with allowReturn", () => {
  assert.equal(isProductReturnable(false), false)
  assert.equal(productReturnLabel(false), "This product is not eligible for return.")
  assert.equal(productReturnLabel(true), "Returns are accepted as per the store return policy.")
  assert.equal(mergeReturnPolicy({ requestPeriodDays: 10 }).requestPeriodDays, 10)
})

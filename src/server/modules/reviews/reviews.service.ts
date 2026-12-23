import { randomUUID } from "crypto"
import { pgQuery, pgTx } from "@/src/server/db/pg"
import {
  canEditReview,
  filterReviews,
  isPublishedReviewStatus,
  moderationRejectsOnlyForRating,
  sortReviews,
  summarizeReviews,
  type PublicReview,
  type ReviewFilters,
  type ReviewMedia,
  type ReviewSort,
} from "@/lib/reviews"
import { invalidateProductCache } from "@/src/server/modules/products/products.cache"

const text = (value: unknown) => String(value ?? "").trim()

type ReviewRow = Record<string, unknown>

const mediaFrom = (value: unknown): ReviewMedia[] => {
  const list = Array.isArray(value) ? value : []
  const media: ReviewMedia[] = []
  for (const item of list) {
    const row = item as Record<string, unknown>
    const url = text(row.url)
    if (!url) continue
    media.push({
      id: text(row.id) || undefined,
      url,
      mediaType: text(row.mediaType) === "video" ? "video" : "image",
      status: text(row.status) || undefined,
    })
  }
  return media
}

const mapPublicReview = (row: ReviewRow, extras?: { votedHelpful?: boolean }): PublicReview => ({
  id: text(row.id),
  productId: text(row.productId),
  variantId: text(row.variantId) || null,
  rating: Number(row.rating) || 0,
  title: text(row.title) || null,
  body: text(row.body) || null,
  status: text(row.status) || "pending",
  createdAt: String(row.createdAt ?? ""),
  editedAt: row.editedAt ? String(row.editedAt) : null,
  verifiedPurchase: Boolean(row.verifiedPurchase),
  skinType: text(row.skinType) || null,
  hairType: text(row.hairType) || null,
  concern: text(row.concern) || null,
  usageDuration: text(row.usageDuration) || null,
  helpfulCount: Number(row.helpfulCount ?? 0),
  purchasedLabel: text(row.purchasedLabel) || text(row.variantName) || null,
  guestName: text(row.guestName) || null,
  adminReply: text(row.adminReply) || null,
  adminReplyAt: row.adminReplyAt ? String(row.adminReplyAt) : null,
  user: row.userName || row.user
    ? { name: text((row.user as { name?: string } | undefined)?.name) || text(row.userName) || null }
    : null,
  media: mediaFrom(row.media),
  votedHelpful: extras?.votedHelpful,
})

const reviewSelect = `
  SELECT
    r.*,
    v.name AS "variantName",
    COALESCE(NULLIF(v.name, ''), NULLIF(v.weight, ''), NULLIF(r."variantId", '')) AS "purchasedLabel",
    u.name AS "userName",
    CASE WHEN u.id IS NULL THEN NULL ELSE jsonb_build_object('email', u.email, 'name', u.name) END as "user",
    jsonb_build_object('name', p.name, 'slug', p.slug) as product,
    COALESCE((
      SELECT jsonb_agg(jsonb_build_object('id', m.id, 'url', m.url, 'mediaType', m."mediaType", 'status', m.status) ORDER BY m."sortOrder", m."createdAt")
      FROM review_media m
      WHERE m."reviewId" = r.id
    ), '[]'::jsonb) as media
  FROM "ProductReview" r
  INNER JOIN "Product" p ON p.id = r."productId"
  LEFT JOIN "User" u ON u.id = r."userId"
  LEFT JOIN "ProductVariant" v ON v.id = r."variantId"
`

export const findDeliveredPurchase = async (input: {
  userId: string
  productId: string
  orderId?: string | null
  variantId?: string | null
}) => {
  const params: unknown[] = [input.userId, input.productId]
  const where = [
    `o."userId" = $1`,
    `oi."productId" = $2`,
    `(
      LOWER(o.status::text) = 'delivered'
      OR f."deliveredAt" IS NOT NULL
      OR EXISTS (
        SELECT 1 FROM "OrderStatusHistory" h
        WHERE h."orderId" = o.id AND LOWER(TRIM(h."toStatus")) = 'delivered'
      )
    )`,
  ]
  if (input.orderId) {
    params.push(input.orderId)
    where.push(`o.id = $${params.length}`)
  }
  if (input.variantId) {
    params.push(input.variantId)
    where.push(`(oi."variantId" = $${params.length} OR oi."variantId" IS NULL)`)
  }
  const rows = await pgQuery<Array<{ orderId: string; orderItemId: string; variantId: string | null }>>(
    `
      SELECT o.id AS "orderId", oi.id AS "orderItemId", oi."variantId"
      FROM "OrderItem" oi
      JOIN "Order" o ON o.id = oi."orderId"
      LEFT JOIN "OrderFulfillment" f ON f."orderId" = o.id
      WHERE ${where.join(" AND ")}
      ORDER BY COALESCE(f."deliveredAt", o."updatedAt", o."createdAt") DESC
      LIMIT 1
    `,
    params,
  )
  return rows[0] ?? null
}

export const getReviewEligibility = async (userId: string, productId: string) => {
  const purchase = await findDeliveredPurchase({ userId, productId })
  const existing = await pgQuery<Array<ReviewRow>>(
    `${reviewSelect} WHERE r."userId" = $1 AND r."productId" = $2 LIMIT 1`,
    [userId, productId],
  )
  const review = existing[0] ? mapPublicReview(existing[0]) : null
  return {
    eligible: Boolean(purchase) && !review,
    verifiedPurchase: Boolean(purchase),
    orderId: purchase?.orderId ?? null,
    orderItemId: purchase?.orderItemId ?? null,
    variantId: purchase?.variantId ?? null,
    existingReview: review,
    canEdit: review ? canEditReview({ createdAt: review.createdAt, status: review.status }) : false,
    reason: !purchase
      ? "Only customers with a delivered order for this product can submit a review."
      : review
        ? "You have already reviewed this product."
        : null,
  }
}

const replaceMedia = async (reviewId: string, media: Array<{ url: string; mediaType?: string }>, status: string) => {
  await pgQuery(`DELETE FROM review_media WHERE "reviewId" = $1`, [reviewId])
  let sort = 0
  for (const item of media) {
    const url = text(item.url)
    if (!url) continue
    await pgQuery(
      `
        INSERT INTO review_media (id, "reviewId", url, "mediaType", "sortOrder", status, "createdAt")
        VALUES ($1,$2,$3,$4,$5,$6, now())
      `,
      [randomUUID(), reviewId, url, text(item.mediaType) === "video" ? "video" : "image", sort, status],
    )
    sort += 1
  }
}

const recordModeration = async (input: {
  reviewId: string
  actorId?: string | null
  action: string
  reason?: string | null
  fromStatus?: string | null
  toStatus?: string | null
}) => {
  await pgQuery(
    `
      INSERT INTO review_moderation_event (id, "reviewId", "actorId", action, reason, "fromStatus", "toStatus", "createdAt")
      VALUES ($1,$2,$3,$4,$5,$6,$7, now())
    `,
    [randomUUID(), input.reviewId, input.actorId ?? null, input.action, input.reason ?? null, input.fromStatus ?? null, input.toStatus ?? null],
  )
}

export const createCustomerReview = async (input: {
  userId: string
  productId: string
  orderId?: string | null
  variantId?: string | null
  rating: number
  title?: string | null
  body?: string | null
  skinType?: string | null
  hairType?: string | null
  concern?: string | null
  usageDuration?: string | null
  images?: string[]
  videos?: string[]
}) => {
  const rating = Number(input.rating)
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new Error("Rating must be between 1 and 5")
  if (!text(input.body) && !text(input.title)) throw new Error("Review title or detailed review is required")

  const purchase = await findDeliveredPurchase({
    userId: input.userId,
    productId: input.productId,
    orderId: input.orderId,
    variantId: input.variantId,
  })
  if (!purchase) throw new Error("Only customers with a delivered order for this product can submit a review")

  const existing = await pgQuery<Array<{ id: string }>>(
    `SELECT id FROM "ProductReview" WHERE "userId" = $1 AND "productId" = $2 LIMIT 1`,
    [input.userId, input.productId],
  )
  if (existing[0]) throw new Error("You have already reviewed this product")

  const id = randomUUID()
  const media = [
    ...(input.images ?? []).map((url) => ({ url, mediaType: "image" })),
    ...(input.videos ?? []).map((url) => ({ url, mediaType: "video" })),
  ]

  await pgTx(async (client) => {
    await client.query(
      `
        INSERT INTO "ProductReview" (
          id, "productId", "orderId", "orderItemId", "variantId", "userId", rating, title, body, status,
          "verifiedPurchase", "skinType", "hairType", concern, "usageDuration", "helpfulCount", "createdAt", "updatedAt"
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'pending',$10,$11,$12,$13,$14,0, now(), now())
      `,
      [
        id,
        input.productId,
        purchase.orderId,
        purchase.orderItemId,
        text(input.variantId) || purchase.variantId,
        input.userId,
        rating,
        text(input.title) || null,
        text(input.body) || null,
        true,
        text(input.skinType) || null,
        text(input.hairType) || null,
        text(input.concern) || null,
        text(input.usageDuration) || null,
      ],
    )
  })

  await replaceMedia(id, media, "pending")
  await recordModeration({ reviewId: id, actorId: input.userId, action: "submitted", toStatus: "pending" })
  const rows = await pgQuery<Array<ReviewRow>>(`${reviewSelect} WHERE r.id = $1 LIMIT 1`, [id])
  return {
    review: mapPublicReview(rows[0]),
    confirmation: "Your review was submitted and is pending moderation. It will appear after approval.",
  }
}

export const updateCustomerReview = async (input: {
  reviewId: string
  userId: string
  rating?: number
  title?: string | null
  body?: string | null
  skinType?: string | null
  hairType?: string | null
  concern?: string | null
  usageDuration?: string | null
  variantId?: string | null
  images?: string[]
  videos?: string[]
}) => {
  const rows = await pgQuery<Array<ReviewRow>>(`SELECT * FROM "ProductReview" WHERE id = $1 LIMIT 1`, [input.reviewId])
  const current = rows[0]
  if (!current) throw new Error("Review not found")
  if (text(current.userId) !== input.userId) throw new Error("You can only edit your own review")
  if (!canEditReview({ createdAt: String(current.createdAt), status: text(current.status) })) {
    throw new Error("This review can no longer be edited")
  }
  const rating = input.rating == null ? Number(current.rating) : Number(input.rating)
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new Error("Rating must be between 1 and 5")

  await pgQuery(
    `
      UPDATE "ProductReview"
      SET
        rating = $2,
        title = $3,
        body = $4,
        "skinType" = $5,
        "hairType" = $6,
        concern = $7,
        "usageDuration" = $8,
        "variantId" = COALESCE($9, "variantId"),
        status = 'pending',
        "editedAt" = now(),
        "updatedAt" = now(),
        "moderationReason" = NULL
      WHERE id = $1
    `,
    [
      input.reviewId,
      rating,
      input.title === undefined ? current.title : text(input.title) || null,
      input.body === undefined ? current.body : text(input.body) || null,
      input.skinType === undefined ? current.skinType : text(input.skinType) || null,
      input.hairType === undefined ? current.hairType : text(input.hairType) || null,
      input.concern === undefined ? current.concern : text(input.concern) || null,
      input.usageDuration === undefined ? current.usageDuration : text(input.usageDuration) || null,
      text(input.variantId) || null,
    ],
  )

  if (input.images || input.videos) {
    await replaceMedia(
      input.reviewId,
      [
        ...(input.images ?? []).map((url) => ({ url, mediaType: "image" })),
        ...(input.videos ?? []).map((url) => ({ url, mediaType: "video" })),
      ],
      "pending",
    )
  } else {
    await pgQuery(`UPDATE review_media SET status = 'pending' WHERE "reviewId" = $1`, [input.reviewId])
  }

  await recordModeration({
    reviewId: input.reviewId,
    actorId: input.userId,
    action: "edited",
    fromStatus: text(current.status),
    toStatus: "pending",
  })
  await invalidateProductCache().catch(() => null)
  const next = await pgQuery<Array<ReviewRow>>(`${reviewSelect} WHERE r.id = $1 LIMIT 1`, [input.reviewId])
  return {
    review: mapPublicReview(next[0]),
    confirmation: "Your review was updated and is pending moderation.",
  }
}

export const listPublicReviews = async (input: {
  productId: string
  filters?: ReviewFilters
  sort?: ReviewSort
  viewerId?: string | null
}) => {
  const rows = await pgQuery<Array<ReviewRow>>(
    `${reviewSelect} WHERE r."productId" = $1 AND r.status = 'published' ORDER BY r."createdAt" DESC LIMIT 500`,
    [input.productId],
  )
  let voted = new Set<string>()
  if (input.viewerId && rows.length) {
    const votes = await pgQuery<Array<{ reviewId: string }>>(
      `SELECT "reviewId" FROM review_helpful_vote WHERE "userId" = $1 AND "reviewId" = ANY($2::text[])`,
      [input.viewerId, rows.map((row) => text(row.id))],
    )
    voted = new Set(votes.map((vote) => vote.reviewId))
  }
  const mapped = rows.map((row) => mapPublicReview(row, { votedHelpful: voted.has(text(row.id)) }))
  const summary = summarizeReviews(mapped)
  const filtered = sortReviews(filterReviews(mapped, input.filters ?? {}), input.sort ?? "recent")
  return { summary, reviews: filtered, allReviews: mapped }
}

export const listCustomerReviews = async (userId: string, orderId?: string) => {
  const params: unknown[] = [userId]
  const where = [`r."userId" = $1`]
  if (orderId) {
    params.push(orderId)
    where.push(`r."orderId" = $2`)
  }
  const rows = await pgQuery<Array<ReviewRow>>(
    `${reviewSelect} WHERE ${where.join(" AND ")} ORDER BY r."createdAt" DESC`,
    params,
  )
  return rows.map((row) => ({
    ...mapPublicReview(row),
    canEdit: canEditReview({ createdAt: String(row.createdAt), status: text(row.status) }),
    product: row.product,
  }))
}

export const voteReviewHelpful = async (reviewId: string, userId: string) => {
  const rows = await pgQuery<Array<{ id: string; userId: string | null; status: string }>>(
    `SELECT id, "userId", status FROM "ProductReview" WHERE id = $1 LIMIT 1`,
    [reviewId],
  )
  const review = rows[0]
  if (!review || !isPublishedReviewStatus(review.status)) throw new Error("Review not found")
  if (review.userId === userId) throw new Error("You cannot vote on your own review")
  const existing = await pgQuery<Array<{ id: string }>>(
    `SELECT id FROM review_helpful_vote WHERE "reviewId" = $1 AND "userId" = $2 LIMIT 1`,
    [reviewId, userId],
  )
  if (existing[0]) {
    await pgQuery(`DELETE FROM review_helpful_vote WHERE id = $1`, [existing[0].id])
  } else {
    await pgQuery(
      `INSERT INTO review_helpful_vote (id, "reviewId", "userId", "createdAt") VALUES ($1,$2,$3, now())`,
      [randomUUID(), reviewId, userId],
    )
  }
  const countRows = await pgQuery<Array<{ n: number }>>(
    `SELECT COUNT(*)::int AS n FROM review_helpful_vote WHERE "reviewId" = $1`,
    [reviewId],
  )
  const helpfulCount = Number(countRows[0]?.n ?? 0)
  await pgQuery(`UPDATE "ProductReview" SET "helpfulCount" = $2, "updatedAt" = now() WHERE id = $1`, [reviewId, helpfulCount])
  return { helpfulCount, votedHelpful: !existing[0] }
}

export const reportReview = async (input: { reviewId: string; userId: string; reason: string; details?: string | null }) => {
  const rows = await pgQuery<Array<{ id: string; userId: string | null; status: string }>>(
    `SELECT id, "userId", status FROM "ProductReview" WHERE id = $1 LIMIT 1`,
    [input.reviewId],
  )
  const review = rows[0]
  if (!review || !isPublishedReviewStatus(review.status)) throw new Error("Review not found")
  if (review.userId === input.userId) throw new Error("You cannot report your own review")
  if (!text(input.reason)) throw new Error("A report reason is required")
  try {
    await pgQuery(
      `
        INSERT INTO review_report (id, "reviewId", "userId", reason, details, status, "createdAt")
        VALUES ($1,$2,$3,$4,$5,'open', now())
      `,
      [randomUUID(), input.reviewId, input.userId, text(input.reason), text(input.details) || null],
    )
  } catch {
    throw new Error("You have already reported this review")
  }
  await recordModeration({ reviewId: input.reviewId, actorId: input.userId, action: "reported", reason: text(input.reason) })
  return { reported: true }
}

export const listAdminReviews = async (filters?: {
  status?: string
  productId?: string
  userId?: string
  reported?: boolean
  q?: string
}) => {
  const params: unknown[] = []
  const where: string[] = []
  if (filters?.status) {
    params.push(filters.status)
    where.push(`r.status = $${params.length}`)
  }
  if (filters?.productId) {
    params.push(filters.productId)
    where.push(`r."productId" = $${params.length}`)
  }
  if (filters?.userId) {
    params.push(filters.userId)
    where.push(`r."userId" = $${params.length}`)
  }
  if (filters?.reported) {
    where.push(`EXISTS (SELECT 1 FROM review_report rr WHERE rr."reviewId" = r.id AND rr.status = 'open')`)
  }
  if (filters?.q) {
    params.push(`%${filters.q.toLowerCase()}%`)
    where.push(`(LOWER(p.name) LIKE $${params.length} OR LOWER(COALESCE(u.name, r."guestName", '')) LIKE $${params.length} OR LOWER(COALESCE(u.email, r."guestEmail", '')) LIKE $${params.length})`)
  }
  const rows = await pgQuery<Array<ReviewRow>>(
    `
      ${reviewSelect}
      ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
      ORDER BY r."createdAt" DESC
      LIMIT 400
    `,
    params,
  )
  const ids = rows.map((row) => text(row.id))
  const reports = ids.length
    ? await pgQuery<Array<Record<string, unknown>>>(
      `SELECT * FROM review_report WHERE "reviewId" = ANY($1::text[]) ORDER BY "createdAt" DESC`,
      [ids],
    )
    : []
  const history = ids.length
    ? await pgQuery<Array<Record<string, unknown>>>(
      `SELECT * FROM review_moderation_event WHERE "reviewId" = ANY($1::text[]) ORDER BY "createdAt" DESC`,
      [ids],
    )
    : []
  const reportsByReview = new Map<string, Record<string, unknown>[]>()
  for (const report of reports) {
    const key = text(report.reviewId)
    reportsByReview.set(key, [...(reportsByReview.get(key) ?? []), report])
  }
  const historyByReview = new Map<string, Record<string, unknown>[]>()
  for (const event of history) {
    const key = text(event.reviewId)
    historyByReview.set(key, [...(historyByReview.get(key) ?? []), event])
  }
  return rows.map((row) => ({
    ...mapPublicReview(row),
    orderId: text(row.orderId) || null,
    guestEmail: text(row.guestEmail) || null,
    moderationReason: text(row.moderationReason) || null,
    moderatedAt: row.moderatedAt ? String(row.moderatedAt) : null,
    product: row.product,
    user: row.user,
    reports: reportsByReview.get(text(row.id)) ?? [],
    history: historyByReview.get(text(row.id)) ?? [],
    openReportCount: (reportsByReview.get(text(row.id)) ?? []).filter((report) => text(report.status) === "open").length,
  }))
}

export const getAdminReviewOverview = async () => {
  const rows = await pgQuery<Array<{ status: string; n: number }>>(
    `SELECT status, COUNT(*)::int AS n FROM "ProductReview" GROUP BY status`,
  )
  const reported = await pgQuery<Array<{ n: number }>>(
    `SELECT COUNT(DISTINCT "reviewId")::int AS n FROM review_report WHERE status = 'open'`,
  )
  const counts = Object.fromEntries(rows.map((row) => [row.status, row.n]))
  return {
    total: rows.reduce((sum, row) => sum + row.n, 0),
    pending: counts.pending ?? 0,
    published: counts.published ?? 0,
    rejected: counts.rejected ?? 0,
    archived: counts.archived ?? 0,
    reported: reported[0]?.n ?? 0,
  }
}

export const moderateReview = async (input: {
  reviewId: string
  actorId: string
  status: "published" | "rejected" | "pending" | "archived"
  reason?: string | null
}) => {
  const rows = await pgQuery<Array<ReviewRow>>(`SELECT * FROM "ProductReview" WHERE id = $1 LIMIT 1`, [input.reviewId])
  const current = rows[0]
  if (!current) throw new Error("Review not found")
  if (input.status === "rejected" && moderationRejectsOnlyForRating(input.reason, Number(current.rating))) {
    throw new Error("Genuine negative reviews cannot be rejected because of their rating")
  }
  if (input.status === "rejected" && !text(input.reason)) {
    throw new Error("A moderation reason is required to reject a review")
  }
  await pgQuery(
    `
      UPDATE "ProductReview"
      SET status = $2, "moderationReason" = $3, "moderatedAt" = now(), "moderatedBy" = $4, "updatedAt" = now()
      WHERE id = $1
    `,
    [input.reviewId, input.status, text(input.reason) || null, input.actorId],
  )
  await pgQuery(
    `UPDATE review_media SET status = $2 WHERE "reviewId" = $1`,
    [input.reviewId, input.status === "published" ? "published" : input.status],
  )
  if (input.status !== "published") {
    await pgQuery(
      `UPDATE review_report SET status = 'resolved', "resolvedAt" = now(), "resolvedBy" = $2 WHERE "reviewId" = $1 AND status = 'open'`,
      [input.reviewId, input.actorId],
    )
  }
  await recordModeration({
    reviewId: input.reviewId,
    actorId: input.actorId,
    action: input.status === "published" ? "approved" : input.status === "rejected" ? "rejected" : "status_changed",
    reason: text(input.reason) || null,
    fromStatus: text(current.status),
    toStatus: input.status,
  })
  await invalidateProductCache().catch(() => null)
  const next = await pgQuery<Array<ReviewRow>>(`${reviewSelect} WHERE r.id = $1 LIMIT 1`, [input.reviewId])
  return mapPublicReview(next[0])
}

export const replyToReview = async (input: { reviewId: string; actorId: string; reply: string }) => {
  const reply = text(input.reply)
  if (!reply) throw new Error("Reply text is required")
  const rows = await pgQuery<Array<{ id: string }>>(
    `
      UPDATE "ProductReview"
      SET "adminReply" = $2, "adminReplyAt" = now(), "adminReplyBy" = $3, "updatedAt" = now()
      WHERE id = $1
      RETURNING id
    `,
    [input.reviewId, reply, input.actorId],
  )
  if (!rows[0]) throw new Error("Review not found")
  await recordModeration({ reviewId: input.reviewId, actorId: input.actorId, action: "replied", reason: reply })
  return { replied: true }
}

export const updateReviewMediaStatus = async (input: { mediaId: string; status: string; actorId: string }) => {
  const rows = await pgQuery<Array<{ id: string; reviewId: string }>>(
    `UPDATE review_media SET status = $2 WHERE id = $1 RETURNING id, "reviewId"`,
    [input.mediaId, input.status],
  )
  if (!rows[0]) throw new Error("Review media not found")
  await recordModeration({
    reviewId: rows[0].reviewId,
    actorId: input.actorId,
    action: "media_updated",
    reason: input.status,
  })
  return rows[0]
}

export const resolveReviewReports = async (reviewId: string, actorId: string) => {
  await pgQuery(
    `UPDATE review_report SET status = 'resolved', "resolvedAt" = now(), "resolvedBy" = $2 WHERE "reviewId" = $1 AND status = 'open'`,
    [reviewId, actorId],
  )
  await recordModeration({ reviewId, actorId, action: "reports_resolved" })
  return { resolved: true }
}

export const listReviewsCompat = async (filters?: { status?: string; productId?: string; orderId?: string; userId?: string }) => {
  if (filters?.userId) return listCustomerReviews(filters.userId, filters.orderId)
  return listAdminReviews({ status: filters?.status, productId: filters?.productId })
}

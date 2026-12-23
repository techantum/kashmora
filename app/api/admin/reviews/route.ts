import { NextRequest } from "next/server"
import { fail, ok } from "@/src/server/core/http/response"
import { requireAuth } from "@/src/server/middleware/auth"
import { requirePermission } from "@/src/server/middleware/rbac"
import {
  getAdminReviewOverview,
  listAdminReviews,
  moderateReview,
  replyToReview,
  resolveReviewReports,
  updateReviewMediaStatus,
} from "@/src/server/modules/reviews/reviews.service"
import { z } from "zod"

export async function GET(request: NextRequest) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const denied = requirePermission(auth.user.role, "reviews.read")
  if (denied) return denied
  const [overview, reviews] = await Promise.all([
    getAdminReviewOverview(),
    listAdminReviews({
      status: request.nextUrl.searchParams.get("status") ?? undefined,
      productId: request.nextUrl.searchParams.get("productId") ?? undefined,
      userId: request.nextUrl.searchParams.get("userId") ?? undefined,
      reported: request.nextUrl.searchParams.get("reported") === "1",
      q: request.nextUrl.searchParams.get("q") ?? undefined,
    }),
  ])
  return ok({ overview, reviews }, "Admin reviews")
}

const patchSchema = z.object({
  reviewId: z.string().min(1),
  action: z.enum(["moderate", "reply", "resolve_reports", "media"]),
  status: z.enum(["published", "rejected", "pending", "archived"]).optional(),
  reason: z.string().max(500).optional().nullable(),
  reply: z.string().max(2000).optional(),
  mediaId: z.string().optional(),
  mediaStatus: z.string().optional(),
})

export async function PATCH(request: NextRequest) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const denied = requirePermission(auth.user.role, "reviews.update")
  if (denied) return denied
  const parsed = patchSchema.safeParse(await request.json())
  if (!parsed.success) return fail("Validation failed", 422, parsed.error.flatten())
  try {
    if (parsed.data.action === "moderate") {
      if (!parsed.data.status) return fail("status is required", 422)
      const row = await moderateReview({
        reviewId: parsed.data.reviewId,
        actorId: auth.user.sub,
        status: parsed.data.status,
        reason: parsed.data.reason,
      })
      return ok(row, "Review moderated")
    }
    if (parsed.data.action === "reply") {
      const row = await replyToReview({
        reviewId: parsed.data.reviewId,
        actorId: auth.user.sub,
        reply: parsed.data.reply ?? "",
      })
      return ok(row, "Reply saved")
    }
    if (parsed.data.action === "resolve_reports") {
      const row = await resolveReviewReports(parsed.data.reviewId, auth.user.sub)
      return ok(row, "Reports resolved")
    }
    if (!parsed.data.mediaId || !parsed.data.mediaStatus) return fail("mediaId and mediaStatus are required", 422)
    const row = await updateReviewMediaStatus({
      mediaId: parsed.data.mediaId,
      status: parsed.data.mediaStatus,
      actorId: auth.user.sub,
    })
    return ok(row, "Review media updated")
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Error", 400)
  }
}

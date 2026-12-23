import { NextRequest } from "next/server"
import { fail, ok } from "@/src/server/core/http/response"
import { requireAuth } from "@/src/server/middleware/auth"
import { requirePermission } from "@/src/server/middleware/rbac"
import { hasPermission, type RoleKey } from "@/src/server/core/rbac/permissions"
import { moderateReview, updateCustomerReview } from "@/src/server/modules/reviews/reviews.service"
import { z } from "zod"
import { assertRecaptcha } from "@/src/server/modules/security/recaptcha"

const customerSchema = z.object({
  rating: z.number().int().min(1).max(5).optional(),
  title: z.string().max(160).optional().nullable(),
  content: z.string().max(4000).optional().nullable(),
  body: z.string().max(4000).optional().nullable(),
  skinType: z.string().max(80).optional().nullable(),
  hairType: z.string().max(80).optional().nullable(),
  concern: z.string().max(120).optional().nullable(),
  usageDuration: z.string().max(80).optional().nullable(),
  variantId: z.string().optional().nullable(),
  images: z.array(z.string().min(1)).max(6).optional(),
  videos: z.array(z.string().min(1)).max(2).optional(),
})

const adminSchema = z.object({
  status: z.enum(["published", "rejected", "pending", "archived"]),
  reason: z.string().max(500).optional().nullable(),
})

export async function PATCH(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const { id } = await ctx.params
  const body = await request.json()

  if (hasPermission(auth.user.role as RoleKey, "reviews.update") && body?.status) {
    const parsed = adminSchema.safeParse(body)
    if (!parsed.success) return fail("Validation failed", 422, parsed.error.flatten())
    try {
      const row = await moderateReview({
        reviewId: id,
        actorId: auth.user.sub,
        status: parsed.data.status,
        reason: parsed.data.reason,
      })
      return ok(row, "Review updated")
    } catch (e) {
      return fail(e instanceof Error ? e.message : "Error", 400)
    }
  }

  try {
    await assertRecaptcha(body, "REVIEW")
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Security check failed", 400)
  }
  const parsed = customerSchema.safeParse(body)
  if (!parsed.success) return fail("Validation failed", 422, parsed.error.flatten())
  try {
    const result = await updateCustomerReview({
      reviewId: id,
      userId: auth.user.sub,
      rating: parsed.data.rating,
      title: parsed.data.title,
      body: parsed.data.content ?? parsed.data.body,
      skinType: parsed.data.skinType,
      hairType: parsed.data.hairType,
      concern: parsed.data.concern,
      usageDuration: parsed.data.usageDuration,
      variantId: parsed.data.variantId,
      images: parsed.data.images,
      videos: parsed.data.videos,
    })
    return ok(result, result.confirmation)
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Error", 400)
  }
}

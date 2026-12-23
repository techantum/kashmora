import { NextRequest } from "next/server"
import { fail, ok } from "@/src/server/core/http/response"
import { requireAuth } from "@/src/server/middleware/auth"
import { reportReview } from "@/src/server/modules/reviews/reviews.service"
import { z } from "zod"
import { assertRecaptcha } from "@/src/server/modules/security/recaptcha"

const schema = z.object({
  reason: z.string().min(1).max(80),
  details: z.string().max(1000).optional().nullable(),
})

export async function POST(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const { id } = await ctx.params
  const body = await request.json()
  try {
    await assertRecaptcha(body, "REVIEW_REPORT")
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Security check failed", 400)
  }
  const parsed = schema.safeParse(body)
  if (!parsed.success) return fail("Validation failed", 422, parsed.error.flatten())
  try {
    const data = await reportReview({
      reviewId: id,
      userId: auth.user.sub,
      reason: parsed.data.reason,
      details: parsed.data.details,
    })
    return ok(data, "Review reported")
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Error", 400)
  }
}

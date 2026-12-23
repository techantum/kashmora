import { NextRequest } from "next/server"
import { fail, ok } from "@/src/server/core/http/response"
import { requireAuth } from "@/src/server/middleware/auth"
import { voteReviewHelpful } from "@/src/server/modules/reviews/reviews.service"

export async function POST(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const { id } = await ctx.params
  try {
    const data = await voteReviewHelpful(id, auth.user.sub)
    return ok(data, data.votedHelpful ? "Marked as helpful" : "Helpful vote removed")
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Error", 400)
  }
}

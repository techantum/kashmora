import { NextRequest } from "next/server"
import { fail, ok } from "@/src/server/core/http/response"
import { requireAuth } from "@/src/server/middleware/auth"
import { getReviewEligibility } from "@/src/server/modules/reviews/reviews.service"

export async function GET(request: NextRequest) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const productId = request.nextUrl.searchParams.get("productId")
  if (!productId) return fail("productId is required", 422)
  const data = await getReviewEligibility(auth.user.sub, productId)
  return ok(data, "Review eligibility")
}

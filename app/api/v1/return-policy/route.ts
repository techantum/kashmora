import { NextRequest } from "next/server"
import { ok } from "@/src/server/core/http/response"
import { getProductReturnEligibility, getReturnPolicy } from "@/src/server/modules/reviews/return-policy.service"

export async function GET(request: NextRequest) {
  const ids = (request.nextUrl.searchParams.get("productIds") ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean)
  const [policy, products] = await Promise.all([
    getReturnPolicy(),
    ids.length ? getProductReturnEligibility(ids) : Promise.resolve([]),
  ])
  return ok({ policy, products }, "Return policy")
}

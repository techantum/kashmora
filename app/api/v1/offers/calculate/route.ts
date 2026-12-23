import { NextRequest } from "next/server"
import { fail, ok } from "@/src/server/core/http/response"
import { optionalAuth } from "@/src/server/middleware/optionalAuth"
import { calculateOffers } from "@/src/server/modules/offers/offers.service"
import { calculateOffersSchema } from "@/src/server/modules/offers/offers.validator"
import { assertRecaptcha } from "@/src/server/modules/security/recaptcha"

export async function POST(request: NextRequest) {
  const auth = optionalAuth(request)
  const body = await request.json()
  if (typeof body?.couponCode === "string" && body.couponCode.trim()) {
    try {
      await assertRecaptcha(body, "COUPON")
    } catch (error) {
      return fail(error instanceof Error ? error.message : "Security check failed", 400)
    }
  }
  const parsed = calculateOffersSchema.safeParse({
    ...body,
    userId: auth?.sub ?? body.userId ?? null,
  })
  if (!parsed.success) return fail("Validation failed", 422, parsed.error.flatten())
  try {
    const result = await calculateOffers(parsed.data)
    return ok(result, "Offers calculated")
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to calculate offers", 400)
  }
}


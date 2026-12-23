import { NextRequest } from "next/server"
import { z } from "zod"
import { fail, ok } from "@/src/server/core/http/response"
import { optionalAuth } from "@/src/server/middleware/optionalAuth"
import { requestBackInStock } from "@/src/server/modules/inventory/inventory.returns"
import { assertRecaptcha } from "@/src/server/modules/security/recaptcha"

const schema = z.object({
  productId: z.string().min(1),
  variantId: z.string().optional().nullable(),
  email: z.string().email(),
})

export async function POST(request: NextRequest) {
  const body = await request.json()
  try {
    await assertRecaptcha(body, "BACK_IN_STOCK")
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Security check failed", 400)
  }
  const parsed = schema.safeParse(body)
  if (!parsed.success) return fail("Validation failed", 422, parsed.error.flatten())
  try {
    const user = optionalAuth(request)
    return ok(
      await requestBackInStock({
        ...parsed.data,
        userId: user?.sub ?? null,
      }),
      "Back-in-stock request saved",
      201,
    )
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not save request", 400)
  }
}

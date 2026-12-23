import { fail, ok } from "@/src/server/core/http/response"
import { checkRateLimit } from "@/src/server/middleware/rateLimit"
import { loginWithGoogle } from "@/src/server/modules/auth/auth.service"
import { assertRecaptcha } from "@/src/server/modules/security/recaptcha"

export async function POST(request: Request) {
  const blocked = checkRateLimit(request, "auth:google", { limit: 10, windowMs: 60_000 })
  if (blocked) return blocked
  try {
    const body = await request.json()
    await assertRecaptcha(body, "GOOGLE_LOGIN")
    if (body?.portal && body.portal !== "website") {
      return fail("Google login is available for customer accounts only", 403)
    }
    const credential = typeof body?.credential === "string" ? body.credential : ""
    if (!credential) return fail("Google credential is required", 422)
    const payload = await loginWithGoogle(credential)
    return ok(payload, "Login successful")
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Google login failed", 401)
  }
}

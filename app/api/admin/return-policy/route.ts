import { NextRequest } from "next/server"
import { fail, ok } from "@/src/server/core/http/response"
import { requireAuth } from "@/src/server/middleware/auth"
import { requirePermission } from "@/src/server/middleware/rbac"
import { getReturnPolicy, saveReturnPolicy } from "@/src/server/modules/reviews/return-policy.service"
import { z } from "zod"

const schema = z.object({
  requestPeriodDays: z.number().int().min(1).max(90),
  unopenedProducts: z.string().max(4000),
  openedCosmetics: z.string().max(4000),
  usedProducts: z.string().max(4000),
  damagedProducts: z.string().max(4000),
  leakingProducts: z.string().max(4000),
  incorrectItems: z.string().max(4000),
  expiredProducts: z.string().max(4000),
  missingProducts: z.string().max(4000),
  requiredEvidence: z.string().max(4000),
  refundTimelines: z.string().max(4000),
  replacementEligibility: z.string().max(4000),
  supportProcedure: z.string().max(4000),
})

export async function GET(request: NextRequest) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const denied = requirePermission(auth.user.role, "cms.read")
  if (denied) return denied
  return ok(await getReturnPolicy(), "Return policy")
}

export async function PUT(request: NextRequest) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const denied = requirePermission(auth.user.role, "cms.update")
  if (denied) return denied
  const parsed = schema.safeParse(await request.json())
  if (!parsed.success) return fail("Validation failed", 422, parsed.error.flatten())
  const row = await saveReturnPolicy(parsed.data, auth.user.sub)
  return ok(row, "Return policy saved")
}

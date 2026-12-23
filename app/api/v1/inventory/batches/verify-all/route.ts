import { NextRequest } from "next/server"
import { fail, ok } from "@/src/server/core/http/response"
import { requireAuth } from "@/src/server/middleware/auth"
import { requirePermission } from "@/src/server/middleware/rbac"
import { verifyAllUnverifiedBatches } from "@/src/server/modules/inventory/inventory.service"

export async function POST(request: NextRequest) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const denied = requirePermission(auth.user.role, "inventory.update")
  if (denied) return denied
  try {
    return ok(await verifyAllUnverifiedBatches(auth.user.sub), "Unverified batches verified")
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not verify batches", 400)
  }
}

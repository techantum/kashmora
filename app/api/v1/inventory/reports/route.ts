import { NextRequest } from "next/server"
import { fail, ok } from "@/src/server/core/http/response"
import { requireAuth } from "@/src/server/middleware/auth"
import { requirePermission } from "@/src/server/middleware/rbac"
import { inventoryReports } from "@/src/server/modules/inventory/inventory.reports"

export async function GET(request: NextRequest) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const denied = requirePermission(auth.user.role, "reports.read")
  if (denied) return denied
  try {
    return ok(await inventoryReports(), "Inventory reports")
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not load inventory reports", 400)
  }
}

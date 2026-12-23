import { NextRequest } from "next/server"
import { fail, ok } from "@/src/server/core/http/response"
import { requireAuth } from "@/src/server/middleware/auth"
import { requirePermission } from "@/src/server/middleware/rbac"
import { listInventoryAlerts, listInventoryOverview } from "@/src/server/modules/inventory/inventory.service"

export async function GET(request: NextRequest) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const denied = requirePermission(auth.user.role, "inventory.read")
  if (denied) return denied
  try {
    const view = request.nextUrl.searchParams.get("view")
    if (view === "alerts") return ok(await listInventoryAlerts(), "Inventory alerts")
    return ok(await listInventoryOverview(), "Inventory overview")
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not load inventory", 400)
  }
}

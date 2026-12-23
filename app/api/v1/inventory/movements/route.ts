import { NextRequest } from "next/server"
import { fail, ok } from "@/src/server/core/http/response"
import { requireAuth } from "@/src/server/middleware/auth"
import { requirePermission } from "@/src/server/middleware/rbac"
import { listStockMovements } from "@/src/server/modules/inventory/inventory.service"

export async function GET(request: NextRequest) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const denied = requirePermission(auth.user.role, "inventory.read")
  if (denied) return denied
  try {
    const rows = await listStockMovements({
      productId: request.nextUrl.searchParams.get("productId") ?? undefined,
      lotId: request.nextUrl.searchParams.get("lotId") ?? undefined,
      orderId: request.nextUrl.searchParams.get("orderId") ?? undefined,
    })
    return ok(rows, "Stock movements")
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not load movements", 400)
  }
}

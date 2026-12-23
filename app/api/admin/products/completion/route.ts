import { NextRequest } from "next/server"
import { fail, ok } from "@/src/server/core/http/response"
import { requireAuth } from "@/src/server/middleware/auth"
import { requirePermission } from "@/src/server/middleware/rbac"
import { listProductCompletion } from "@/src/server/modules/products/product-management.service"

export async function GET(request: NextRequest) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const denied = requirePermission(auth.user.role, "products.read")
  if (denied) return denied
  const ids = (request.nextUrl.searchParams.get("ids") ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean)
  try {
    const rows = await listProductCompletion(ids)
    return ok(rows, "Product completion")
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not load completion", 400)
  }
}

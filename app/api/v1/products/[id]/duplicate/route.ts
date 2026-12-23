import { NextRequest } from "next/server"
import { fail, ok } from "@/src/server/core/http/response"
import { requireAuth } from "@/src/server/middleware/auth"
import { requirePermission } from "@/src/server/middleware/rbac"
import { duplicateProduct } from "@/src/server/modules/products/product-management.service"
import { invalidateProductCache } from "@/src/server/modules/products/products.cache"

export async function POST(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const denied = requirePermission(auth.user.role, "products.create")
  if (denied) return denied
  const { id } = await ctx.params
  try {
    const duplicated = await duplicateProduct(id, auth.user.sub)
    await invalidateProductCache()
    return ok(duplicated, "Product duplicated", 201)
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not duplicate product", 400)
  }
}

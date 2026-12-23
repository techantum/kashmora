import { NextRequest } from "next/server"
import { fail, ok } from "@/src/server/core/http/response"
import { requireAuth } from "@/src/server/middleware/auth"
import { requirePermission } from "@/src/server/middleware/rbac"
import { bulkProductUpdateSchema } from "@/src/server/modules/products/product-management.validator"
import { bulkUpdateProducts } from "@/src/server/modules/products/product-management.service"
import { invalidateProductCache } from "@/src/server/modules/products/products.cache"

export async function POST(request: NextRequest) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const denied = requirePermission(auth.user.role, "products.update")
  if (denied) return denied
  const body = await request.json()
  const parsed = bulkProductUpdateSchema.safeParse(body)
  if (!parsed.success) return fail("Validation failed", 422, parsed.error.flatten())
  try {
    const result = await bulkUpdateProducts(parsed.data)
    await invalidateProductCache()
    return ok(result, "Products updated")
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Bulk update failed", 400)
  }
}

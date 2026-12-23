import { NextRequest } from "next/server"
import { fail, ok } from "@/src/server/core/http/response"
import { requireAuth } from "@/src/server/middleware/auth"
import { requirePermission } from "@/src/server/middleware/rbac"
import { productManagementSchema } from "@/src/server/modules/products/product-management.validator"
import { getProductManagement, saveProductManagement } from "@/src/server/modules/products/product-management.service"
import { invalidateProductCache } from "@/src/server/modules/products/products.cache"

export async function GET(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const denied = requirePermission(auth.user.role, "products.read")
  if (denied) return denied
  const { id } = await ctx.params
  try {
    const profile = await getProductManagement(id)
    if (!profile) return fail("Product not found", 404)
    return ok(profile, "Product management profile")
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not load product profile", 400)
  }
}

export async function PUT(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const denied = requirePermission(auth.user.role, "products.update")
  if (denied) return denied
  const { id } = await ctx.params
  const body = await request.json()
  const parsed = productManagementSchema.safeParse(body)
  if (!parsed.success) return fail("Validation failed", 422, parsed.error.flatten())
  try {
    const profile = await saveProductManagement(id, parsed.data, auth.user.sub)
    await invalidateProductCache()
    return ok(profile, "Product management profile saved")
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not save product profile", 400)
  }
}

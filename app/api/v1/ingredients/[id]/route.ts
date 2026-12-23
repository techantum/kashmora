import { NextRequest } from "next/server"
import { fail, ok } from "@/src/server/core/http/response"
import { requireAuth } from "@/src/server/middleware/auth"
import { requirePermission } from "@/src/server/middleware/rbac"
import { updateIngredientSchema } from "@/src/server/modules/ingredients/ingredients.validator"
import { deleteIngredient, updateIngredient } from "@/src/server/modules/ingredients/ingredients.service"

export async function PATCH(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const denied = requirePermission(auth.user.role, "categories.update")
  if (denied) return denied
  const { id } = await ctx.params
  const body = await request.json()
  const parsed = updateIngredientSchema.safeParse(body)
  if (!parsed.success) return fail("Validation failed", 422, parsed.error.flatten())
  try {
    const row = await updateIngredient(id, parsed.data)
    return ok(row, "Ingredient updated")
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Error", 400)
  }
}

export async function DELETE(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const denied = requirePermission(auth.user.role, "categories.update")
  if (denied) return denied
  const { id } = await ctx.params
  try {
    const row = await deleteIngredient(id)
    return ok(row, "Ingredient deleted")
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Error", 400)
  }
}

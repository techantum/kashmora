import { NextRequest } from "next/server"
import { fail, ok } from "@/src/server/core/http/response"
import { requireAuth } from "@/src/server/middleware/auth"
import { requirePermission } from "@/src/server/middleware/rbac"
import { updateAttributeSchema } from "@/src/server/modules/attributes/attributes.validator"
import { deleteAttribute, getAttribute, updateAttribute } from "@/src/server/modules/attributes/attributes.service"

export async function GET(_request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params
  const row = await getAttribute(id)
  if (!row) return fail("Attribute not found", 404)
  return ok(row, "Attribute")
}

export async function PATCH(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const denied = requirePermission(auth.user.role, "attributes.create")
  if (denied) return denied
  const { id } = await ctx.params
  const body = await request.json()
  const parsed = updateAttributeSchema.safeParse(body)
  if (!parsed.success) return fail("Validation failed", 422, parsed.error.flatten())
  try {
    const row = await updateAttribute(id, parsed.data)
    return ok(row, "Attribute updated")
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Error", 400)
  }
}

export async function DELETE(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const denied = requirePermission(auth.user.role, "attributes.create")
  if (denied) return denied
  const { id } = await ctx.params
  try {
    const row = await deleteAttribute(id)
    return ok(row, "Attribute deleted")
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Error", 400)
  }
}

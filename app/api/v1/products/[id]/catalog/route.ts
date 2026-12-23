import { NextRequest } from "next/server"
import { fail, ok } from "@/src/server/core/http/response"
import { requireAuth } from "@/src/server/middleware/auth"
import { requirePermission } from "@/src/server/middleware/rbac"
import { listProductAttributeValues, saveProductAttributeValues } from "@/src/server/modules/attributes/attributes.service"
import { listProductMasterAssignments, saveProductMasterAssignments } from "@/src/server/modules/catalog/catalog.service"
import { z } from "zod"

const schema = z.object({
  attributes: z.array(z.object({ attributeId: z.string(), value: z.string().nullable() })).optional(),
  masterValueIds: z.array(z.string()).optional(),
})

export async function GET(_request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params
  const [attributes, masters] = await Promise.all([listProductAttributeValues(id), listProductMasterAssignments(id)])
  return ok({ attributes, masters }, "Product catalog data")
}

export async function PUT(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const denied = requirePermission(auth.user.role, "products.update")
  if (denied) return denied
  const { id } = await ctx.params
  const body = await request.json()
  const parsed = schema.safeParse(body)
  if (!parsed.success) return fail("Validation failed", 422, parsed.error.flatten())
  try {
    if (parsed.data.attributes) await saveProductAttributeValues(id, parsed.data.attributes)
    if (parsed.data.masterValueIds) await saveProductMasterAssignments(id, parsed.data.masterValueIds)
    const [attributes, masters] = await Promise.all([listProductAttributeValues(id), listProductMasterAssignments(id)])
    return ok({ attributes, masters }, "Product catalog data saved")
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Error", 400)
  }
}

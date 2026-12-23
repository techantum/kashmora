import { NextRequest } from "next/server"
import { fail, ok } from "@/src/server/core/http/response"
import { requireAuth } from "@/src/server/middleware/auth"
import { requirePermission } from "@/src/server/middleware/rbac"
import { createAttributeSchema } from "@/src/server/modules/attributes/attributes.validator"
import { createAttribute, listApplicableAttributes, listAttributes } from "@/src/server/modules/attributes/attributes.service"

export async function GET(request: NextRequest) {
  const categoryIds = request.nextUrl.searchParams.getAll("categoryId")
  const csv = request.nextUrl.searchParams.get("categoryIds")
  const ids = [...categoryIds, ...(csv ? csv.split(",") : [])].map((value) => value.trim()).filter(Boolean)
  if (ids.length) {
    const rows = await listApplicableAttributes(ids)
    return ok(rows, "Applicable attributes")
  }
  const rows = await listAttributes()
  return ok(rows, "Attributes")
}

export async function POST(request: NextRequest) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const denied = requirePermission(auth.user.role, "attributes.create")
  if (denied) return denied
  const body = await request.json()
  const parsed = createAttributeSchema.safeParse({
    ...body,
    code: body.code || body.slug || body.name,
    fieldType: body.fieldType || "text",
  })
  if (!parsed.success) return fail("Validation failed", 422, parsed.error.flatten())
  try {
    const row = await createAttribute(parsed.data)
    return ok(row, "Attribute created", 201)
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Error", 400)
  }
}

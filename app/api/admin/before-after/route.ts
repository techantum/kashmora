import { NextRequest } from "next/server"
import { fail, ok } from "@/src/server/core/http/response"
import { requireAuth } from "@/src/server/middleware/auth"
import { requirePermission } from "@/src/server/middleware/rbac"
import { deleteBeforeAfter, listAdminBeforeAfter, saveBeforeAfter } from "@/src/server/modules/reviews/before-after.service"
import { z } from "zod"

const schema = z.object({
  id: z.string().optional(),
  productId: z.string().min(1),
  beforeImage: z.string().min(1),
  afterImage: z.string().min(1),
  usageDuration: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  supportingInfo: z.string().optional().nullable(),
  consentRecord: z.string().optional().nullable(),
  consentConfirmed: z.boolean().optional(),
  status: z.enum(["draft", "published", "archived"]).optional(),
  sortOrder: z.number().int().optional(),
})

export async function GET(request: NextRequest) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const denied = requirePermission(auth.user.role, "reviews.read")
  if (denied) return denied
  const rows = await listAdminBeforeAfter(request.nextUrl.searchParams.get("productId") ?? undefined)
  return ok(rows, "Before and after results")
}

export async function POST(request: NextRequest) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const denied = requirePermission(auth.user.role, "reviews.update")
  if (denied) return denied
  const parsed = schema.safeParse(await request.json())
  if (!parsed.success) return fail("Validation failed", 422, parsed.error.flatten())
  try {
    const row = await saveBeforeAfter(parsed.data)
    return ok(row, "Before and after result saved")
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Error", 400)
  }
}

export async function DELETE(request: NextRequest) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const denied = requirePermission(auth.user.role, "reviews.update")
  if (denied) return denied
  const id = request.nextUrl.searchParams.get("id")
  if (!id) return fail("id is required", 422)
  try {
    const row = await deleteBeforeAfter(id)
    return ok(row, "Before and after result deleted")
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Error", 400)
  }
}

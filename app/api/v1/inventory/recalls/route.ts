import { NextRequest } from "next/server"
import { z } from "zod"
import { fail, ok } from "@/src/server/core/http/response"
import { requireAuth } from "@/src/server/middleware/auth"
import { requirePermission } from "@/src/server/middleware/rbac"
import { createProductRecall, listAffectedOrdersForRecall, listProductRecalls } from "@/src/server/modules/inventory/inventory.returns"

const schema = z.object({
  productId: z.string().optional().nullable(),
  variantId: z.string().optional().nullable(),
  lotId: z.string().optional().nullable(),
  batchNo: z.string().optional().nullable(),
  reason: z.string().min(1),
})

export async function GET(request: NextRequest) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const denied = requirePermission(auth.user.role, "inventory.read")
  if (denied) return denied
  const recallId = request.nextUrl.searchParams.get("recallId")
  if (recallId) return ok(await listAffectedOrdersForRecall(recallId), "Affected orders")
  return ok(await listProductRecalls(), "Recalls")
}

export async function POST(request: NextRequest) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const denied = requirePermission(auth.user.role, "inventory.update")
  if (denied) return denied
  const parsed = schema.safeParse(await request.json())
  if (!parsed.success) return fail("Validation failed", 422, parsed.error.flatten())
  try {
    return ok(await createProductRecall({ ...parsed.data, actorId: auth.user.sub }), "Recall created", 201)
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not create recall", 400)
  }
}

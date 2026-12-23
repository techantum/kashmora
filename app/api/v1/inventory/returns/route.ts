import { NextRequest } from "next/server"
import { z } from "zod"
import { fail, ok } from "@/src/server/core/http/response"
import { requireAuth } from "@/src/server/middleware/auth"
import { requirePermission } from "@/src/server/middleware/rbac"
import { approveReturnedStock, inspectReturnedStock, listReturnInspections } from "@/src/server/modules/inventory/inventory.returns"
import { listOrderBatchAllocations } from "@/src/server/modules/inventory/inventory.service"

const inspectSchema = z.object({
  action: z.enum(["inspect", "approve"]).default("inspect"),
  inspectionId: z.string().optional(),
  returnRequestId: z.string().optional().nullable(),
  orderId: z.string().optional(),
  orderItemId: z.string().optional().nullable(),
  productId: z.string().optional(),
  variantId: z.string().optional().nullable(),
  quantity: z.number().int().positive().optional(),
  conditionStatus: z.enum(["unopened", "opened", "damaged", "expired", "other"]).optional(),
  notes: z.string().optional().nullable(),
})

export async function GET(request: NextRequest) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const denied = requirePermission(auth.user.role, "inventory.read")
  if (denied) return denied
  const orderId = request.nextUrl.searchParams.get("orderId")
  if (orderId) return ok(await listOrderBatchAllocations(orderId), "Order batch mapping")
  return ok(await listReturnInspections(), "Return inspections")
}

export async function POST(request: NextRequest) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const denied = requirePermission(auth.user.role, "inventory.update")
  if (denied) return denied
  const parsed = inspectSchema.safeParse(await request.json())
  if (!parsed.success) return fail("Validation failed", 422, parsed.error.flatten())
  try {
    if (parsed.data.action === "approve") {
      if (!parsed.data.inspectionId) return fail("inspectionId is required", 422)
      return ok(await approveReturnedStock(parsed.data.inspectionId, auth.user.sub), "Returned stock approved")
    }
    if (!parsed.data.orderId || !parsed.data.productId || !parsed.data.quantity || !parsed.data.conditionStatus) {
      return fail("orderId, productId, quantity and conditionStatus are required", 422)
    }
    return ok(
      await inspectReturnedStock({
        returnRequestId: parsed.data.returnRequestId,
        orderId: parsed.data.orderId,
        orderItemId: parsed.data.orderItemId,
        productId: parsed.data.productId,
        variantId: parsed.data.variantId,
        quantity: parsed.data.quantity,
        conditionStatus: parsed.data.conditionStatus,
        notes: parsed.data.notes,
        actorId: auth.user.sub,
      }),
      "Return inspected",
      201,
    )
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Return inventory action failed", 400)
  }
}

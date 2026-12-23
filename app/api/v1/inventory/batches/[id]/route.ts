import { NextRequest } from "next/server"
import { z } from "zod"
import { fail, ok } from "@/src/server/core/http/response"
import { requireAuth } from "@/src/server/middleware/auth"
import { requirePermission } from "@/src/server/middleware/rbac"
import {
  adjustBatchStock,
  markDamagedStock,
  moveStockOutward,
  quarantineStock,
  updateBatch,
  verifyBatch,
  writeOffExpiredStock,
} from "@/src/server/modules/inventory/inventory.service"

const patchSchema = z.object({
  action: z.enum(["update", "verify", "adjust", "outward", "damage", "quarantine", "writeoff"]).default("update"),
  supplier: z.string().optional().nullable(),
  purchaseReference: z.string().optional().nullable(),
  mfgDate: z.string().optional().nullable(),
  expiryDate: z.string().optional().nullable(),
  storageLocation: z.string().optional().nullable(),
  remarks: z.string().optional().nullable(),
  purchasePrice: z.number().optional().nullable(),
  isNonExpiring: z.boolean().optional(),
  sku: z.string().optional().nullable(),
  quantity: z.number().int().optional(),
  quantityDelta: z.number().int().optional(),
  reason: z.string().optional(),
})

export async function PATCH(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const denied = requirePermission(auth.user.role, "inventory.update")
  if (denied) return denied
  const { id } = await ctx.params
  const parsed = patchSchema.safeParse(await request.json())
  if (!parsed.success) return fail("Validation failed", 422, parsed.error.flatten())
  try {
    const actorId = auth.user.sub
    if (parsed.data.action === "adjust") {
      return ok(
        await adjustBatchStock({
          lotId: id,
          quantityDelta: parsed.data.quantityDelta ?? 0,
          reason: parsed.data.reason || "Stock adjustment",
          actorId,
        }),
        "Stock adjusted",
      )
    }
    if (parsed.data.action === "outward") {
      return ok(
        await moveStockOutward({
          lotId: id,
          quantity: parsed.data.quantity ?? 0,
          reason: parsed.data.reason || "Stock outward",
          actorId,
        }),
        "Stock outward recorded",
      )
    }
    if (parsed.data.action === "damage") {
      return ok(
        await markDamagedStock({
          lotId: id,
          quantity: parsed.data.quantity ?? 0,
          reason: parsed.data.reason || "Damaged stock",
          actorId,
        }),
        "Damaged stock recorded",
      )
    }
    if (parsed.data.action === "quarantine") {
      return ok(
        await quarantineStock({
          lotId: id,
          quantity: parsed.data.quantity ?? 0,
          reason: parsed.data.reason || "Stock quarantined",
          actorId,
        }),
        "Stock quarantined",
      )
    }
    if (parsed.data.action === "writeoff") {
      return ok(
        await writeOffExpiredStock({
          lotId: id,
          quantity: parsed.data.quantity,
          reason: parsed.data.reason,
          actorId,
        }),
        "Expired stock written off",
      )
    }
    if (parsed.data.action === "verify") {
      return ok(
        await verifyBatch(id, actorId, {
          mfgDate: parsed.data.mfgDate,
          expiryDate: parsed.data.expiryDate,
          isNonExpiring: parsed.data.isNonExpiring,
          remarks: parsed.data.remarks,
        }),
        "Batch verified",
      )
    }
    return ok(await updateBatch(id, parsed.data, actorId), "Batch updated")
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Batch update failed", 400)
  }
}

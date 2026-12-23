import { NextRequest } from "next/server"
import { z } from "zod"
import { fail, ok } from "@/src/server/core/http/response"
import { requireAuth } from "@/src/server/middleware/auth"
import { requirePermission } from "@/src/server/middleware/rbac"
import { getInventorySettings, updateInventorySettings } from "@/src/server/modules/inventory/inventory.service"

const schema = z.object({
  minRemainingShelfLifeDays: z.number().int().min(0).optional(),
  nearExpiryDays: z.number().int().min(0).optional(),
  reservationTtlMinutes: z.number().int().min(1).optional(),
  lowStockDefault: z.number().int().min(0).optional(),
})

export async function GET(request: NextRequest) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const denied = requirePermission(auth.user.role, "inventory.read")
  if (denied) return denied
  return ok(await getInventorySettings(), "Inventory settings")
}

export async function PATCH(request: NextRequest) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const denied = requirePermission(auth.user.role, "inventory.update")
  if (denied) return denied
  const parsed = schema.safeParse(await request.json())
  if (!parsed.success) return fail("Validation failed", 422, parsed.error.flatten())
  try {
    return ok(await updateInventorySettings(parsed.data), "Inventory settings saved")
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not save settings", 400)
  }
}

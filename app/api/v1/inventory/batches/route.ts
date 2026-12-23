import { NextRequest } from "next/server"
import { z } from "zod"
import { fail, ok } from "@/src/server/core/http/response"
import { requireAuth } from "@/src/server/middleware/auth"
import { requirePermission } from "@/src/server/middleware/rbac"
import { createBatch, listBatches, previewFefoAllocation } from "@/src/server/modules/inventory/inventory.service"

const createSchema = z.object({
  productId: z.string().min(1),
  variantId: z.string().optional().nullable(),
  warehouseId: z.string().optional().nullable(),
  sku: z.string().optional().nullable(),
  batchNo: z.string().min(1),
  supplier: z.string().optional().nullable(),
  purchaseReference: z.string().optional().nullable(),
  mfgDate: z.string().optional().nullable(),
  expiryDate: z.string().optional().nullable(),
  receivedAt: z.string().optional().nullable(),
  receivedQuantity: z.number().int().positive(),
  purchasePrice: z.number().optional().nullable(),
  storageLocation: z.string().optional().nullable(),
  remarks: z.string().optional().nullable(),
  isNonExpiring: z.boolean().optional(),
})

export async function GET(request: NextRequest) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const denied = requirePermission(auth.user.role, "inventory.lots.read")
  if (denied) return denied
  const productId = request.nextUrl.searchParams.get("productId") ?? undefined
  const variantId = request.nextUrl.searchParams.get("variantId") ?? undefined
  const status = request.nextUrl.searchParams.get("status") ?? undefined
  const q = request.nextUrl.searchParams.get("q") ?? undefined
  const previewQty = Number(request.nextUrl.searchParams.get("previewQty") ?? 0)
  if (productId && previewQty > 0) {
    return ok(await previewFefoAllocation({ productId, variantId, quantity: previewQty }), "FEFO preview")
  }
  return ok(await listBatches({ productId, variantId, status, q }), "Batches fetched")
}

export async function POST(request: NextRequest) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const denied = requirePermission(auth.user.role, "inventory.lots.create")
  if (denied) return denied
  const parsed = createSchema.safeParse(await request.json())
  if (!parsed.success) return fail("Validation failed", 422, parsed.error.flatten())
  try {
    const row = await createBatch({ ...parsed.data, actorId: auth.user.sub })
    return ok(row, "Batch created", 201)
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not create batch", 400)
  }
}

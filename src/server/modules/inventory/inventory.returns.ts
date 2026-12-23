import { randomUUID } from "crypto"
import { pgQuery, pgTx } from "@/src/server/db/pg"
import { adjustBatchStock, listOrderBatchAllocations, quarantineStock, syncCatalogAvailability } from "./inventory.service"

export const createProductRecall = async (input: {
  productId?: string | null
  variantId?: string | null
  lotId?: string | null
  batchNo?: string | null
  reason: string
  actorId?: string | null
}) => {
  if (!input.reason.trim()) throw new Error("Recall reason is required")
  if (!input.lotId && !input.batchNo && !input.productId) throw new Error("Recall needs a product, batch or lot")
  return pgTx(async (client) => {
    const recallId = randomUUID()
    await client.query(
      `
        INSERT INTO "ProductRecall" (id, "productId", "variantId", "lotId", "batchNo", reason, status, "createdById", "createdAt", "updatedAt")
        VALUES ($1,$2,$3,$4,$5,$6,'open',$7,now(),now())
      `,
      [recallId, input.productId ?? null, input.variantId ?? null, input.lotId ?? null, input.batchNo ?? null, input.reason.trim(), input.actorId ?? null],
    )
    const lots = await client.query(
      `
        SELECT id, "productId" FROM "InventoryStockLot"
        WHERE ($1::text IS NOT NULL AND id = $1)
           OR ($2::text IS NOT NULL AND "batchNo" = $2 AND ($3::text IS NULL OR "productId" = $3))
           OR ($1::text IS NULL AND $2::text IS NULL AND $3::text IS NOT NULL AND "productId" = $3 AND ($4::text IS NULL OR "variantId" = $4))
      `,
      [input.lotId ?? null, input.batchNo ?? null, input.productId ?? null, input.variantId ?? null],
    )
    const productIds = new Set<string>()
    for (const lot of lots.rows) {
      await client.query(
        `UPDATE "InventoryStockLot" SET recalled = true, status = 'recalled', "updatedAt" = now() WHERE id = $1`,
        [lot.id],
      )
      await client.query(
        `
          INSERT INTO "InventoryMovement" (id, "lotId", "movementType", quantity, "referenceType", "referenceId", notes, "productId", "occurredAt", "createdAt")
          VALUES ($1,$2,'recall',0,'recall',$3,$4,$5,now(),now())
        `,
        [randomUUID(), lot.id, recallId, input.reason.trim(), lot.productId],
      )
      productIds.add(String(lot.productId))
    }
    for (const productId of productIds) await syncCatalogAvailability(productId, client)
    return { id: recallId, affectedLots: lots.rows.length }
  })
}

export const listProductRecalls = async () => {
  return pgQuery(
    `
      SELECT r.*, p.name as "productName"
      FROM "ProductRecall" r
      LEFT JOIN "Product" p ON p.id = r."productId"
      ORDER BY r."createdAt" DESC
      LIMIT 200
    `,
  )
}

export const listAffectedOrdersForRecall = async (recallId: string) => {
  const recalls = await pgQuery<Array<Record<string, unknown>>>(`SELECT * FROM "ProductRecall" WHERE id = $1`, [recallId])
  const recall = recalls[0]
  if (!recall) throw new Error("Recall not found")
  return pgQuery(
    `
      SELECT DISTINCT o.id as "orderId", o.status, o."customerName", o."customerEmail", o."createdAt",
             a."lotId", l."batchNo", a.quantity, a."productId"
      FROM "OrderBatchAllocation" a
      INNER JOIN "InventoryStockLot" l ON l.id = a."lotId"
      INNER JOIN "Order" o ON o.id = a."orderId"
      WHERE l.recalled = true
        AND (
          ($1::text IS NOT NULL AND l.id = $1)
          OR ($2::text IS NOT NULL AND l."batchNo" = $2)
          OR ($3::text IS NOT NULL AND l."productId" = $3 AND ($4::text IS NULL OR l."variantId" = $4))
        )
      ORDER BY o."createdAt" DESC
    `,
    [recall.lotId ?? null, recall.batchNo ?? null, recall.productId ?? null, recall.variantId ?? null],
  )
}

export const inspectReturnedStock = async (input: {
  returnRequestId?: string | null
  orderId: string
  orderItemId?: string | null
  productId: string
  variantId?: string | null
  quantity: number
  conditionStatus: "unopened" | "opened" | "damaged" | "expired" | "other"
  notes?: string | null
  actorId?: string | null
}) => {
  if (!Number.isInteger(input.quantity) || input.quantity <= 0) throw new Error("Inspection quantity must be positive")
  const allocations = (await listOrderBatchAllocations(input.orderId)) as Array<Record<string, unknown>>
  const match =
    allocations.find((row) => input.orderItemId && row.orderItemId === input.orderItemId) ??
    allocations.find((row) => row.productId === input.productId && (input.variantId ? row.variantId === input.variantId : true))
  const lotId = match ? String(match.lotId) : null
  const disposition =
    input.conditionStatus === "unopened" ? "pending_approval" : input.conditionStatus === "expired" ? "writeoff" : "quarantine"

  const inspectionId = randomUUID()
  await pgQuery(
    `
      INSERT INTO "ReturnStockInspection" (
        id, "returnRequestId", "orderId", "orderItemId", "lotId", "productId", "variantId",
        quantity, "conditionStatus", disposition, notes, "inspectedById", "createdAt", "updatedAt"
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,now(),now())
    `,
    [
      inspectionId,
      input.returnRequestId ?? null,
      input.orderId,
      input.orderItemId ?? null,
      lotId,
      input.productId,
      input.variantId ?? null,
      input.quantity,
      input.conditionStatus,
      disposition,
      input.notes ?? null,
      input.actorId ?? null,
    ],
  )

  if (lotId && (disposition === "quarantine" || input.conditionStatus === "opened" || input.conditionStatus === "damaged")) {
    const lot = await pgQuery<Array<{ qtyAvailable: number; qtySold: number }>>(
      `SELECT "qtyAvailable", "qtySold" FROM "InventoryStockLot" WHERE id = $1`,
      [lotId],
    )
    if (lot[0] && Number(lot[0].qtySold) >= input.quantity) {
      await pgQuery(
        `UPDATE "InventoryStockLot" SET "qtySold" = "qtySold" - $2, "qtyQuarantined" = "qtyQuarantined" + $2, "updatedAt" = now() WHERE id = $1`,
        [lotId, input.quantity],
      )
    } else {
      await quarantineStock({
        lotId,
        quantity: Math.min(input.quantity, Number(lot[0]?.qtyAvailable ?? 0)),
        reason: input.notes ?? "Returned stock quarantined after inspection",
        actorId: input.actorId,
      }).catch(() => null)
    }
    await syncCatalogAvailability(input.productId)
  }

  return { id: inspectionId, lotId, disposition }
}

export const approveReturnedStock = async (inspectionId: string, actorId?: string | null) => {
  const rows = await pgQuery<Array<Record<string, unknown>>>(`SELECT * FROM "ReturnStockInspection" WHERE id = $1`, [inspectionId])
  const inspection = rows[0]
  if (!inspection) throw new Error("Inspection not found")
  if (inspection.conditionStatus !== "unopened") {
    throw new Error("Only unopened eligible returns can go back to available stock")
  }
  if (inspection.disposition === "available") return inspection
  const lotId = inspection.lotId ? String(inspection.lotId) : null
  if (!lotId) throw new Error("Returned batch could not be identified")
  await pgQuery(
    `
      UPDATE "InventoryStockLot"
      SET "qtySold" = GREATEST("qtySold" - $2, 0),
          "qtyAvailable" = "qtyAvailable" + $2,
          "updatedAt" = now()
      WHERE id = $1
    `,
    [lotId, Number(inspection.quantity)],
  )
  await pgQuery(
    `
      INSERT INTO "InventoryMovement" (id, "lotId", "movementType", quantity, "referenceType", "referenceId", notes, "productId", "variantId", "actorId", "occurredAt", "createdAt")
      VALUES ($1,$2,'returned',$3,'return_inspection',$4,'Returned stock approved back to available inventory',$5,$6,$7,now(),now())
    `,
    [randomUUID(), lotId, inspection.quantity, inspectionId, inspection.productId, inspection.variantId ?? null, actorId ?? null],
  )
  await pgQuery(`UPDATE "ReturnStockInspection" SET disposition = 'available', "updatedAt" = now() WHERE id = $1`, [inspectionId])
  await syncCatalogAvailability(String(inspection.productId))
  return { id: inspectionId, disposition: "available" }
}

export const listReturnInspections = async () => {
  return pgQuery(
    `
      SELECT i.*, p.name as "productName", l."batchNo"
      FROM "ReturnStockInspection" i
      LEFT JOIN "Product" p ON p.id = i."productId"
      LEFT JOIN "InventoryStockLot" l ON l.id = i."lotId"
      ORDER BY i."createdAt" DESC
      LIMIT 200
    `,
  )
}

export const requestBackInStock = async (input: {
  productId: string
  variantId?: string | null
  email: string
  userId?: string | null
}) => {
  const email = input.email.trim().toLowerCase()
  if (!email || !email.includes("@")) throw new Error("A valid email is required")
  const existing = await pgQuery<Array<{ id: string }>>(
    `
      SELECT id FROM "BackInStockRequest"
      WHERE "productId" = $1
        AND COALESCE("variantId", '') = COALESCE($2, '')
        AND lower(email) = $3
        AND status = 'open'
      LIMIT 1
    `,
    [input.productId, input.variantId ?? null, email],
  )
  if (existing[0]) return { id: existing[0].id, status: "open", duplicate: true }
  const id = randomUUID()
  await pgQuery(
    `
      INSERT INTO "BackInStockRequest" (id, "productId", "variantId", email, "userId", status, "createdAt")
      VALUES ($1,$2,$3,$4,$5,'open',now())
    `,
    [id, input.productId, input.variantId ?? null, email, input.userId ?? null],
  )
  return { id, status: "open", duplicate: false }
}

export { adjustBatchStock }

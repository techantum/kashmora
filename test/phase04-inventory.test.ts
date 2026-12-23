import test from "node:test"
import assert from "node:assert/strict"
import { randomUUID } from "crypto"
import { allocateFefo, isBatchEligibleForSale, isBatchExpired } from "../src/server/modules/inventory/inventory.fefo"
import type { BatchRecord } from "../src/server/modules/inventory/inventory.types"
import {
  commitReservationForOrder,
  createBatch,
  getSellableQuantity,
  releaseReservationForOrder,
  reserveStockForOrder,
  updateBatch,
  verifyBatch,
} from "../src/server/modules/inventory/inventory.service"
import { approveReturnedStock, inspectReturnedStock } from "../src/server/modules/inventory/inventory.returns"
import { pgQuery } from "../src/server/db/pg"

const settings = { minRemainingShelfLifeDays: 30 }

const batch = (overrides: Partial<BatchRecord>): BatchRecord => ({
  id: overrides.id ?? randomUUID(),
  productId: "p1",
  variantId: null,
  warehouseId: "warehouse-default",
  sku: "SKU",
  batchNo: overrides.batchNo ?? "B1",
  supplier: null,
  purchaseReference: null,
  mfgDate: null,
  expiryDate: overrides.expiryDate ?? null,
  receivedAt: overrides.receivedAt ?? "2026-01-01",
  qtyReceived: 10,
  qtyAvailable: overrides.qtyAvailable ?? 10,
  qtyReserved: 0,
  qtySold: 0,
  qtyDamaged: 0,
  qtyQuarantined: 0,
  qtyWrittenOff: 0,
  costPerUnit: 10,
  status: overrides.status ?? "available",
  remarks: null,
  storageLocation: null,
  needsVerification: overrides.needsVerification ?? false,
  isNonExpiring: overrides.isNonExpiring ?? false,
  recalled: overrides.recalled ?? false,
})

test("FEFO allocates the earliest eligible expiring batch and can split quantity", () => {
  const now = new Date("2026-06-01")
  const result = allocateFefo(
    [
      batch({ id: "late", batchNo: "LATE", expiryDate: "2026-12-01", qtyAvailable: 5 }),
      batch({ id: "early", batchNo: "EARLY", expiryDate: "2026-08-01", qtyAvailable: 3 }),
      batch({ id: "expired", batchNo: "OLD", expiryDate: "2026-05-01", qtyAvailable: 9 }),
    ],
    6,
    settings,
    30,
    now,
  )
  assert.equal(result.isFull, true)
  assert.deepEqual(result.allocations.map((row) => [row.lotId, row.quantity]), [["early", 3], ["late", 3]])
})

test("expired, recalled, damaged and short-shelf-life batches are not sellable", () => {
  const now = new Date("2026-06-01")
  assert.equal(isBatchExpired(batch({ expiryDate: "2026-05-01" }), now), true)
  assert.equal(isBatchEligibleForSale(batch({ expiryDate: "2026-05-01" }), settings, 30, now), false)
  assert.equal(isBatchEligibleForSale(batch({ recalled: true, status: "recalled" }), settings, 30, now), false)
  assert.equal(isBatchEligibleForSale(batch({ status: "damaged" }), settings, 30, now), false)
  assert.equal(isBatchEligibleForSale(batch({ status: "quarantined" }), settings, 30, now), false)
  assert.equal(isBatchEligibleForSale(batch({ expiryDate: "2026-06-20" }), settings, 30, now), false)
  assert.equal(isBatchEligibleForSale(batch({ isNonExpiring: true, expiryDate: null }), settings, 30, now), true)
  assert.equal(isBatchEligibleForSale(batch({ expiryDate: null, needsVerification: true }), settings, 30, now), true)
})

test("non-expiring tools do not require an expiry date", () => {
  const result = allocateFefo(
    [batch({ isNonExpiring: true, expiryDate: null, qtyAvailable: 4 })],
    2,
    settings,
    30,
    new Date("2026-06-01"),
  )
  assert.equal(result.isFull, true)
  assert.equal(result.allocations[0]?.quantity, 2)
})

const createTestProduct = async () => {
  const id = randomUUID()
  const sku = `P4-${id.slice(0, 8)}`
  await pgQuery(
    `
      INSERT INTO "Product" (id, name, slug, sku, price, description, status, type, "totalStock", "stockStatus", "isActive", "requiresExpiry", "createdAt", "updatedAt")
      VALUES ($1,$2,$3,$4,199,'Phase 04 test product','draft','simple',0,'out_of_stock',true,true,now(),now())
    `,
    [id, `Phase 04 ${sku}`, `phase-04-${sku.toLowerCase()}`, sku],
  )
  return { id, sku }
}

test("batch inventory supports FEFO reservation, idempotent payment commit, cancellation and returns", async () => {
  const product = await createTestProduct()
  const orderIds: string[] = []
  try {
  const early = await createBatch({
    productId: product.id,
    batchNo: `EARLY-${product.sku}`,
    expiryDate: "2027-03-01",
    mfgDate: "2026-03-01",
    receivedQuantity: 3,
    purchasePrice: 40,
    supplier: "Lab A",
  })
  const late = await createBatch({
    productId: product.id,
    batchNo: `LATE-${product.sku}`,
    expiryDate: "2027-09-01",
    mfgDate: "2026-06-01",
    receivedQuantity: 5,
    purchasePrice: 42,
    supplier: "Lab B",
  })
  await updateBatch(early.id, { expiryDate: "2027-03-01", mfgDate: "2026-03-01" })

  assert.equal(await getSellableQuantity(product.id), 8)

  const orderId = randomUUID()
  const first = await reserveStockForOrder(orderId, [{ productId: product.id, quantity: 4 }])
  const retry = await reserveStockForOrder(orderId, [{ productId: product.id, quantity: 4 }])
  assert.equal(first.duplicate, false)
  assert.equal(retry.duplicate, true)
  assert.equal(await getSellableQuantity(product.id), 4)

  const allocations = await pgQuery<Array<{ lotId: string; quantity: number }>>(
    `SELECT "lotId", quantity FROM "OrderBatchAllocation" WHERE "orderId" = $1 ORDER BY quantity DESC`,
    [orderId],
  )
  assert.equal(allocations.reduce((sum, row) => sum + Number(row.quantity), 0), 4)
  assert.equal(allocations.find((row) => row.lotId === early.id)?.quantity, 3)

  const committed = await commitReservationForOrder(orderId)
  const committedAgain = await commitReservationForOrder(orderId)
  assert.equal(committed.committed, true)
  assert.equal(committedAgain.duplicate, true)

  const sold = await pgQuery<Array<{ qtySold: number; qtyReserved: number }>>(
    `SELECT "qtySold", "qtyReserved" FROM "InventoryStockLot" WHERE id = $1`,
    [early.id],
  )
  assert.equal(Number(sold[0]?.qtySold), 3)
  assert.equal(Number(sold[0]?.qtyReserved), 0)

  await releaseReservationForOrder(orderId, "Cancelled after payment")
  await releaseReservationForOrder(orderId, "Duplicate cancel")
  assert.equal(await getSellableQuantity(product.id), 8)

  const failedOrder = randomUUID()
  await reserveStockForOrder(failedOrder, [{ productId: product.id, quantity: 2 }])
  await releaseReservationForOrder(failedOrder, "Payment failed")
  assert.equal(await getSellableQuantity(product.id), 8)

  const concurrentA = randomUUID()
  const concurrentB = randomUUID()
  const results = await Promise.allSettled([
    reserveStockForOrder(concurrentA, [{ productId: product.id, quantity: 6 }]),
    reserveStockForOrder(concurrentB, [{ productId: product.id, quantity: 6 }]),
  ])
  const fulfilled = results.filter((result) => result.status === "fulfilled")
  const rejected = results.filter((result) => result.status === "rejected")
  assert.equal(fulfilled.length, 1)
  assert.equal(rejected.length, 1)
  const winner = fulfilled[0].status === "fulfilled" ? (results[0].status === "fulfilled" ? concurrentA : concurrentB) : concurrentA
  await releaseReservationForOrder(results[0].status === "fulfilled" ? concurrentA : concurrentB, "Concurrent test cleanup")
  void winner
  void late

  const returnOrder = randomUUID()
  await reserveStockForOrder(returnOrder, [{ productId: product.id, quantity: 1 }])
  await commitReservationForOrder(returnOrder)
  const inspection = await inspectReturnedStock({
    orderId: returnOrder,
    productId: product.id,
    quantity: 1,
    conditionStatus: "unopened",
  })
  assert.equal(inspection.disposition, "pending_approval")
  await approveReturnedStock(inspection.id)
  assert.equal(await getSellableQuantity(product.id), 8)

  orderIds.push(orderId, failedOrder, concurrentA, concurrentB, returnOrder)
  } finally {
    await pgQuery(`DELETE FROM "OrderBatchAllocation" WHERE "productId" = $1`, [product.id])
    if (orderIds.length) {
      await pgQuery(`DELETE FROM "StockReservation" WHERE "orderId" = ANY($1::text[])`, [orderIds])
    }
    await pgQuery(`DELETE FROM "ReturnStockInspection" WHERE "productId" = $1`, [product.id])
    await pgQuery(`DELETE FROM "InventoryMovement" WHERE "productId" = $1`, [product.id])
    await pgQuery(`DELETE FROM "InventoryStockLot" WHERE "productId" = $1`, [product.id])
    await pgQuery(`DELETE FROM "Product" WHERE id = $1`, [product.id])
  }
})

test("migrated opening batches keep unknown dates empty", async () => {
  const rows = await pgQuery<Array<{ needsVerification: boolean; mfgDate: string | null; expiryDate: string | null }>>(
    `SELECT "needsVerification", "mfgDate", "expiryDate" FROM "InventoryStockLot" WHERE id LIKE 'mig-%' LIMIT 5`,
  )
  assert.ok(rows.length > 0)
  for (const row of rows) {
    assert.equal(row.mfgDate, null)
    assert.equal(row.expiryDate, null)
  }
})

test("admin can verify an opening batch without inventing dates", async () => {
  const product = await createTestProduct()
  const lotId = randomUUID()
  try {
    await pgQuery(
      `
        INSERT INTO "InventoryStockLot" (
          id, "productId", "warehouseId", sku, "batchNo", "receivedAt",
          "qtyReceived", "qtyAvailable", "qtyReserved", "qtySold", "qtyDamaged", "qtyQuarantined", "qtyWrittenOff",
          status, remarks, "needsVerification", "isNonExpiring", recalled, "createdAt", "updatedAt"
        ) VALUES (
          $1,$2,'warehouse-default',$3,$4,now(),
          5,5,0,0,0,0,0,
          'pending_verification','Opening stock needs verification',true,false,false,now(),now()
        )
      `,
      [lotId, product.id, product.sku, `UNVERIFIED-${product.sku}`],
    )
    const verified = await verifyBatch(lotId, null)
    assert.equal(verified.needsVerification, false)
    assert.equal(verified.mfgDate, null)
    assert.equal(verified.expiryDate, null)
    assert.equal(verified.status, "available")
    assert.equal(verified.batchNo, `OPENING-${product.sku}`)
  } finally {
    await pgQuery(`DELETE FROM "InventoryMovement" WHERE "productId" = $1`, [product.id])
    await pgQuery(`DELETE FROM "InventoryStockLot" WHERE "productId" = $1`, [product.id])
    await pgQuery(`DELETE FROM "Product" WHERE id = $1`, [product.id])
  }
})

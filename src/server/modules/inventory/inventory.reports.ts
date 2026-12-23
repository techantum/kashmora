import { pgQuery } from "@/src/server/db/pg"
import { isBatchExpired, isBatchNearExpiry } from "./inventory.fefo"
import { getInventorySettings, listBatches } from "./inventory.service"

export const inventoryReports = async () => {
  const settings = await getInventorySettings()
  const batches = await listBatches()
  const adjustments = await pgQuery(
    `SELECT a.*, p.name as "productName", l."batchNo" FROM "StockAdjustmentAudit" a LEFT JOIN "Product" p ON p.id = a."productId" LEFT JOIN "InventoryStockLot" l ON l.id = a."lotId" ORDER BY a."createdAt" DESC LIMIT 500`,
  )
  const recalls = await pgQuery(
    `SELECT r.*, p.name as "productName" FROM "ProductRecall" r LEFT JOIN "Product" p ON p.id = r."productId" ORDER BY r."createdAt" DESC LIMIT 200`,
  )

  const batchWiseStock = batches.map((batch) => ({
    batchNo: batch.batchNo,
    productName: batch.productName,
    variantName: batch.variantName,
    sku: batch.sku,
    available: batch.qtyAvailable,
    reserved: batch.qtyReserved,
    sold: batch.qtySold,
    damaged: batch.qtyDamaged,
    quarantined: batch.qtyQuarantined,
    writtenOff: batch.qtyWrittenOff,
    expiryDate: batch.expiryDate,
    status: batch.status,
    supplier: batch.supplier,
  }))

  const valuation = batches.reduce(
    (sum, batch) => {
      const qty = batch.qtyAvailable + batch.qtyReserved + batch.qtyQuarantined
      const value = qty * Number(batch.costPerUnit ?? 0)
      return { quantity: sum.quantity + qty, value: sum.value + value }
    },
    { quantity: 0, value: 0 },
  )

  const supplierWise = Object.values(
    batches.reduce<Record<string, { supplier: string; quantity: number; value: number }>>((acc, batch) => {
      const supplier = batch.supplier || "Unknown supplier"
      const qty = batch.qtyAvailable + batch.qtyReserved
      acc[supplier] ??= { supplier, quantity: 0, value: 0 }
      acc[supplier].quantity += qty
      acc[supplier].value += qty * Number(batch.costPerUnit ?? 0)
      return acc
    }, {}),
  )

  return {
    batchWiseStock,
    inventoryValuation: {
      ...valuation,
      batches: batches.map((batch) => ({
        batchNo: batch.batchNo,
        productName: batch.productName,
        quantity: batch.qtyAvailable + batch.qtyReserved + batch.qtyQuarantined,
        purchasePrice: batch.costPerUnit,
        value: (batch.qtyAvailable + batch.qtyReserved + batch.qtyQuarantined) * Number(batch.costPerUnit ?? 0),
      })),
    },
    nearExpiry: batches.filter((batch) => isBatchNearExpiry(batch, settings.nearExpiryDays)),
    expired: batches.filter((batch) => batch.status === "expired" || isBatchExpired(batch)),
    damaged: batches.filter((batch) => batch.qtyDamaged > 0),
    adjustments,
    wastage: batches
      .filter((batch) => batch.qtyWrittenOff > 0 || batch.qtyDamaged > 0)
      .map((batch) => ({
        batchNo: batch.batchNo,
        productName: batch.productName,
        damaged: batch.qtyDamaged,
        writtenOff: batch.qtyWrittenOff,
        wastage: batch.qtyDamaged + batch.qtyWrittenOff,
      })),
    supplierWise,
    recalls,
  }
}

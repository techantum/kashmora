import { randomUUID } from "crypto"
import type { PoolClient } from "pg"
import { pgQuery, pgTx } from "@/src/server/db/pg"
import { allocateFefo, deriveBatchStatus, isBatchEligibleForSale, isBatchExpired, isBatchNearExpiry } from "./inventory.fefo"
import type { AllocationLine, AvailabilitySnapshot, BatchRecord, InventorySettings } from "./inventory.types"

const DEFAULT_WAREHOUSE_ID = "warehouse-default"

const num = (value: unknown, fallback = 0) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

const text = (value: unknown) => {
  const next = String(value ?? "").trim()
  return next || null
}

const asIsoDate = (value: unknown) => {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(String(value))
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

let settingsCache: { at: number; value: InventorySettings } | null = null

export const getInventorySettings = async (): Promise<InventorySettings> => {
  if (settingsCache && Date.now() - settingsCache.at < 15_000) return settingsCache.value
  const rows = await pgQuery<InventorySettings[]>(
    `SELECT "minRemainingShelfLifeDays", "nearExpiryDays", "reservationTtlMinutes", "lowStockDefault" FROM "InventorySetting" WHERE id = 'default' LIMIT 1`,
  )
  const value = {
    minRemainingShelfLifeDays: num(rows[0]?.minRemainingShelfLifeDays, 30),
    nearExpiryDays: num(rows[0]?.nearExpiryDays, 60),
    reservationTtlMinutes: num(rows[0]?.reservationTtlMinutes, 30),
    lowStockDefault: num(rows[0]?.lowStockDefault, 5),
  }
  settingsCache = { at: Date.now(), value }
  return value
}

export const updateInventorySettings = async (input: Partial<InventorySettings>) => {
  const current = await getInventorySettings()
  const next = {
    minRemainingShelfLifeDays: input.minRemainingShelfLifeDays ?? current.minRemainingShelfLifeDays,
    nearExpiryDays: input.nearExpiryDays ?? current.nearExpiryDays,
    reservationTtlMinutes: input.reservationTtlMinutes ?? current.reservationTtlMinutes,
    lowStockDefault: input.lowStockDefault ?? current.lowStockDefault,
  }
  await pgQuery(
    `
      INSERT INTO "InventorySetting" (id, "minRemainingShelfLifeDays", "nearExpiryDays", "reservationTtlMinutes", "lowStockDefault", "updatedAt")
      VALUES ('default', $1, $2, $3, $4, now())
      ON CONFLICT (id) DO UPDATE SET
        "minRemainingShelfLifeDays" = EXCLUDED."minRemainingShelfLifeDays",
        "nearExpiryDays" = EXCLUDED."nearExpiryDays",
        "reservationTtlMinutes" = EXCLUDED."reservationTtlMinutes",
        "lowStockDefault" = EXCLUDED."lowStockDefault",
        "updatedAt" = now()
    `,
    [next.minRemainingShelfLifeDays, next.nearExpiryDays, next.reservationTtlMinutes, next.lowStockDefault],
  )
  settingsCache = null
  await refreshAllBatchStatuses()
  return next
}

const mapBatch = (row: Record<string, unknown>): BatchRecord => ({
  id: String(row.id),
  productId: String(row.productId),
  variantId: text(row.variantId),
  warehouseId: String(row.warehouseId ?? DEFAULT_WAREHOUSE_ID),
  sku: text(row.sku),
  batchNo: String(row.batchNo ?? ""),
  supplier: text(row.supplier),
  purchaseReference: text(row.purchaseReference),
  mfgDate: (row.mfgDate as string | Date | null) ?? null,
  expiryDate: (row.expiryDate as string | Date | null) ?? null,
  receivedAt: (row.receivedAt as string | Date) ?? new Date().toISOString(),
  qtyReceived: num(row.qtyReceived),
  qtyAvailable: num(row.qtyAvailable),
  qtyReserved: num(row.qtyReserved),
  qtySold: num(row.qtySold),
  qtyDamaged: num(row.qtyDamaged),
  qtyQuarantined: num(row.qtyQuarantined),
  qtyWrittenOff: num(row.qtyWrittenOff),
  costPerUnit: row.costPerUnit == null ? null : num(row.costPerUnit),
  status: String(row.status ?? "available"),
  remarks: text(row.remarks),
  storageLocation: text(row.storageLocation),
  needsVerification: Boolean(row.needsVerification),
  isNonExpiring: Boolean(row.isNonExpiring),
  recalled: Boolean(row.recalled),
  productName: text(row.productName) ?? undefined,
  variantName: text(row.variantName),
  warehouseName: text(row.warehouseName),
})

const batchSelect = `
  SELECT
    l.*,
    p.name as "productName",
    v.name as "variantName",
    w.name as "warehouseName"
  FROM "InventoryStockLot" l
  INNER JOIN "Product" p ON p.id = l."productId"
  LEFT JOIN "ProductVariant" v ON v.id = l."variantId"
  LEFT JOIN "Warehouse" w ON w.id = l."warehouseId"
`

export const listBatches = async (filters?: {
  productId?: string
  variantId?: string
  status?: string
  q?: string
}) => {
  const values: unknown[] = []
  const where: string[] = []
  if (filters?.productId) {
    values.push(filters.productId)
    where.push(`l."productId" = $${values.length}`)
  }
  if (filters?.variantId) {
    values.push(filters.variantId)
    where.push(`l."variantId" = $${values.length}`)
  }
  if (filters?.status) {
    values.push(filters.status)
    where.push(`l.status = $${values.length}`)
  }
  if (filters?.q) {
    values.push(`%${filters.q}%`)
    where.push(`(p.name ILIKE $${values.length} OR l."batchNo" ILIKE $${values.length} OR COALESCE(l.sku, '') ILIKE $${values.length})`)
  }
  const rows = await pgQuery<Array<Record<string, unknown>>>(
    `${batchSelect} ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY l."expiryDate" ASC NULLS LAST, l."receivedAt" ASC LIMIT 1000`,
    values,
  )
  return rows.map(mapBatch)
}

const loadProductPolicy = async (client: PoolClient | null, productId: string, variantId?: string | null) => {
  const query = client ? client.query.bind(client) : ((sql: string, values?: unknown[]) => pgQuery(sql, values).then((rows) => ({ rows })))
  const product = await query(
    `SELECT id, sku, "shelfLife", "requiresExpiry", "minRemainingShelfLifeDays", "nearExpiryDays", "lowStockThreshold", "showLowStock", "totalStock" FROM "Product" WHERE id = $1`,
    [productId],
  )
  const variant = variantId
    ? await query(`SELECT id, sku, stock, "lowStockThreshold", "requiresExpiry" FROM "ProductVariant" WHERE id = $1`, [variantId])
    : { rows: [] }
  return {
    product: product.rows[0] as Record<string, unknown> | undefined,
    variant: variant.rows[0] as Record<string, unknown> | undefined,
  }
}

const writeMovement = async (
  client: PoolClient,
  input: {
    lotId: string
    movementType: string
    quantity: number
    referenceType?: string | null
    referenceId?: string | null
    notes?: string | null
    productId?: string | null
    variantId?: string | null
    actorId?: string | null
    previousAvailable?: number | null
    nextAvailable?: number | null
  },
) => {
  await client.query(
    `
      INSERT INTO "InventoryMovement" (
        id, "lotId", "movementType", quantity, "referenceType", "referenceId", notes,
        "productId", "variantId", "actorId", "previousAvailable", "nextAvailable", "occurredAt", "createdAt"
      ) VALUES ($1,$2,$3::"InventoryMovementType",$4,$5,$6,$7,$8,$9,$10,$11,$12,now(),now())
    `,
    [
      randomUUID(),
      input.lotId,
      input.movementType,
      input.quantity,
      input.referenceType ?? null,
      input.referenceId ?? null,
      input.notes ?? null,
      input.productId ?? null,
      input.variantId ?? null,
      input.actorId ?? null,
      input.previousAvailable ?? null,
      input.nextAvailable ?? null,
    ],
  )
}

export const syncCatalogAvailability = async (productId: string, client?: PoolClient) => {
  const run = client ? client.query.bind(client) : ((sql: string, values?: unknown[]) => pgQuery(sql, values).then((rows) => ({ rows })))
  const settings = await getInventorySettings()
  const policy = await loadProductPolicy(client ?? null, productId)
  const lots = (
    (await run(`SELECT * FROM "InventoryStockLot" WHERE "productId" = $1`, [productId])).rows as Array<Record<string, unknown>>
  ).map((row) => mapBatch(row))
  const variants = (await run(`SELECT id, "lowStockThreshold" FROM "ProductVariant" WHERE "productId" = $1`, [productId])).rows as Array<{
    id: string
    lowStockThreshold: number | null
  }>

  const eligibleQty = (variantId: string | null) =>
    lots
      .filter((lot) => (variantId ? lot.variantId === variantId : !lot.variantId || variants.length === 0))
      .filter((lot) =>
        isBatchEligibleForSale(
          lot,
          settings,
          policy.product?.minRemainingShelfLifeDays == null ? null : num(policy.product.minRemainingShelfLifeDays),
        ),
      )
      .reduce((sum, lot) => sum + lot.qtyAvailable, 0)

  if (variants.length) {
    let total = 0
    for (const variant of variants) {
      const available = eligibleQty(variant.id)
      total += available
      await run(`UPDATE "ProductVariant" SET stock = $2, "updatedAt" = now() WHERE id = $1`, [variant.id, available])
    }
    await run(
      `UPDATE "Product" SET "totalStock" = $2, "stockStatus" = $3, "updatedAt" = now() WHERE id = $1`,
      [productId, total, total > 0 ? "in_stock" : "out_of_stock"],
    )
    return total
  }

  const available = lots
    .filter((lot) =>
      isBatchEligibleForSale(
        lot,
        settings,
        policy.product?.minRemainingShelfLifeDays == null ? null : num(policy.product.minRemainingShelfLifeDays),
      ),
    )
    .reduce((sum, lot) => sum + lot.qtyAvailable, 0)
  await run(
    `UPDATE "Product" SET "totalStock" = $2, "stockStatus" = $3, "updatedAt" = now() WHERE id = $1`,
    [productId, available, available > 0 ? "in_stock" : "out_of_stock"],
  )
  return available
}

const refreshLotStatus = async (client: PoolClient, lotId: string) => {
  const settings = await getInventorySettings()
  const rows = await client.query(`SELECT * FROM "InventoryStockLot" WHERE id = $1 FOR UPDATE`, [lotId])
  const lot = rows.rows[0]
  if (!lot) return
  const status = deriveBatchStatus(mapBatch(lot), settings.nearExpiryDays)
  await client.query(`UPDATE "InventoryStockLot" SET status = $2, "updatedAt" = now() WHERE id = $1`, [lotId, status])
}

export const refreshAllBatchStatuses = async () => {
  const settings = await getInventorySettings()
  const lots = await pgQuery<Array<Record<string, unknown>>>(`SELECT * FROM "InventoryStockLot"`)
  for (const row of lots) {
    const batch = mapBatch(row)
    const status = deriveBatchStatus(batch, settings.nearExpiryDays)
    if (status !== batch.status) {
      await pgQuery(`UPDATE "InventoryStockLot" SET status = $2, "updatedAt" = now() WHERE id = $1`, [batch.id, status])
    }
  }
  const productIds = [...new Set(lots.map((row) => String(row.productId)))]
  for (const productId of productIds) await syncCatalogAvailability(productId)
}

export const createBatch = async (input: {
  productId: string
  variantId?: string | null
  warehouseId?: string | null
  sku?: string | null
  batchNo: string
  supplier?: string | null
  purchaseReference?: string | null
  mfgDate?: string | null
  expiryDate?: string | null
  receivedAt?: string | null
  receivedQuantity: number
  purchasePrice?: number | null
  storageLocation?: string | null
  remarks?: string | null
  isNonExpiring?: boolean
  actorId?: string | null
}) => {
  if (!input.batchNo.trim()) throw new Error("Batch number is required")
  if (!Number.isInteger(input.receivedQuantity) || input.receivedQuantity <= 0) {
    throw new Error("Received quantity must be a positive integer")
  }
  const policy = await loadProductPolicy(null, input.productId, input.variantId)
  if (!policy.product) throw new Error("Product not found")
  const requiresExpiry = input.variantId
    ? policy.variant?.requiresExpiry ?? policy.product.requiresExpiry
    : policy.product.requiresExpiry
  const isNonExpiring = Boolean(input.isNonExpiring) || requiresExpiry === false
  if (!isNonExpiring && !input.expiryDate) {
    throw new Error("Expiry date is required for this product")
  }
  if (input.mfgDate && input.expiryDate && new Date(input.mfgDate) > new Date(input.expiryDate)) {
    throw new Error("Manufacturing date cannot be after expiry date")
  }

  return pgTx(async (client) => {
    const lotId = randomUUID()
    const sku = text(input.sku) ?? text(policy.variant?.sku) ?? text(policy.product?.sku)
    const inserted = await client.query(
      `
        INSERT INTO "InventoryStockLot" (
          id, "productId", "variantId", "warehouseId", sku, "batchNo", supplier, "purchaseReference",
          "mfgDate", "expiryDate", "receivedAt", "qtyReceived", "qtyAvailable", "qtyReserved",
          "qtySold", "qtyDamaged", "qtyQuarantined", "qtyWrittenOff", "costPerUnit", status, remarks,
          "storageLocation", "needsVerification", "isNonExpiring", recalled, "createdAt", "updatedAt"
        ) VALUES (
          $1,$2,$3,$4,$5,$6,$7,$8,$9::timestamptz,$10::timestamptz,COALESCE($11::timestamptz, now()),$12,$12,0,0,0,0,0,$13,'available',$14,$15,false,$16,false,now(),now()
        )
        RETURNING *
      `,
      [
        lotId,
        input.productId,
        input.variantId ?? null,
        input.warehouseId || DEFAULT_WAREHOUSE_ID,
        sku,
        input.batchNo.trim(),
        text(input.supplier),
        text(input.purchaseReference),
        asIsoDate(input.mfgDate),
        isNonExpiring ? null : asIsoDate(input.expiryDate),
        asIsoDate(input.receivedAt),
        input.receivedQuantity,
        input.purchasePrice ?? null,
        text(input.remarks),
        text(input.storageLocation),
        isNonExpiring,
      ],
    )
    await writeMovement(client, {
      lotId,
      movementType: "in",
      quantity: input.receivedQuantity,
      referenceType: "stock_inward",
      referenceId: lotId,
      notes: text(input.remarks) ?? "Stock inward",
      productId: input.productId,
      variantId: input.variantId ?? null,
      actorId: input.actorId ?? null,
      previousAvailable: 0,
      nextAvailable: input.receivedQuantity,
    })
    await refreshLotStatus(client, lotId)
    await syncCatalogAvailability(input.productId, client)
    return mapBatch(inserted.rows[0])
  })
}

export const updateBatch = async (
  lotId: string,
  input: Partial<{
    supplier: string | null
    purchaseReference: string | null
    mfgDate: string | null
    expiryDate: string | null
    storageLocation: string | null
    remarks: string | null
    purchasePrice: number | null
    isNonExpiring: boolean
    sku: string | null
  }>,
  actorId?: string | null,
) => {
  return pgTx(async (client) => {
    const current = await client.query(`SELECT * FROM "InventoryStockLot" WHERE id = $1 FOR UPDATE`, [lotId])
    const lot = current.rows[0]
    if (!lot) throw new Error("Batch not found")
    const isNonExpiring = input.isNonExpiring ?? Boolean(lot.isNonExpiring)
    const expiryDate = isNonExpiring ? null : input.expiryDate === undefined ? lot.expiryDate : asIsoDate(input.expiryDate)
    const mfgDate = input.mfgDate === undefined ? lot.mfgDate : asIsoDate(input.mfgDate)
    if (mfgDate && expiryDate && new Date(mfgDate) > new Date(expiryDate)) {
      throw new Error("Manufacturing date cannot be after expiry date")
    }
    const updated = await client.query(
      `
        UPDATE "InventoryStockLot"
        SET supplier = COALESCE($2, supplier),
            "purchaseReference" = COALESCE($3, "purchaseReference"),
            "mfgDate" = $4::timestamptz,
            "expiryDate" = $5::timestamptz,
            "storageLocation" = COALESCE($6, "storageLocation"),
            remarks = COALESCE($7, remarks),
            "costPerUnit" = COALESCE($8, "costPerUnit"),
            "isNonExpiring" = $9,
            sku = COALESCE($10, sku),
            "needsVerification" = CASE WHEN $9 OR $5::timestamptz IS NOT NULL THEN false ELSE "needsVerification" END,
            "verifiedAt" = CASE WHEN $9 OR $5::timestamptz IS NOT NULL THEN now() ELSE "verifiedAt" END,
            "verifiedById" = CASE WHEN $9 OR $5::timestamptz IS NOT NULL THEN $11 ELSE "verifiedById" END,
            "updatedAt" = now()
        WHERE id = $1
        RETURNING *
      `,
      [
        lotId,
        input.supplier === undefined ? null : text(input.supplier),
        input.purchaseReference === undefined ? null : text(input.purchaseReference),
        mfgDate,
        expiryDate,
        input.storageLocation === undefined ? null : text(input.storageLocation),
        input.remarks === undefined ? null : text(input.remarks),
        input.purchasePrice ?? null,
        isNonExpiring,
        input.sku === undefined ? null : text(input.sku),
        actorId ?? null,
      ],
    )
    await refreshLotStatus(client, lotId)
    await syncCatalogAvailability(String(lot.productId), client)
    return mapBatch(updated.rows[0])
  })
}

export const verifyBatch = async (
  lotId: string,
  actorId?: string | null,
  input?: Partial<{
    mfgDate: string | null
    expiryDate: string | null
    isNonExpiring: boolean
    remarks: string | null
  }>,
) => {
  return pgTx(async (client) => {
    const current = await client.query(`SELECT * FROM "InventoryStockLot" WHERE id = $1 FOR UPDATE`, [lotId])
    const lot = current.rows[0]
    if (!lot) throw new Error("Batch not found")
    const isNonExpiring = input?.isNonExpiring ?? Boolean(lot.isNonExpiring)
    const expiryDate = isNonExpiring ? null : input?.expiryDate === undefined ? lot.expiryDate : asIsoDate(input.expiryDate)
    const mfgDate = input?.mfgDate === undefined ? lot.mfgDate : asIsoDate(input.mfgDate)
    if (mfgDate && expiryDate && new Date(mfgDate) > new Date(expiryDate)) {
      throw new Error("Manufacturing date cannot be after expiry date")
    }
    const currentBatchNo = String(lot.batchNo ?? "")
    const nextBatchNo = currentBatchNo.startsWith("UNVERIFIED-")
      ? `OPENING-${currentBatchNo.slice("UNVERIFIED-".length)}`
      : currentBatchNo
    const nextRemarks =
      input?.remarks === undefined
        ? String(lot.remarks ?? "").includes("need admin verification") || String(lot.remarks ?? "").includes("Admin verification is required")
          ? "Opening stock verified by admin."
          : null
        : text(input.remarks)
    const updated = await client.query(
      `
        UPDATE "InventoryStockLot"
        SET "mfgDate" = $2::timestamptz,
            "expiryDate" = $3::timestamptz,
            "isNonExpiring" = $4,
            remarks = COALESCE($5, remarks),
            "batchNo" = $6,
            "needsVerification" = false,
            "verifiedAt" = now(),
            "verifiedById" = $7,
            "updatedAt" = now()
        WHERE id = $1
        RETURNING *
      `,
      [lotId, mfgDate, expiryDate, isNonExpiring, nextRemarks, nextBatchNo, actorId ?? null],
    )
    await refreshLotStatus(client, lotId)
    await syncCatalogAvailability(String(lot.productId), client)
    const refreshed = await client.query(`${batchSelect} WHERE l.id = $1`, [lotId])
    return mapBatch(refreshed.rows[0] ?? updated.rows[0])
  })
}

export const verifyAllUnverifiedBatches = async (actorId?: string | null) => {
  const rows = await pgQuery<Array<{ id: string }>>(
    `SELECT id FROM "InventoryStockLot" WHERE "needsVerification" = true ORDER BY "createdAt" ASC`,
  )
  const verified = []
  for (const row of rows) {
    verified.push(await verifyBatch(row.id, actorId))
  }
  return { verifiedCount: verified.length, batches: verified }
}

const mutateLotQuantity = async (
  client: PoolClient,
  lotId: string,
  apply: (lot: Record<string, unknown>) => {
    qtyAvailable: number
    qtyReserved?: number
    qtySold?: number
    qtyDamaged?: number
    qtyQuarantined?: number
    qtyWrittenOff?: number
    qtyReceived?: number
  },
) => {
  const current = await client.query(`SELECT * FROM "InventoryStockLot" WHERE id = $1 FOR UPDATE`, [lotId])
  const lot = current.rows[0] as Record<string, unknown> | undefined
  if (!lot) throw new Error("Batch not found")
  const next = apply(lot)
  if (next.qtyAvailable < 0) throw new Error("Insufficient available quantity in batch")
  await client.query(
    `
      UPDATE "InventoryStockLot"
      SET "qtyAvailable" = $2,
          "qtyReserved" = COALESCE($3, "qtyReserved"),
          "qtySold" = COALESCE($4, "qtySold"),
          "qtyDamaged" = COALESCE($5, "qtyDamaged"),
          "qtyQuarantined" = COALESCE($6, "qtyQuarantined"),
          "qtyWrittenOff" = COALESCE($7, "qtyWrittenOff"),
          "qtyReceived" = COALESCE($8, "qtyReceived"),
          "updatedAt" = now()
      WHERE id = $1
    `,
    [
      lotId,
      next.qtyAvailable,
      next.qtyReserved ?? null,
      next.qtySold ?? null,
      next.qtyDamaged ?? null,
      next.qtyQuarantined ?? null,
      next.qtyWrittenOff ?? null,
      next.qtyReceived ?? null,
    ],
  )
  await refreshLotStatus(client, lotId)
  return { before: lot, afterAvailable: next.qtyAvailable }
}

export const adjustBatchStock = async (input: {
  lotId: string
  quantityDelta: number
  reason: string
  actorId?: string | null
  adjustmentType?: string
}) => {
  if (!Number.isInteger(input.quantityDelta) || input.quantityDelta === 0) {
    throw new Error("Adjustment quantity must be a non-zero integer")
  }
  return pgTx(async (client) => {
    const result = await mutateLotQuantity(client, input.lotId, (lot) => ({
      qtyAvailable: num(lot.qtyAvailable) + input.quantityDelta,
      qtyReceived: input.quantityDelta > 0 ? num(lot.qtyReceived) + input.quantityDelta : num(lot.qtyReceived),
    }))
    await writeMovement(client, {
      lotId: input.lotId,
      movementType: "adjust",
      quantity: Math.abs(input.quantityDelta),
      referenceType: "stock_adjustment",
      referenceId: input.lotId,
      notes: input.reason,
      productId: String(result.before.productId),
      variantId: text(result.before.variantId),
      actorId: input.actorId ?? null,
      previousAvailable: num(result.before.qtyAvailable),
      nextAvailable: result.afterAvailable,
    })
    await client.query(
      `
        INSERT INTO "StockAdjustmentAudit" (
          id, "lotId", "productId", "variantId", "adjustmentType", quantity, "previousAvailable", "nextAvailable", reason, "actorId", "createdAt"
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,now())
      `,
      [
        randomUUID(),
        input.lotId,
        result.before.productId,
        result.before.variantId ?? null,
        input.adjustmentType ?? "adjust",
        input.quantityDelta,
        num(result.before.qtyAvailable),
        result.afterAvailable,
        input.reason,
        input.actorId ?? null,
      ],
    )
    await syncCatalogAvailability(String(result.before.productId), client)
    return { lotId: input.lotId, available: result.afterAvailable }
  })
}

export const moveStockOutward = async (input: {
  lotId: string
  quantity: number
  reason: string
  actorId?: string | null
}) => {
  if (!Number.isInteger(input.quantity) || input.quantity <= 0) throw new Error("Outward quantity must be positive")
  return pgTx(async (client) => {
    const result = await mutateLotQuantity(client, input.lotId, (lot) => ({
      qtyAvailable: num(lot.qtyAvailable) - input.quantity,
    }))
    await writeMovement(client, {
      lotId: input.lotId,
      movementType: "out",
      quantity: input.quantity,
      referenceType: "stock_outward",
      referenceId: input.lotId,
      notes: input.reason,
      productId: String(result.before.productId),
      variantId: text(result.before.variantId),
      actorId: input.actorId ?? null,
      previousAvailable: num(result.before.qtyAvailable),
      nextAvailable: result.afterAvailable,
    })
    await syncCatalogAvailability(String(result.before.productId), client)
    return { lotId: input.lotId, available: result.afterAvailable }
  })
}

export const markDamagedStock = async (input: { lotId: string; quantity: number; reason: string; actorId?: string | null }) => {
  if (!Number.isInteger(input.quantity) || input.quantity <= 0) throw new Error("Damaged quantity must be positive")
  return pgTx(async (client) => {
    const result = await mutateLotQuantity(client, input.lotId, (lot) => ({
      qtyAvailable: num(lot.qtyAvailable) - input.quantity,
      qtyDamaged: num(lot.qtyDamaged) + input.quantity,
    }))
    await writeMovement(client, {
      lotId: input.lotId,
      movementType: "damage",
      quantity: input.quantity,
      referenceType: "damaged",
      referenceId: input.lotId,
      notes: input.reason,
      productId: String(result.before.productId),
      variantId: text(result.before.variantId),
      actorId: input.actorId ?? null,
      previousAvailable: num(result.before.qtyAvailable),
      nextAvailable: result.afterAvailable,
    })
    await syncCatalogAvailability(String(result.before.productId), client)
    return { lotId: input.lotId, available: result.afterAvailable }
  })
}

export const quarantineStock = async (input: { lotId: string; quantity: number; reason: string; actorId?: string | null }) => {
  if (!Number.isInteger(input.quantity) || input.quantity <= 0) throw new Error("Quarantine quantity must be positive")
  return pgTx(async (client) => {
    const result = await mutateLotQuantity(client, input.lotId, (lot) => ({
      qtyAvailable: num(lot.qtyAvailable) - input.quantity,
      qtyQuarantined: num(lot.qtyQuarantined) + input.quantity,
    }))
    await writeMovement(client, {
      lotId: input.lotId,
      movementType: "quarantine",
      quantity: input.quantity,
      referenceType: "quarantine",
      referenceId: input.lotId,
      notes: input.reason,
      productId: String(result.before.productId),
      variantId: text(result.before.variantId),
      actorId: input.actorId ?? null,
      previousAvailable: num(result.before.qtyAvailable),
      nextAvailable: result.afterAvailable,
    })
    await syncCatalogAvailability(String(result.before.productId), client)
    return { lotId: input.lotId, available: result.afterAvailable }
  })
}

export const writeOffExpiredStock = async (input: { lotId: string; quantity?: number; reason?: string; actorId?: string | null }) => {
  return pgTx(async (client) => {
    const current = await client.query(`SELECT * FROM "InventoryStockLot" WHERE id = $1 FOR UPDATE`, [input.lotId])
    const lot = current.rows[0]
    if (!lot) throw new Error("Batch not found")
    if (!isBatchExpired(mapBatch(lot)) && lot.status !== "expired") {
      throw new Error("Only expired stock can be written off with this action")
    }
    const quantity = input.quantity ?? num(lot.qtyAvailable)
    if (quantity <= 0) throw new Error("No expired quantity available to write off")
    const result = await mutateLotQuantity(client, input.lotId, (row) => ({
      qtyAvailable: num(row.qtyAvailable) - quantity,
      qtyWrittenOff: num(row.qtyWrittenOff) + quantity,
    }))
    await writeMovement(client, {
      lotId: input.lotId,
      movementType: "writeoff",
      quantity,
      referenceType: "expired_writeoff",
      referenceId: input.lotId,
      notes: input.reason ?? "Expired stock write-off",
      productId: String(result.before.productId),
      variantId: text(result.before.variantId),
      actorId: input.actorId ?? null,
      previousAvailable: num(result.before.qtyAvailable),
      nextAvailable: result.afterAvailable,
    })
    await syncCatalogAvailability(String(result.before.productId), client)
    return { lotId: input.lotId, writtenOff: quantity }
  })
}

const lockEligibleLots = async (client: PoolClient, productId: string, variantId?: string | null) => {
  const rows = await client.query(
    `
      SELECT * FROM "InventoryStockLot"
      WHERE "productId" = $1
        AND (
          ($2::text IS NULL AND "variantId" IS NULL)
          OR "variantId" = $2
          OR ($2::text IS NULL AND NOT EXISTS (SELECT 1 FROM "ProductVariant" v WHERE v."productId" = $1))
        )
      ORDER BY "expiryDate" ASC NULLS LAST, "receivedAt" ASC
      FOR UPDATE
    `,
    [productId, variantId ?? null],
  )
  return rows.rows.map((row) => mapBatch(row))
}

export const previewFefoAllocation = async (input: { productId: string; variantId?: string | null; quantity: number }) => {
  const settings = await getInventorySettings()
  const policy = await loadProductPolicy(null, input.productId, input.variantId)
  const lots = await listBatches({ productId: input.productId, variantId: input.variantId ?? undefined })
  const scoped = lots.filter((lot) => (input.variantId ? lot.variantId === input.variantId : true))
  return allocateFefo(
    scoped,
    input.quantity,
    settings,
    policy.product?.minRemainingShelfLifeDays == null ? null : num(policy.product.minRemainingShelfLifeDays),
  )
}

export const getSellableQuantity = async (productId: string, variantId?: string | null) => {
  const preview = await previewFefoAllocation({ productId, variantId, quantity: Number.MAX_SAFE_INTEGER })
  const settings = await getInventorySettings()
  const policy = await loadProductPolicy(null, productId, variantId)
  const lots = await listBatches({ productId, variantId: variantId ?? undefined })
  return lots
    .filter((lot) => (variantId ? lot.variantId === variantId : true))
    .filter((lot) =>
      isBatchEligibleForSale(
        lot,
        settings,
        policy.product?.minRemainingShelfLifeDays == null ? null : num(policy.product.minRemainingShelfLifeDays),
      ),
    )
    .reduce((sum, lot) => sum + lot.qtyAvailable, 0) || preview.fulfilledQty
}

export const reserveStockForOrder = async (orderId: string, lines: AllocationLine[]) => {
  await expireReservations()
  const existing = await pgQuery<Array<{ id: string; status: string }>>(
    `SELECT id, status FROM "StockReservation" WHERE "orderId" = $1 LIMIT 1`,
    [orderId],
  )
  if (existing[0] && existing[0].status !== "released") {
    return { reservationId: existing[0].id, duplicate: true, status: existing[0].status }
  }

  const settings = await getInventorySettings()
  return pgTx(async (client) => {
    const again = await client.query(`SELECT id, status FROM "StockReservation" WHERE "orderId" = $1 FOR UPDATE`, [orderId])
    if (again.rows[0] && again.rows[0].status !== "released") {
      return { reservationId: again.rows[0].id, duplicate: true, status: again.rows[0].status }
    }

    const reservationId = again.rows[0]?.id ?? randomUUID()
    const expiresAt = new Date(Date.now() + settings.reservationTtlMinutes * 60_000).toISOString()
    if (again.rows[0]) {
      await client.query(
        `UPDATE "StockReservation" SET status = 'reserved', "expiresAt" = $2, "releasedAt" = NULL, "committedAt" = NULL, "updatedAt" = now() WHERE id = $1`,
        [reservationId, expiresAt],
      )
    } else {
      await client.query(
        `
          INSERT INTO "StockReservation" (id, "orderId", status, "expiresAt", "idempotencyKey", "createdAt", "updatedAt")
          VALUES ($1,$2,'reserved',$3,$2,now(),now())
        `,
        [reservationId, orderId, expiresAt],
      )
    }

    for (const line of lines) {
      const policy = await loadProductPolicy(client, line.productId, line.variantId)
      const lots = await lockEligibleLots(client, line.productId, line.variantId)
      const plan = allocateFefo(
        lots,
        line.quantity,
        settings,
        policy.product?.minRemainingShelfLifeDays == null ? null : num(policy.product.minRemainingShelfLifeDays),
      )
      if (!plan.isFull) throw new Error("Insufficient eligible batch inventory to reserve order")
      for (const allocation of plan.allocations) {
        const lot = lots.find((item) => item.id === allocation.lotId)
        if (!lot) throw new Error("Allocated batch missing")
        const updated = await client.query(
          `
            UPDATE "InventoryStockLot"
            SET "qtyAvailable" = "qtyAvailable" - $2,
                "qtyReserved" = "qtyReserved" + $2,
                "updatedAt" = now()
            WHERE id = $1 AND "qtyAvailable" >= $2
            RETURNING *
          `,
          [allocation.lotId, allocation.quantity],
        )
        if (!updated.rows[0]) throw new Error("Concurrent stock update prevented reservation")
        await client.query(
          `
            INSERT INTO "OrderBatchAllocation" (
              id, "orderId", "orderItemId", "productId", "variantId", "lotId", quantity, status, "createdAt", "updatedAt"
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,'reserved',now(),now())
          `,
          [randomUUID(), orderId, line.orderItemId ?? null, line.productId, line.variantId ?? null, allocation.lotId, allocation.quantity],
        )
        await writeMovement(client, {
          lotId: allocation.lotId,
          movementType: "reserve",
          quantity: allocation.quantity,
          referenceType: "order",
          referenceId: orderId,
          notes: "Payment-related stock reservation",
          productId: line.productId,
          variantId: line.variantId ?? null,
          previousAvailable: lot.qtyAvailable,
          nextAvailable: lot.qtyAvailable - allocation.quantity,
        })
        await refreshLotStatus(client, allocation.lotId)
      }
      await syncCatalogAvailability(line.productId, client)
    }
    return { reservationId, duplicate: false, status: "reserved" }
  })
}

export const commitReservationForOrder = async (orderId: string) => {
  return pgTx(async (client) => {
    const reservation = await client.query(`SELECT * FROM "StockReservation" WHERE "orderId" = $1 FOR UPDATE`, [orderId])
    const row = reservation.rows[0]
    if (!row) return { committed: false, reason: "reservation_missing" }
    if (row.status === "committed") return { committed: true, duplicate: true }
    if (row.status !== "reserved") return { committed: false, reason: `reservation_${row.status}` }

    const allocations = await client.query(`SELECT * FROM "OrderBatchAllocation" WHERE "orderId" = $1 AND status = 'reserved' FOR UPDATE`, [orderId])
    for (const allocation of allocations.rows) {
      const updated = await client.query(
        `
          UPDATE "InventoryStockLot"
          SET "qtyReserved" = "qtyReserved" - $2,
              "qtySold" = "qtySold" + $2,
              "updatedAt" = now()
          WHERE id = $1 AND "qtyReserved" >= $2
          RETURNING *
        `,
        [allocation.lotId, allocation.quantity],
      )
      if (!updated.rows[0]) throw new Error("Unable to commit reserved batch quantity")
      await client.query(`UPDATE "OrderBatchAllocation" SET status = 'committed', "updatedAt" = now() WHERE id = $1`, [allocation.id])
      await writeMovement(client, {
        lotId: allocation.lotId,
        movementType: "pick",
        quantity: allocation.quantity,
        referenceType: "order",
        referenceId: orderId,
        notes: "Reservation committed after payment or COD confirmation",
        productId: allocation.productId,
        variantId: allocation.variantId,
        previousAvailable: num(updated.rows[0].qtyAvailable),
        nextAvailable: num(updated.rows[0].qtyAvailable),
      })
      await refreshLotStatus(client, allocation.lotId)
    }
    await client.query(
      `UPDATE "StockReservation" SET status = 'committed', "committedAt" = now(), "updatedAt" = now() WHERE id = $1`,
      [row.id],
    )
    return { committed: true, duplicate: false }
  })
}

export const releaseReservationForOrder = async (orderId: string, reason = "Reservation released") => {
  return pgTx(async (client) => {
    const reservation = await client.query(`SELECT * FROM "StockReservation" WHERE "orderId" = $1 FOR UPDATE`, [orderId])
    const row = reservation.rows[0]
    if (!row) return { released: false, reason: "reservation_missing" }
    if (row.status === "released") return { released: true, duplicate: true }
    if (row.status === "committed") {
      const allocations = await client.query(
        `SELECT * FROM "OrderBatchAllocation" WHERE "orderId" = $1 AND status = 'committed' FOR UPDATE`,
        [orderId],
      )
      for (const allocation of allocations.rows) {
        const updated = await client.query(
          `
            UPDATE "InventoryStockLot"
            SET "qtySold" = GREATEST("qtySold" - $2, 0),
                "qtyAvailable" = "qtyAvailable" + $2,
                "updatedAt" = now()
            WHERE id = $1
            RETURNING *
          `,
          [allocation.lotId, allocation.quantity],
        )
        await client.query(`UPDATE "OrderBatchAllocation" SET status = 'released', "updatedAt" = now() WHERE id = $1`, [allocation.id])
        await writeMovement(client, {
          lotId: allocation.lotId,
          movementType: "release",
          quantity: allocation.quantity,
          referenceType: "order",
          referenceId: orderId,
          notes: reason,
          productId: allocation.productId,
          variantId: allocation.variantId,
          previousAvailable: num(updated.rows[0]?.qtyAvailable) - allocation.quantity,
          nextAvailable: num(updated.rows[0]?.qtyAvailable),
        })
        await refreshLotStatus(client, allocation.lotId)
        await syncCatalogAvailability(allocation.productId, client)
      }
    } else if (row.status === "reserved") {
      const allocations = await client.query(
        `SELECT * FROM "OrderBatchAllocation" WHERE "orderId" = $1 AND status = 'reserved' FOR UPDATE`,
        [orderId],
      )
      for (const allocation of allocations.rows) {
        const updated = await client.query(
          `
            UPDATE "InventoryStockLot"
            SET "qtyReserved" = GREATEST("qtyReserved" - $2, 0),
                "qtyAvailable" = "qtyAvailable" + $2,
                "updatedAt" = now()
            WHERE id = $1
            RETURNING *
          `,
          [allocation.lotId, allocation.quantity],
        )
        await client.query(`UPDATE "OrderBatchAllocation" SET status = 'released', "updatedAt" = now() WHERE id = $1`, [allocation.id])
        await writeMovement(client, {
          lotId: allocation.lotId,
          movementType: "release",
          quantity: allocation.quantity,
          referenceType: "order",
          referenceId: orderId,
          notes: reason,
          productId: allocation.productId,
          variantId: allocation.variantId,
          previousAvailable: num(updated.rows[0]?.qtyAvailable) - allocation.quantity,
          nextAvailable: num(updated.rows[0]?.qtyAvailable),
        })
        await refreshLotStatus(client, allocation.lotId)
        await syncCatalogAvailability(allocation.productId, client)
      }
    }
    await client.query(
      `UPDATE "StockReservation" SET status = 'released', "releasedAt" = now(), "updatedAt" = now() WHERE id = $1`,
      [row.id],
    )
    return { released: true, duplicate: false }
  })
}

export const expireReservations = async () => {
  const due = await pgQuery<Array<{ orderId: string }>>(
    `SELECT "orderId" FROM "StockReservation" WHERE status = 'reserved' AND "expiresAt" <= now()`,
  )
  for (const row of due) {
    await releaseReservationForOrder(row.orderId, "Reservation expired before payment")
    await pgQuery(`UPDATE "Order" SET status = 'cancelled', "updatedAt" = now() WHERE id = $1 AND status = 'pending'`, [row.orderId]).catch(() => null)
  }
  return { expired: due.length }
}

export const attachOrderItemsToAllocations = async (orderId: string) => {
  const items = await pgQuery<Array<{ id: string; productId: string; variantId: string | null }>>(
    `SELECT id, "productId", "variantId" FROM "OrderItem" WHERE "orderId" = $1`,
    [orderId],
  )
  for (const item of items) {
    await pgQuery(
      `
        UPDATE "OrderBatchAllocation"
        SET "orderItemId" = $2, "updatedAt" = now()
        WHERE "orderId" = $1
          AND "productId" = $3
          AND COALESCE("variantId", '') = COALESCE($4, '')
          AND "orderItemId" IS NULL
      `,
      [orderId, item.id, item.productId, item.variantId],
    )
  }
}

export const listOrderBatchAllocations = async (orderId: string) => {
  return pgQuery(
    `
      SELECT a.*, l."batchNo", l."expiryDate", l.sku, p.name as "productName"
      FROM "OrderBatchAllocation" a
      INNER JOIN "InventoryStockLot" l ON l.id = a."lotId"
      INNER JOIN "Product" p ON p.id = a."productId"
      WHERE a."orderId" = $1
      ORDER BY a."createdAt" ASC
    `,
    [orderId],
  )
}

const snapshotFromLots = (
  productId: string,
  variantId: string | null,
  lots: BatchRecord[],
  settings: InventorySettings,
  policy: {
    shelfLife?: unknown
    requiresExpiry?: unknown
    minRemainingShelfLifeDays?: unknown
    lowStockThreshold?: unknown
    variantLowStockThreshold?: unknown
    variantRequiresExpiry?: unknown
  },
): AvailabilitySnapshot => {
  const scoped = lots.filter((lot) => (variantId ? lot.variantId === variantId : true))
  const minShelf = policy.minRemainingShelfLifeDays == null ? settings.minRemainingShelfLifeDays : num(policy.minRemainingShelfLifeDays)
  const available = scoped
    .filter((lot) => isBatchEligibleForSale(lot, settings, minShelf))
    .reduce((sum, lot) => sum + lot.qtyAvailable, 0)
  const reserved = scoped.reduce((sum, lot) => sum + lot.qtyReserved, 0)
  const threshold =
    (variantId ? num(policy.variantLowStockThreshold, NaN) : NaN) ||
    num(policy.lowStockThreshold, settings.lowStockDefault)
  const remainingDays = scoped
    .filter((lot) => isBatchEligibleForSale(lot, settings, minShelf) && lot.expiryDate)
    .map((lot) => Math.floor((new Date(String(lot.expiryDate)).getTime() - Date.now()) / 86_400_000))
  return {
    productId,
    variantId,
    available,
    reserved,
    lowStock: available > 0 && available <= threshold,
    outOfStock: available <= 0,
    shelfLife: text(policy.shelfLife),
    minRemainingShelfLifeDays: remainingDays.length ? Math.min(...remainingDays) : null,
    requiresExpiry: Boolean(policy.variantRequiresExpiry ?? policy.requiresExpiry ?? true),
  }
}

export const getAvailabilitySnapshot = async (productId: string, variantId?: string | null): Promise<AvailabilitySnapshot> => {
  const settings = await getInventorySettings()
  const policy = await loadProductPolicy(null, productId, variantId)
  const lots = (
    await pgQuery<Array<Record<string, unknown>>>(
      `SELECT * FROM "InventoryStockLot" WHERE "productId" = $1 AND ($2::text IS NULL OR "variantId" = $2 OR "variantId" IS NULL)`,
      [productId, variantId ?? null],
    )
  ).map(mapBatch)
  return snapshotFromLots(productId, variantId ?? null, lots, settings, {
    shelfLife: policy.product?.shelfLife,
    requiresExpiry: policy.product?.requiresExpiry,
    minRemainingShelfLifeDays: policy.product?.minRemainingShelfLifeDays,
    lowStockThreshold: policy.product?.lowStockThreshold,
    variantLowStockThreshold: policy.variant?.lowStockThreshold,
    variantRequiresExpiry: policy.variant?.requiresExpiry,
  })
}

export const overlayStorefrontProducts = async <T extends Record<string, any>>(products: T[]): Promise<T[]> => {
  if (!products.length) return products
  const settings = await getInventorySettings()
  const productIds = products.map((product) => String(product.id)).filter(Boolean)
  const [policies, lots] = await Promise.all([
    pgQuery<Array<Record<string, unknown>>>(
      `SELECT id, "shelfLife", "requiresExpiry", "minRemainingShelfLifeDays", "lowStockThreshold", "showLowStock" FROM "Product" WHERE id = ANY($1::text[])`,
      [productIds],
    ),
    pgQuery<Array<Record<string, unknown>>>(
      `SELECT * FROM "InventoryStockLot" WHERE "productId" = ANY($1::text[])`,
      [productIds],
    ),
  ])
  const policyById = new Map(policies.map((row) => [String(row.id), row]))
  const lotsByProduct = new Map<string, BatchRecord[]>()
  for (const row of lots) {
    const batch = mapBatch(row)
    const list = lotsByProduct.get(batch.productId) ?? []
    list.push(batch)
    lotsByProduct.set(batch.productId, list)
  }
  return products.map((product) => {
    const policy = policyById.get(String(product.id)) ?? {}
    const productLots = lotsByProduct.get(String(product.id)) ?? []
    const variants = Array.isArray(product.variants) ? product.variants : []
    if (variants.length) {
      const nextVariants = variants.map((variant: Record<string, unknown>) => {
        const snapshot = snapshotFromLots(String(product.id), String(variant.id), productLots, settings, {
          shelfLife: policy.shelfLife,
          requiresExpiry: policy.requiresExpiry,
          minRemainingShelfLifeDays: policy.minRemainingShelfLifeDays,
          lowStockThreshold: policy.lowStockThreshold,
          variantLowStockThreshold: variant.lowStockThreshold,
        })
        return { ...variant, stock: snapshot.available, lowStock: snapshot.lowStock, outOfStock: snapshot.outOfStock }
      })
      const total = nextVariants.reduce((sum: number, variant: { stock: number }) => sum + Number(variant.stock ?? 0), 0)
      const snapshot = snapshotFromLots(String(product.id), null, productLots, settings, {
        shelfLife: policy.shelfLife,
        requiresExpiry: policy.requiresExpiry,
        minRemainingShelfLifeDays: policy.minRemainingShelfLifeDays,
        lowStockThreshold: policy.lowStockThreshold,
      })
      return {
        ...product,
        variants: nextVariants,
        totalStock: total,
        stock: total,
        stockStatus: total > 0 ? "in_stock" : "out_of_stock",
        lowStock: total > 0 && total <= num(policy.lowStockThreshold, settings.lowStockDefault),
        shelfLife: product.shelfLife ?? snapshot.shelfLife,
        minRemainingShelfLifeDays: snapshot.minRemainingShelfLifeDays,
        showLowStock: policy.showLowStock !== false,
      }
    }
    const snapshot = snapshotFromLots(String(product.id), null, productLots, settings, {
      shelfLife: policy.shelfLife,
      requiresExpiry: policy.requiresExpiry,
      minRemainingShelfLifeDays: policy.minRemainingShelfLifeDays,
      lowStockThreshold: policy.lowStockThreshold,
    })
    return {
      ...product,
      totalStock: snapshot.available,
      stock: snapshot.available,
      stockStatus: snapshot.available > 0 ? "in_stock" : "out_of_stock",
      lowStock: snapshot.lowStock,
      shelfLife: product.shelfLife ?? snapshot.shelfLife,
      minRemainingShelfLifeDays: snapshot.minRemainingShelfLifeDays,
      showLowStock: policy.showLowStock !== false,
      requiresExpiry: snapshot.requiresExpiry,
    }
  })
}

export const overlayStorefrontAvailability = async <T extends Record<string, any>>(product: T): Promise<T> => {
  const [next] = await overlayStorefrontProducts([product])
  return next ?? product
}

export const listInventoryOverview = async () => {
  const settings = await getInventorySettings()
  const products = await pgQuery<Array<Record<string, unknown>>>(
    `
      SELECT p.id, p.name, p.sku, p."totalStock", p."stockStatus", p."lowStockThreshold", p."shelfLife", p."requiresExpiry"
      FROM "Product" p
      ORDER BY p.name ASC
    `,
  )
  const variants = await pgQuery<Array<Record<string, unknown>>>(
    `SELECT id, "productId", name, sku, stock, "lowStockThreshold" FROM "ProductVariant" ORDER BY name ASC`,
  )
  const batches = await listBatches()
  return {
    settings,
    totals: {
      products: products.length,
      batches: batches.length,
      available: batches.reduce((sum, batch) => sum + batch.qtyAvailable, 0),
      reserved: batches.reduce((sum, batch) => sum + batch.qtyReserved, 0),
      damaged: batches.reduce((sum, batch) => sum + batch.qtyDamaged, 0),
      quarantined: batches.reduce((sum, batch) => sum + batch.qtyQuarantined, 0),
      expired: batches.filter((batch) => batch.status === "expired" || isBatchExpired(batch)).length,
      nearExpiry: batches.filter((batch) => isBatchNearExpiry(batch, settings.nearExpiryDays)).length,
      pendingVerification: batches.filter((batch) => batch.needsVerification).length,
    },
    products,
    variants,
    batches,
  }
}

export const listInventoryAlerts = async () => {
  const settings = await getInventorySettings()
  const overview = await listInventoryOverview()
  const lowStock = overview.products.filter((product) => {
    const stock = num(product.totalStock)
    const threshold = num(product.lowStockThreshold, settings.lowStockDefault)
    return stock > 0 && stock <= threshold
  })
  const outOfStock = overview.products.filter((product) => num(product.totalStock) <= 0)
  return {
    lowStock,
    outOfStock,
    nearExpiry: overview.batches.filter((batch) => isBatchNearExpiry(batch, settings.nearExpiryDays) && batch.qtyAvailable + batch.qtyReserved > 0),
    expired: overview.batches.filter((batch) => batch.status === "expired" || isBatchExpired(batch)),
    damaged: overview.batches.filter((batch) => batch.qtyDamaged > 0),
    quarantined: overview.batches.filter((batch) => batch.qtyQuarantined > 0 || batch.status === "quarantined"),
    pendingVerification: overview.batches.filter((batch) => batch.needsVerification),
  }
}

export const listStockMovements = async (filters?: { productId?: string; lotId?: string; orderId?: string }) => {
  const values: unknown[] = []
  const where: string[] = []
  if (filters?.productId) {
    values.push(filters.productId)
    where.push(`m."productId" = $${values.length}`)
  }
  if (filters?.lotId) {
    values.push(filters.lotId)
    where.push(`m."lotId" = $${values.length}`)
  }
  if (filters?.orderId) {
    values.push(filters.orderId)
    where.push(`m."referenceId" = $${values.length}`)
  }
  return pgQuery(
    `
      SELECT m.*, l."batchNo", p.name as "productName"
      FROM "InventoryMovement" m
      LEFT JOIN "InventoryStockLot" l ON l.id = m."lotId"
      LEFT JOIN "Product" p ON p.id = COALESCE(m."productId", l."productId")
      ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
      ORDER BY COALESCE(m."occurredAt", m."createdAt") DESC
      LIMIT 500
    `,
    values,
  )
}

export const ensureOpeningBatchForCatalogStock = async (productId: string) => {
  const existing = await pgQuery<Array<{ id: string }>>(`SELECT id FROM "InventoryStockLot" WHERE "productId" = $1 LIMIT 1`, [productId])
  if (existing[0]) {
    await syncCatalogAvailability(productId)
    return
  }
  const product = await pgQuery<Array<Record<string, unknown>>>(`SELECT id, sku, "totalStock", "requiresExpiry" FROM "Product" WHERE id = $1`, [productId])
  const variants = await pgQuery<Array<Record<string, unknown>>>(`SELECT id, sku, stock FROM "ProductVariant" WHERE "productId" = $1`, [productId])
  if (!product[0]) return
  if (variants.length) {
    for (const variant of variants) {
      const qty = num(variant.stock)
      if (qty <= 0) continue
      await createOpeningBatch({
        productId,
        variantId: String(variant.id),
        sku: text(variant.sku),
        quantity: qty,
        isNonExpiring: product[0].requiresExpiry === false,
      })
    }
    return
  }
  const qty = num(product[0].totalStock)
  if (qty <= 0) return
  await createOpeningBatch({
    productId,
    sku: text(product[0].sku),
    quantity: qty,
    isNonExpiring: product[0].requiresExpiry === false,
  })
}

const createOpeningBatch = async (input: {
  productId: string
  variantId?: string | null
  sku?: string | null
  quantity: number
  isNonExpiring: boolean
}) => {
  const lotId = randomUUID()
  await pgQuery(
    `
      INSERT INTO "InventoryStockLot" (
        id, "productId", "variantId", "warehouseId", sku, "batchNo", "receivedAt",
        "qtyReceived", "qtyAvailable", "qtyReserved", "qtySold", "qtyDamaged", "qtyQuarantined", "qtyWrittenOff",
        status, remarks, "needsVerification", "isNonExpiring", recalled, "createdAt", "updatedAt"
      ) VALUES (
        $1,$2,$3,$4,$5,$6,now(),$7,$7,0,0,0,0,0,'pending_verification',
        'Opening stock recorded without manufacturing or expiry dates. Admin verification is required.',
        true,$8,false,now(),now()
      )
    `,
    [
      lotId,
      input.productId,
      input.variantId ?? null,
      DEFAULT_WAREHOUSE_ID,
      input.sku ?? null,
      `UNVERIFIED-${input.sku || input.variantId || input.productId}`,
      input.quantity,
      input.isNonExpiring,
    ],
  )
  await pgQuery(
    `
      INSERT INTO "InventoryMovement" (id, "lotId", "movementType", quantity, "referenceType", "referenceId", notes, "productId", "variantId", "previousAvailable", "nextAvailable", "occurredAt", "createdAt")
      VALUES ($1,$2,'in',$3,'opening_stock',$2,'Opening stock captured without invented dates.',$4,$5,0,$3,now(),now())
    `,
    [randomUUID(), lotId, input.quantity, input.productId, input.variantId ?? null],
  )
  await syncCatalogAvailability(input.productId)
}

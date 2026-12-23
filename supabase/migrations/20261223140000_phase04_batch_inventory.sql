-- Phase 04: batch, inventory and expiry management.
-- Additive only. Existing product and variant stock is preserved.
-- Manufacturing and expiry dates are never invented.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "requiresExpiry" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "minRemainingShelfLifeDays" INTEGER;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "nearExpiryDays" INTEGER;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "showLowStock" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "ProductVariant" ADD COLUMN IF NOT EXISTS "requiresExpiry" BOOLEAN;

-- Default warehouse so existing stock can be migrated without inventing locations.
INSERT INTO "Warehouse" (id, code, name, region, city, state, country, "isActive", priority, "createdAt", "updatedAt")
VALUES ('warehouse-default', 'MAIN', 'Main warehouse', NULL, NULL, NULL, 'IN', true, 100, now(), now())
ON CONFLICT (id) DO NOTHING;

ALTER TABLE "InventoryStockLot" ADD COLUMN IF NOT EXISTS sku TEXT;
ALTER TABLE "InventoryStockLot" ADD COLUMN IF NOT EXISTS supplier TEXT;
ALTER TABLE "InventoryStockLot" ADD COLUMN IF NOT EXISTS "purchaseReference" TEXT;
ALTER TABLE "InventoryStockLot" ADD COLUMN IF NOT EXISTS "qtySold" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "InventoryStockLot" ADD COLUMN IF NOT EXISTS "qtyDamaged" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "InventoryStockLot" ADD COLUMN IF NOT EXISTS "qtyQuarantined" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "InventoryStockLot" ADD COLUMN IF NOT EXISTS "qtyWrittenOff" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "InventoryStockLot" ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'available';
ALTER TABLE "InventoryStockLot" ADD COLUMN IF NOT EXISTS remarks TEXT;
ALTER TABLE "InventoryStockLot" ADD COLUMN IF NOT EXISTS "storageLocation" TEXT;
ALTER TABLE "InventoryStockLot" ADD COLUMN IF NOT EXISTS "needsVerification" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "InventoryStockLot" ADD COLUMN IF NOT EXISTS "isNonExpiring" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "InventoryStockLot" ADD COLUMN IF NOT EXISTS recalled BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "InventoryStockLot" ADD COLUMN IF NOT EXISTS "verifiedAt" TIMESTAMP(3);
ALTER TABLE "InventoryStockLot" ADD COLUMN IF NOT EXISTS "verifiedById" TEXT;

ALTER TABLE "InventoryMovement" ADD COLUMN IF NOT EXISTS "productId" TEXT;
ALTER TABLE "InventoryMovement" ADD COLUMN IF NOT EXISTS "variantId" TEXT;
ALTER TABLE "InventoryMovement" ADD COLUMN IF NOT EXISTS "actorId" TEXT;
ALTER TABLE "InventoryMovement" ADD COLUMN IF NOT EXISTS "previousAvailable" INTEGER;
ALTER TABLE "InventoryMovement" ADD COLUMN IF NOT EXISTS "nextAvailable" INTEGER;
ALTER TABLE "InventoryMovement" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid WHERE t.typname = 'InventoryMovementType' AND e.enumlabel = 'out') THEN
    ALTER TYPE "InventoryMovementType" ADD VALUE 'out';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid WHERE t.typname = 'InventoryMovementType' AND e.enumlabel = 'damage') THEN
    ALTER TYPE "InventoryMovementType" ADD VALUE 'damage';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid WHERE t.typname = 'InventoryMovementType' AND e.enumlabel = 'quarantine') THEN
    ALTER TYPE "InventoryMovementType" ADD VALUE 'quarantine';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid WHERE t.typname = 'InventoryMovementType' AND e.enumlabel = 'recall') THEN
    ALTER TYPE "InventoryMovementType" ADD VALUE 'recall';
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "InventorySetting" (
  id TEXT PRIMARY KEY,
  "minRemainingShelfLifeDays" INTEGER NOT NULL DEFAULT 30,
  "nearExpiryDays" INTEGER NOT NULL DEFAULT 60,
  "reservationTtlMinutes" INTEGER NOT NULL DEFAULT 30,
  "lowStockDefault" INTEGER NOT NULL DEFAULT 5,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO "InventorySetting" (id, "minRemainingShelfLifeDays", "nearExpiryDays", "reservationTtlMinutes", "lowStockDefault", "updatedAt")
VALUES ('default', 30, 60, 30, 5, now())
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS "StockReservation" (
  id TEXT PRIMARY KEY,
  "orderId" TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'reserved',
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "committedAt" TIMESTAMP(3),
  "releasedAt" TIMESTAMP(3),
  "idempotencyKey" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS "StockReservation_orderId_key" ON "StockReservation" ("orderId");
CREATE UNIQUE INDEX IF NOT EXISTS "StockReservation_idempotencyKey_key" ON "StockReservation" ("idempotencyKey");

CREATE TABLE IF NOT EXISTS "OrderBatchAllocation" (
  id TEXT PRIMARY KEY,
  "orderId" TEXT NOT NULL,
  "orderItemId" TEXT,
  "productId" TEXT NOT NULL,
  "variantId" TEXT,
  "lotId" TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'reserved',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "OrderBatchAllocation_orderId_idx" ON "OrderBatchAllocation" ("orderId");
CREATE INDEX IF NOT EXISTS "OrderBatchAllocation_lotId_idx" ON "OrderBatchAllocation" ("lotId");
CREATE UNIQUE INDEX IF NOT EXISTS "OrderBatchAllocation_order_lot_item_key"
  ON "OrderBatchAllocation" ("orderId", "lotId", COALESCE("orderItemId", ''), COALESCE("variantId", ''), "productId");

CREATE TABLE IF NOT EXISTS "ProductRecall" (
  id TEXT PRIMARY KEY,
  "productId" TEXT,
  "variantId" TEXT,
  "lotId" TEXT,
  "batchNo" TEXT,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "ReturnStockInspection" (
  id TEXT PRIMARY KEY,
  "returnRequestId" TEXT,
  "orderId" TEXT NOT NULL,
  "orderItemId" TEXT,
  "lotId" TEXT,
  "productId" TEXT NOT NULL,
  "variantId" TEXT,
  quantity INTEGER NOT NULL,
  "conditionStatus" TEXT NOT NULL,
  disposition TEXT NOT NULL DEFAULT 'pending',
  notes TEXT,
  "inspectedById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "BackInStockRequest" (
  id TEXT PRIMARY KEY,
  "productId" TEXT NOT NULL,
  "variantId" TEXT,
  email TEXT NOT NULL,
  "userId" TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "notifiedAt" TIMESTAMP(3)
);

CREATE UNIQUE INDEX IF NOT EXISTS "BackInStockRequest_open_key"
  ON "BackInStockRequest" ("productId", COALESCE("variantId", ''), lower(email))
  WHERE status = 'open';

CREATE TABLE IF NOT EXISTS "StockAdjustmentAudit" (
  id TEXT PRIMARY KEY,
  "lotId" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "variantId" TEXT,
  "adjustmentType" TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  "previousAvailable" INTEGER NOT NULL,
  "nextAvailable" INTEGER NOT NULL,
  reason TEXT,
  "actorId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "InventoryStockLot_status_expiry_idx"
  ON "InventoryStockLot" (status, "expiryDate");
CREATE INDEX IF NOT EXISTS "InventoryStockLot_variant_idx"
  ON "InventoryStockLot" ("productId", "variantId");
CREATE UNIQUE INDEX IF NOT EXISTS "InventoryStockLot_batch_unique"
  ON "InventoryStockLot" ("productId", COALESCE("variantId", ''), "batchNo", "warehouseId");

-- Mark tool and accessory products as non-expiring when the category already identifies them.
UPDATE "Product" p
SET "requiresExpiry" = false
WHERE p."requiresExpiry" = true
  AND EXISTS (
    SELECT 1
    FROM "ProductCategory" pc
    INNER JOIN "Category" c ON c.id = pc."categoryId"
    WHERE pc."productId" = p.id
      AND (
        lower(c.slug) LIKE '%tool%'
        OR lower(c.slug) LIKE '%brush%'
        OR lower(c.slug) LIKE '%accessor%'
        OR lower(c.name) LIKE '%tool%'
        OR lower(c.name) LIKE '%brush%'
        OR lower(c.name) LIKE '%accessor%'
      )
  );

-- Preserve existing stock as unverified opening batches. Dates stay empty.
INSERT INTO "InventoryStockLot" (
  id, "productId", "variantId", "warehouseId", "batchNo", sku,
  "mfgDate", "expiryDate", "receivedAt", "qtyReceived", "qtyAvailable", "qtyReserved",
  "qtySold", "qtyDamaged", "qtyQuarantined", "qtyWrittenOff",
  status, remarks, "needsVerification", "isNonExpiring", recalled, "createdAt", "updatedAt"
)
SELECT
  'mig-p-' || p.id,
  p.id,
  NULL,
  'warehouse-default',
  'UNVERIFIED-' || COALESCE(NULLIF(p.sku, ''), p.id),
  p.sku,
  NULL,
  NULL,
  COALESCE(p."createdAt", now()),
  GREATEST(COALESCE(p."totalStock", 0), 0),
  GREATEST(COALESCE(p."totalStock", 0), 0),
  0, 0, 0, 0, 0,
  'pending_verification',
  'Migrated from existing product stock. Batch and expiry details need admin verification.',
  true,
  NOT COALESCE(p."requiresExpiry", true),
  false,
  now(),
  now()
FROM "Product" p
WHERE GREATEST(COALESCE(p."totalStock", 0), 0) > 0
  AND NOT EXISTS (SELECT 1 FROM "ProductVariant" v WHERE v."productId" = p.id)
  AND NOT EXISTS (
    SELECT 1 FROM "InventoryStockLot" l
    WHERE l."productId" = p.id AND l."variantId" IS NULL AND l."batchNo" = 'UNVERIFIED-' || COALESCE(NULLIF(p.sku, ''), p.id)
  );

INSERT INTO "InventoryStockLot" (
  id, "productId", "variantId", "warehouseId", "batchNo", sku,
  "mfgDate", "expiryDate", "receivedAt", "qtyReceived", "qtyAvailable", "qtyReserved",
  "qtySold", "qtyDamaged", "qtyQuarantined", "qtyWrittenOff",
  status, remarks, "needsVerification", "isNonExpiring", recalled, "createdAt", "updatedAt"
)
SELECT
  'mig-v-' || v.id,
  v."productId",
  v.id,
  'warehouse-default',
  'UNVERIFIED-' || COALESCE(NULLIF(v.sku, ''), v.id),
  v.sku,
  NULL,
  NULL,
  COALESCE(v."createdAt", now()),
  GREATEST(COALESCE(v.stock, 0), 0),
  GREATEST(COALESCE(v.stock, 0), 0),
  0, 0, 0, 0, 0,
  'pending_verification',
  'Migrated from existing variant stock. Batch and expiry details need admin verification.',
  true,
  NOT COALESCE(v."requiresExpiry", p."requiresExpiry", true),
  false,
  now(),
  now()
FROM "ProductVariant" v
INNER JOIN "Product" p ON p.id = v."productId"
WHERE GREATEST(COALESCE(v.stock, 0), 0) > 0
  AND NOT EXISTS (
    SELECT 1 FROM "InventoryStockLot" l
    WHERE l."variantId" = v.id AND l."batchNo" = 'UNVERIFIED-' || COALESCE(NULLIF(v.sku, ''), v.id)
  );

INSERT INTO "InventoryMovement" (
  id, "lotId", "movementType", quantity, "referenceType", "referenceId", notes,
  "productId", "variantId", "previousAvailable", "nextAvailable", "occurredAt", "createdAt"
)
SELECT
  'mig-m-' || l.id,
  l.id,
  'in',
  l."qtyReceived",
  'stock_migration',
  l.id,
  'Opening balance migrated from existing catalog stock. Dates were not invented.',
  l."productId",
  l."variantId",
  0,
  l."qtyAvailable",
  now(),
  now()
FROM "InventoryStockLot" l
WHERE l.id LIKE 'mig-%'
  AND NOT EXISTS (SELECT 1 FROM "InventoryMovement" m WHERE m.id = 'mig-m-' || l.id);

-- Phase 03: product management, variants and media.
-- Additive only. Existing product rows are preserved and mapped without invented catalog data.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Product merchandising, compliance and publishing fields
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "shortDescription" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "productTypeLabel" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "subcategoryId" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "isNewArrival" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "isTrending" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "netQuantity" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "netQuantityUnit" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "shippingWeight" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "shippingWeightUnit" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "lengthCm" DECIMAL(10,2);
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "widthCm" DECIMAL(10,2);
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "heightCm" DECIMAL(10,2);
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "lowStockThreshold" INTEGER;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "trackInventory" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "deliveryRestrictions" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "manufacturerName" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "manufacturerAddress" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "marketerName" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "marketerAddress" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "importerName" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "importerAddress" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "countryOfOrigin" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "customerCareEmail" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "customerCarePhone" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "periodAfterOpening" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "licenceInfo" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "authenticityDetails" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "canonicalUrl" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "socialImage" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "scheduledPublishAt" TIMESTAMP(3);
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "fullIngredientList" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "keyBenefits" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "approvedClaims" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "completionScore" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "costPrice" DECIMAL(10,2);

-- Map existing net quantity from the historical weight field only. Do not invent shipping weights.
UPDATE "Product"
SET "netQuantity" = weight
WHERE "netQuantity" IS NULL
  AND weight IS NOT NULL
  AND btrim(weight) <> '';

-- Variant commercial, measurement and inventory fields
ALTER TABLE "ProductVariant" ADD COLUMN IF NOT EXISTS "barcode" TEXT;
ALTER TABLE "ProductVariant" ADD COLUMN IF NOT EXISTS "costPrice" DECIMAL(10,2);
ALTER TABLE "ProductVariant" ADD COLUMN IF NOT EXISTS "taxConfig" JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE "ProductVariant" ADD COLUMN IF NOT EXISTS "netQuantity" TEXT;
ALTER TABLE "ProductVariant" ADD COLUMN IF NOT EXISTS "netQuantityUnit" TEXT;
ALTER TABLE "ProductVariant" ADD COLUMN IF NOT EXISTS "measurementUnit" TEXT;
ALTER TABLE "ProductVariant" ADD COLUMN IF NOT EXISTS "unitPrice" DECIMAL(10,4);
ALTER TABLE "ProductVariant" ADD COLUMN IF NOT EXISTS "shippingWeight" TEXT;
ALTER TABLE "ProductVariant" ADD COLUMN IF NOT EXISTS "shippingWeightUnit" TEXT;
ALTER TABLE "ProductVariant" ADD COLUMN IF NOT EXISTS "lengthCm" DECIMAL(10,2);
ALTER TABLE "ProductVariant" ADD COLUMN IF NOT EXISTS "widthCm" DECIMAL(10,2);
ALTER TABLE "ProductVariant" ADD COLUMN IF NOT EXISTS "heightCm" DECIMAL(10,2);
ALTER TABLE "ProductVariant" ADD COLUMN IF NOT EXISTS "status" TEXT NOT NULL DEFAULT 'active';
ALTER TABLE "ProductVariant" ADD COLUMN IF NOT EXISTS "attributes" JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE "ProductVariant" ADD COLUMN IF NOT EXISTS "combinationKey" TEXT;
ALTER TABLE "ProductVariant" ADD COLUMN IF NOT EXISTS "lowStockThreshold" INTEGER;
ALTER TABLE "ProductVariant" ADD COLUMN IF NOT EXISTS "trackInventory" BOOLEAN NOT NULL DEFAULT true;

UPDATE "ProductVariant"
SET "netQuantity" = weight
WHERE "netQuantity" IS NULL
  AND weight IS NOT NULL
  AND btrim(weight) <> '';

UPDATE "ProductVariant"
SET "combinationKey" = lower(btrim(COALESCE(NULLIF(weight, ''), NULLIF(name, ''), sku))) || ':' || lower(sku)
WHERE "combinationKey" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "ProductVariant_barcode_key"
  ON "ProductVariant"("barcode")
  WHERE barcode IS NOT NULL AND btrim(barcode) <> '';

CREATE UNIQUE INDEX IF NOT EXISTS "ProductVariant_product_combination_key"
  ON "ProductVariant"("productId", "combinationKey")
  WHERE "combinationKey" IS NOT NULL AND btrim("combinationKey") <> '';

-- Media roles, captions, galleries
ALTER TABLE "ProductImage" ADD COLUMN IF NOT EXISTS "caption" TEXT;
ALTER TABLE "ProductImage" ADD COLUMN IF NOT EXISTS "role" TEXT;
ALTER TABLE "ProductImage" ADD COLUMN IF NOT EXISTS "isPrimary" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "ProductImage" ADD COLUMN IF NOT EXISTS "variantId" TEXT;
ALTER TABLE "ProductImage" ADD COLUMN IF NOT EXISTS "mediaType" TEXT NOT NULL DEFAULT 'image';
ALTER TABLE "ProductImage" ADD COLUMN IF NOT EXISTS "thumbnailUrl" TEXT;
ALTER TABLE "ProductImage" ADD COLUMN IF NOT EXISTS "fileSize" INTEGER;
ALTER TABLE "ProductImage" ADD COLUMN IF NOT EXISTS "mimeType" TEXT;

UPDATE "ProductImage" pi
SET "isPrimary" = true,
    "role" = COALESCE(pi."role", 'front')
FROM "Product" p
WHERE pi."productId" = p.id
  AND p.thumbnail IS NOT NULL
  AND pi.url = p.thumbnail
  AND pi."isPrimary" = false;

CREATE TABLE IF NOT EXISTS product_collection (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS product_collection_link (
  "productId" TEXT NOT NULL REFERENCES "Product"(id) ON DELETE CASCADE,
  "collectionId" TEXT NOT NULL REFERENCES product_collection(id) ON DELETE CASCADE,
  PRIMARY KEY ("productId", "collectionId")
);

CREATE TABLE IF NOT EXISTS product_ingredient_detail (
  id TEXT PRIMARY KEY,
  "productId" TEXT NOT NULL REFERENCES "Product"(id) ON DELETE CASCADE,
  "variantId" TEXT REFERENCES "ProductVariant"(id) ON DELETE CASCADE,
  "ingredientId" TEXT REFERENCES ingredient(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  percentage DECIMAL(7,3),
  "percentageVerified" BOOLEAN NOT NULL DEFAULT false,
  benefits TEXT,
  description TEXT,
  precautions TEXT,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "isKey" BOOLEAN NOT NULL DEFAULT true
);

CREATE INDEX IF NOT EXISTS idx_product_ingredient_detail_product
  ON product_ingredient_detail("productId", "sortOrder");

CREATE TABLE IF NOT EXISTS product_usage (
  "productId" TEXT PRIMARY KEY REFERENCES "Product"(id) ON DELETE CASCADE,
  steps JSONB NOT NULL DEFAULT '[]'::jsonb,
  "recommendedQuantity" TEXT,
  "applicationArea" TEXT,
  "usageTime" TEXT,
  "usageFrequency" TEXT,
  "routineStep" TEXT,
  precautions TEXT,
  "storageInstructions" TEXT,
  "patchTestInstructions" TEXT,
  "expectedResults" TEXT,
  "expectedResultsSubstantiated" BOOLEAN NOT NULL DEFAULT false,
  "beforeAfterApproved" BOOLEAN NOT NULL DEFAULT false,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS product_faq (
  id TEXT PRIMARY KEY,
  "productId" TEXT NOT NULL REFERENCES "Product"(id) ON DELETE CASCADE,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "isPublished" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_product_faq_product ON product_faq("productId", "sortOrder");

CREATE TABLE IF NOT EXISTS product_relation (
  "productId" TEXT NOT NULL REFERENCES "Product"(id) ON DELETE CASCADE,
  "relatedProductId" TEXT NOT NULL REFERENCES "Product"(id) ON DELETE CASCADE,
  "relationType" TEXT NOT NULL,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY ("productId", "relatedProductId", "relationType"),
  CONSTRAINT product_relation_not_self CHECK ("productId" <> "relatedProductId")
);

CREATE TABLE IF NOT EXISTS product_claim (
  id TEXT PRIMARY KEY,
  "productId" TEXT NOT NULL REFERENCES "Product"(id) ON DELETE CASCADE,
  "claimKey" TEXT NOT NULL,
  label TEXT NOT NULL,
  "supportingInfo" TEXT,
  "documentUrl" TEXT,
  approved BOOLEAN NOT NULL DEFAULT false,
  "approvedById" TEXT,
  "approvedAt" TIMESTAMP(3),
  UNIQUE ("productId", "claimKey")
);

CREATE TABLE IF NOT EXISTS product_certification (
  id TEXT PRIMARY KEY,
  "productId" TEXT NOT NULL REFERENCES "Product"(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  "documentUrl" TEXT,
  "licenceNumber" TEXT,
  "sortOrder" INTEGER NOT NULL DEFAULT 0
);

-- Pack count for tools and kits
INSERT INTO "AttributeDef" (
  id, name, slug, code, "groupName", "fieldType", "isRequired", "isMultiple",
  "isSearchable", "isFilterable", "isSortable", "showOnCard", "showOnDetails", "isVariantEligible",
  "displayOrder", "masterGroupKey", options, "isActive", "createdAt", "updatedAt"
)
SELECT gen_random_uuid()::text, 'Pack count', 'pack-count', 'pack_count', 'Pack', 'number', false, false,
       false, true, true, true, true, true, 11, NULL, '[]'::jsonb, true, now(), now()
WHERE NOT EXISTS (SELECT 1 FROM "AttributeDef" WHERE code = 'pack_count' OR slug = 'pack-count');

INSERT INTO category_attribute ("categoryId", "attributeId", "displayOrder")
SELECT c.id, a.id, a."displayOrder"
FROM "Category" c
JOIN "AttributeDef" a ON a.code = 'pack_count'
WHERE c.slug IN ('tools-and-accessories', 'makeup-brushes', 'sponges', 'applicators', 'beauty-tools', 'combos-and-kits', 'skin-care-kits', 'hair-care-kits', 'makeup-kits', 'gift-sets')
ON CONFLICT DO NOTHING;

-- Extra claim badges used by admin verification
INSERT INTO master_values (group_id, label, value, sort_order, is_active)
SELECT g.id, v.label, v.value, v.sort_order, true
FROM master_groups g
JOIN (
  VALUES
    ('Fragrance-Free', 'fragrance-free', 6),
    ('Alcohol-Free', 'alcohol-free', 7),
    ('Non-Comedogenic', 'non-comedogenic', 8),
    ('Organic', 'organic', 9),
    ('Clinically Tested', 'clinically-tested', 10)
) AS v(label, value, sort_order) ON true
WHERE g.key = 'CERTIFICATION'
ON CONFLICT (group_id, value) DO NOTHING;

NOTIFY pgrst, 'reload schema';

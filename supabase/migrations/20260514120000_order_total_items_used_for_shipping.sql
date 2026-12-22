-- Pack count used for slab shipping (sum of checkout line quantities; not Shiprocket-derived).
ALTER TABLE "Order"
  ADD COLUMN IF NOT EXISTS "totalItemsUsedForShipping" integer;

COMMENT ON COLUMN "Order"."totalItemsUsedForShipping" IS 'Total item/pack quantity used for flat shipping slabs at order time.';

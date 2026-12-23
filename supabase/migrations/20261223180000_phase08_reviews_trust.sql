-- Phase 08: ratings, reviews, before-and-after results, and configurable return policy.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

ALTER TABLE "ProductReview" ADD COLUMN IF NOT EXISTS "orderId" TEXT;
ALTER TABLE "ProductReview" ADD COLUMN IF NOT EXISTS "orderItemId" TEXT;
ALTER TABLE "ProductReview" ADD COLUMN IF NOT EXISTS "variantId" TEXT;
ALTER TABLE "ProductReview" ADD COLUMN IF NOT EXISTS "verifiedPurchase" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "ProductReview" ADD COLUMN IF NOT EXISTS "skinType" TEXT;
ALTER TABLE "ProductReview" ADD COLUMN IF NOT EXISTS "hairType" TEXT;
ALTER TABLE "ProductReview" ADD COLUMN IF NOT EXISTS concern TEXT;
ALTER TABLE "ProductReview" ADD COLUMN IF NOT EXISTS "usageDuration" TEXT;
ALTER TABLE "ProductReview" ADD COLUMN IF NOT EXISTS "helpfulCount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "ProductReview" ADD COLUMN IF NOT EXISTS "moderationReason" TEXT;
ALTER TABLE "ProductReview" ADD COLUMN IF NOT EXISTS "moderatedAt" TIMESTAMP(3);
ALTER TABLE "ProductReview" ADD COLUMN IF NOT EXISTS "moderatedBy" TEXT;
ALTER TABLE "ProductReview" ADD COLUMN IF NOT EXISTS "adminReply" TEXT;
ALTER TABLE "ProductReview" ADD COLUMN IF NOT EXISTS "adminReplyAt" TIMESTAMP(3);
ALTER TABLE "ProductReview" ADD COLUMN IF NOT EXISTS "adminReplyBy" TEXT;
ALTER TABLE "ProductReview" ADD COLUMN IF NOT EXISTS "editedAt" TIMESTAMP(3);
ALTER TABLE "ProductReview" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

UPDATE "ProductReview"
SET "updatedAt" = COALESCE("updatedAt", "createdAt", CURRENT_TIMESTAMP)
WHERE "updatedAt" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS product_review_user_product_key
  ON "ProductReview" ("userId", "productId")
  WHERE "userId" IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_product_review_product_status
  ON "ProductReview" ("productId", status, "createdAt" DESC);

CREATE INDEX IF NOT EXISTS idx_product_review_user
  ON "ProductReview" ("userId", "createdAt" DESC);

CREATE TABLE IF NOT EXISTS review_media (
  id TEXT PRIMARY KEY,
  "reviewId" TEXT NOT NULL REFERENCES "ProductReview"(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  "mediaType" TEXT NOT NULL DEFAULT 'image',
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_review_media_review
  ON review_media ("reviewId", "sortOrder");

CREATE TABLE IF NOT EXISTS review_helpful_vote (
  id TEXT PRIMARY KEY,
  "reviewId" TEXT NOT NULL REFERENCES "ProductReview"(id) ON DELETE CASCADE,
  "userId" TEXT NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE ("reviewId", "userId")
);

CREATE TABLE IF NOT EXISTS review_report (
  id TEXT PRIMARY KEY,
  "reviewId" TEXT NOT NULL REFERENCES "ProductReview"(id) ON DELETE CASCADE,
  "userId" TEXT,
  reason TEXT NOT NULL,
  details TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "resolvedAt" TIMESTAMP(3),
  "resolvedBy" TEXT,
  UNIQUE ("reviewId", "userId")
);

CREATE INDEX IF NOT EXISTS idx_review_report_status
  ON review_report (status, "createdAt" DESC);

CREATE TABLE IF NOT EXISTS review_moderation_event (
  id TEXT PRIMARY KEY,
  "reviewId" TEXT NOT NULL REFERENCES "ProductReview"(id) ON DELETE CASCADE,
  "actorId" TEXT,
  action TEXT NOT NULL,
  reason TEXT,
  "fromStatus" TEXT,
  "toStatus" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_review_moderation_event_review
  ON review_moderation_event ("reviewId", "createdAt" DESC);

CREATE TABLE IF NOT EXISTS product_before_after (
  id TEXT PRIMARY KEY,
  "productId" TEXT NOT NULL REFERENCES "Product"(id) ON DELETE CASCADE,
  "beforeImage" TEXT NOT NULL,
  "afterImage" TEXT NOT NULL,
  "usageDuration" TEXT,
  description TEXT,
  "supportingInfo" TEXT,
  "consentRecord" TEXT,
  "consentConfirmed" BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'draft',
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_product_before_after_product
  ON product_before_after ("productId", status, "sortOrder");

CREATE TABLE IF NOT EXISTS return_policy_config (
  id TEXT PRIMARY KEY DEFAULT 'default',
  "requestPeriodDays" INTEGER NOT NULL DEFAULT 7,
  "unopenedProducts" TEXT,
  "openedCosmetics" TEXT,
  "usedProducts" TEXT,
  "damagedProducts" TEXT,
  "leakingProducts" TEXT,
  "incorrectItems" TEXT,
  "expiredProducts" TEXT,
  "missingProducts" TEXT,
  "requiredEvidence" TEXT,
  "refundTimelines" TEXT,
  "replacementEligibility" TEXT,
  "supportProcedure" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedBy" TEXT
);

INSERT INTO return_policy_config (
  id,
  "requestPeriodDays",
  "unopenedProducts",
  "openedCosmetics",
  "usedProducts",
  "damagedProducts",
  "leakingProducts",
  "incorrectItems",
  "expiredProducts",
  "missingProducts",
  "requiredEvidence",
  "refundTimelines",
  "replacementEligibility",
  "supportProcedure"
)
VALUES (
  'default',
  7,
  'Unopened products in original packaging, with seals intact, may be requested for return within the published return period if the product is marked returnable.',
  'Opened cosmetic products are generally not eligible for return because of hygiene and safety, unless the item arrived damaged, leaking, expired, incorrect or missing.',
  'Used products are not eligible for return unless they arrived damaged, leaking, expired, incorrect or incomplete.',
  'Products that arrive damaged may be returned or replaced when the customer reports the issue within the return period and provides the required evidence.',
  'Products that arrive leaking may be returned or replaced when the customer reports the issue within the return period and provides the required evidence.',
  'If an incorrect item is delivered, the customer may request a replacement or refund within the return period after providing order and product evidence.',
  'Expired products delivered to the customer may be returned or replaced when reported within the return period with evidence of the expiry or batch details.',
  'If an item is missing from the delivered order, the customer should contact support within the return period with order details so the case can be verified.',
  'Return requests should include the order number, product name, a short description, and clear photos or video of the product, packaging and shipping label where relevant.',
  'Approved refunds are processed to the original payment method after the returned item is received and inspected. Bank or UPI timelines depend on the payment provider.',
  'Replacement is available for damaged, leaking, expired, incorrect or missing items when replacement stock is available. Otherwise an approved refund is issued.',
  'Customers can raise a return from the order details page or contact customer support with the order number. Support reviews the request against this policy and the product return eligibility.'
)
ON CONFLICT (id) DO NOTHING;

NOTIFY pgrst, 'reload schema';

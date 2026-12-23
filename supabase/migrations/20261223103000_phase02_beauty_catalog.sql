-- Phase 02: hierarchical beauty categories, master data, ingredients, dynamic attributes.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Category merchandising fields
ALTER TABLE "Category" ADD COLUMN IF NOT EXISTS "description" TEXT;
ALTER TABLE "Category" ADD COLUMN IF NOT EXISTS "banner" TEXT;
ALTER TABLE "Category" ADD COLUMN IF NOT EXISTS "displayOrder" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Category" ADD COLUMN IF NOT EXISTS "showInMenu" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Category" ADD COLUMN IF NOT EXISTS "showOnHomepage" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Category" ADD COLUMN IF NOT EXISTS "seoTitle" TEXT;
ALTER TABLE "Category" ADD COLUMN IF NOT EXISTS "metaDescription" TEXT;

-- Brand storefront fields
ALTER TABLE "Brand" ADD COLUMN IF NOT EXISTS "description" TEXT;
ALTER TABLE "Brand" ADD COLUMN IF NOT EXISTS "image" TEXT;
ALTER TABLE "Brand" ADD COLUMN IF NOT EXISTS "banner" TEXT;
ALTER TABLE "Brand" ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Brand" ADD COLUMN IF NOT EXISTS "displayOrder" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Brand" ADD COLUMN IF NOT EXISTS "seoTitle" TEXT;
ALTER TABLE "Brand" ADD COLUMN IF NOT EXISTS "metaDescription" TEXT;
ALTER TABLE "Brand" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Dynamic attribute engine on existing AttributeDef
ALTER TABLE "AttributeDef" ADD COLUMN IF NOT EXISTS "code" TEXT;
ALTER TABLE "AttributeDef" ADD COLUMN IF NOT EXISTS "groupName" TEXT;
ALTER TABLE "AttributeDef" ADD COLUMN IF NOT EXISTS "fieldType" TEXT NOT NULL DEFAULT 'text';
ALTER TABLE "AttributeDef" ADD COLUMN IF NOT EXISTS "measurementUnit" TEXT;
ALTER TABLE "AttributeDef" ADD COLUMN IF NOT EXISTS "isRequired" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "AttributeDef" ADD COLUMN IF NOT EXISTS "isMultiple" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "AttributeDef" ADD COLUMN IF NOT EXISTS "defaultValue" TEXT;
ALTER TABLE "AttributeDef" ADD COLUMN IF NOT EXISTS "validationRules" JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE "AttributeDef" ADD COLUMN IF NOT EXISTS "isSearchable" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "AttributeDef" ADD COLUMN IF NOT EXISTS "isFilterable" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "AttributeDef" ADD COLUMN IF NOT EXISTS "isSortable" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "AttributeDef" ADD COLUMN IF NOT EXISTS "showOnCard" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "AttributeDef" ADD COLUMN IF NOT EXISTS "showOnDetails" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "AttributeDef" ADD COLUMN IF NOT EXISTS "isVariantEligible" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "AttributeDef" ADD COLUMN IF NOT EXISTS "displayOrder" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "AttributeDef" ADD COLUMN IF NOT EXISTS "masterGroupKey" TEXT;
ALTER TABLE "AttributeDef" ADD COLUMN IF NOT EXISTS "options" JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE "AttributeDef" ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "AttributeDef" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

UPDATE "AttributeDef" SET "code" = slug WHERE "code" IS NULL OR "code" = '';
CREATE UNIQUE INDEX IF NOT EXISTS "AttributeDef_code_key" ON "AttributeDef"("code");

CREATE TABLE IF NOT EXISTS master_groups (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS master_values (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  group_id TEXT NOT NULL REFERENCES master_groups(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  value TEXT NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (group_id, value)
);

CREATE INDEX IF NOT EXISTS idx_master_groups_key ON master_groups(key);
CREATE INDEX IF NOT EXISTS idx_master_values_group_id ON master_values(group_id);
CREATE INDEX IF NOT EXISTS idx_master_values_group_sort ON master_values(group_id, sort_order);

CREATE TABLE IF NOT EXISTS category_attribute (
  "categoryId" TEXT NOT NULL REFERENCES "Category"(id) ON DELETE CASCADE,
  "attributeId" TEXT NOT NULL REFERENCES "AttributeDef"(id) ON DELETE CASCADE,
  "displayOrder" INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY ("categoryId", "attributeId")
);

CREATE TABLE IF NOT EXISTS ingredient (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  "alternativeNames" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  image TEXT,
  description TEXT,
  benefits TEXT,
  precautions TEXT,
  slug TEXT NOT NULL UNIQUE,
  "seoTitle" TEXT,
  "metaDescription" TEXT,
  "displayOrder" INTEGER NOT NULL DEFAULT 0,
  "isPublished" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS ingredient_master_link (
  "ingredientId" TEXT NOT NULL REFERENCES ingredient(id) ON DELETE CASCADE,
  "masterValueId" TEXT NOT NULL REFERENCES master_values(id) ON DELETE CASCADE,
  PRIMARY KEY ("ingredientId", "masterValueId")
);

CREATE TABLE IF NOT EXISTS product_ingredient (
  "productId" TEXT NOT NULL REFERENCES "Product"(id) ON DELETE CASCADE,
  "ingredientId" TEXT NOT NULL REFERENCES ingredient(id) ON DELETE CASCADE,
  PRIMARY KEY ("productId", "ingredientId")
);

CREATE TABLE IF NOT EXISTS product_master_assignment (
  id TEXT PRIMARY KEY,
  "productId" TEXT NOT NULL REFERENCES "Product"(id) ON DELETE CASCADE,
  "masterValueId" TEXT NOT NULL REFERENCES master_values(id) ON DELETE RESTRICT,
  UNIQUE ("productId", "masterValueId")
);

CREATE INDEX IF NOT EXISTS idx_category_parent ON "Category"("parentId");
CREATE INDEX IF NOT EXISTS idx_category_display ON "Category"("displayOrder", name);
CREATE INDEX IF NOT EXISTS idx_product_master_assignment_value ON product_master_assignment("masterValueId");
CREATE INDEX IF NOT EXISTS idx_product_ingredient_ingredient ON product_ingredient("ingredientId");

-- Existing operational master groups
INSERT INTO master_groups (key, name, description, is_active)
VALUES
  ('PRODUCT_WEIGHT', 'Product Weight', 'Weights used in variant products', true),
  ('PRODUCT_CATEGORY', 'Product Category', 'Categories for products', true),
  ('ORDER_STATUS', 'Order Status', 'Order lifecycle statuses', true),
  ('PAYMENT_STATUS', 'Payment Status', 'Payment status values', true),
  ('CANCEL_REASON', 'Cancel Reason', 'Reasons for order cancellation', true),
  ('RETURN_REASON', 'Return Reason', 'Reasons for order return', true),
  ('COUNTRY', 'Country', 'Country master', true),
  ('CURRENCY', 'Currency', 'Currency master', true),
  ('PAYMENT_METHOD', 'Payment Method', 'Accepted payment methods', true),
  ('USER_ROLE', 'User Role', 'System roles', true)
ON CONFLICT (key) DO NOTHING;

-- Beauty master groups
INSERT INTO master_groups (key, name, description, is_active)
VALUES
  ('SKIN_TYPE', 'Skin Types', 'Skin type suitability', true),
  ('HAIR_TYPE', 'Hair Types', 'Hair type suitability', true),
  ('SKIN_CONCERN', 'Skin Concerns', 'Skin concerns addressed by products', true),
  ('HAIR_CONCERN', 'Hair Concerns', 'Hair concerns addressed by products', true),
  ('BODY_CONCERN', 'Body Concerns', 'Body concerns addressed by products', true),
  ('PRODUCT_BENEFIT', 'Product Benefits', 'Claimed product benefits', true),
  ('PRODUCT_FORMULATION', 'Product Formulations', 'Physical product formulations', true),
  ('PRODUCT_TEXTURE', 'Product Texture', 'Texture descriptors', true),
  ('PRODUCT_FINISH', 'Product Finish', 'Finish descriptors', true),
  ('APPLICATION_AREA', 'Application Areas', 'Where a product is applied', true),
  ('USAGE_TIME', 'Usage Time', 'When a product is used', true),
  ('USAGE_FREQUENCY', 'Usage Frequency', 'How often a product is used', true),
  ('FRAGRANCE', 'Fragrance', 'Fragrance families', true),
  ('GENDER', 'Gender Suitability', 'Intended gender suitability', true),
  ('SHADE', 'Shades and Colours', 'Shade and colour values', true),
  ('SKIN_UNDERTONE', 'Skin Undertones', 'Undertone suitability', true),
  ('SPF_VALUE', 'SPF Values', 'Sun protection values', true),
  ('MEASUREMENT_UNIT', 'Measurement Units', 'Net quantity units', true),
  ('CERTIFICATION', 'Certifications and Claims', 'Certifications and product claims', true),
  ('PRODUCT_MATERIAL', 'Product Materials', 'Materials and bristle types', true)
ON CONFLICT (key) DO NOTHING;

WITH grp AS (
  SELECT id, key FROM master_groups
)
INSERT INTO master_values (group_id, label, value, sort_order, is_active)
SELECT grp.id, v.label, v.value, v.sort_order, true
FROM grp
JOIN (
  VALUES
    ('SKIN_TYPE', 'Normal', 'normal', 1),
    ('SKIN_TYPE', 'Oily', 'oily', 2),
    ('SKIN_TYPE', 'Dry', 'dry', 3),
    ('SKIN_TYPE', 'Combination', 'combination', 4),
    ('SKIN_TYPE', 'Sensitive', 'sensitive', 5),
    ('SKIN_TYPE', 'All Skin Types', 'all-skin-types', 6),
    ('HAIR_TYPE', 'Straight', 'straight', 1),
    ('HAIR_TYPE', 'Wavy', 'wavy', 2),
    ('HAIR_TYPE', 'Curly', 'curly', 3),
    ('HAIR_TYPE', 'Coily', 'coily', 4),
    ('HAIR_TYPE', 'Fine', 'fine', 5),
    ('HAIR_TYPE', 'Thick', 'thick', 6),
    ('HAIR_TYPE', 'Colour-Treated', 'colour-treated', 7),
    ('SKIN_CONCERN', 'Acne and pimples', 'acne-and-pimples', 1),
    ('SKIN_CONCERN', 'Dark spots', 'dark-spots', 2),
    ('SKIN_CONCERN', 'Pigmentation', 'pigmentation', 3),
    ('SKIN_CONCERN', 'Dryness', 'dryness', 4),
    ('SKIN_CONCERN', 'Oiliness', 'oiliness', 5),
    ('SKIN_CONCERN', 'Dullness', 'dullness', 6),
    ('SKIN_CONCERN', 'Open pores', 'open-pores', 7),
    ('SKIN_CONCERN', 'Blackheads', 'blackheads', 8),
    ('SKIN_CONCERN', 'Fine lines and wrinkles', 'fine-lines-and-wrinkles', 9),
    ('SKIN_CONCERN', 'Uneven skin tone', 'uneven-skin-tone', 10),
    ('SKIN_CONCERN', 'Sun tan', 'sun-tan', 11),
    ('SKIN_CONCERN', 'Sensitivity', 'sensitivity', 12),
    ('SKIN_CONCERN', 'Dehydration', 'dehydration', 13),
    ('HAIR_CONCERN', 'Hair fall', 'hair-fall', 1),
    ('HAIR_CONCERN', 'Dandruff', 'dandruff', 2),
    ('HAIR_CONCERN', 'Hair thinning', 'hair-thinning', 3),
    ('HAIR_CONCERN', 'Dry and damaged hair', 'dry-and-damaged-hair', 4),
    ('HAIR_CONCERN', 'Frizzy hair', 'frizzy-hair', 5),
    ('HAIR_CONCERN', 'Split ends', 'split-ends', 6),
    ('HAIR_CONCERN', 'Oily scalp', 'oily-scalp', 7),
    ('BODY_CONCERN', 'Body odour', 'body-odour', 1),
    ('BODY_CONCERN', 'Dry skin', 'dry-skin', 2),
    ('BODY_CONCERN', 'Body acne', 'body-acne', 3),
    ('BODY_CONCERN', 'Uneven skin tone', 'uneven-skin-tone', 4),
    ('BODY_CONCERN', 'Rough skin', 'rough-skin', 5),
    ('PRODUCT_FORMULATION', 'Cream', 'cream', 1),
    ('PRODUCT_FORMULATION', 'Gel', 'gel', 2),
    ('PRODUCT_FORMULATION', 'Lotion', 'lotion', 3),
    ('PRODUCT_FORMULATION', 'Serum', 'serum', 4),
    ('PRODUCT_FORMULATION', 'Oil', 'oil', 5),
    ('PRODUCT_FORMULATION', 'Foam', 'foam', 6),
    ('PRODUCT_FORMULATION', 'Powder', 'powder', 7),
    ('PRODUCT_FORMULATION', 'Liquid', 'liquid', 8),
    ('PRODUCT_FORMULATION', 'Balm', 'balm', 9),
    ('PRODUCT_FORMULATION', 'Spray', 'spray', 10),
    ('PRODUCT_TEXTURE', 'Lightweight', 'lightweight', 1),
    ('PRODUCT_TEXTURE', 'Rich', 'rich', 2),
    ('PRODUCT_TEXTURE', 'Whipped', 'whipped', 3),
    ('PRODUCT_TEXTURE', 'Watery', 'watery', 4),
    ('PRODUCT_TEXTURE', 'Creamy', 'creamy', 5),
    ('PRODUCT_FINISH', 'Matte', 'matte', 1),
    ('PRODUCT_FINISH', 'Dewy', 'dewy', 2),
    ('PRODUCT_FINISH', 'Satin', 'satin', 3),
    ('PRODUCT_FINISH', 'Natural', 'natural', 4),
    ('PRODUCT_FINISH', 'Glossy', 'glossy', 5),
    ('APPLICATION_AREA', 'Face', 'face', 1),
    ('APPLICATION_AREA', 'Eyes', 'eyes', 2),
    ('APPLICATION_AREA', 'Lips', 'lips', 3),
    ('APPLICATION_AREA', 'Hair', 'hair', 4),
    ('APPLICATION_AREA', 'Scalp', 'scalp', 5),
    ('APPLICATION_AREA', 'Body', 'body', 6),
    ('APPLICATION_AREA', 'Hands', 'hands', 7),
    ('APPLICATION_AREA', 'Feet', 'feet', 8),
    ('APPLICATION_AREA', 'Nails', 'nails', 9),
    ('USAGE_TIME', 'Morning', 'morning', 1),
    ('USAGE_TIME', 'Night', 'night', 2),
    ('USAGE_TIME', 'Morning and night', 'morning-and-night', 3),
    ('USAGE_TIME', 'Anytime', 'anytime', 4),
    ('USAGE_FREQUENCY', 'Daily', 'daily', 1),
    ('USAGE_FREQUENCY', 'Twice daily', 'twice-daily', 2),
    ('USAGE_FREQUENCY', 'Weekly', 'weekly', 3),
    ('USAGE_FREQUENCY', 'As needed', 'as-needed', 4),
    ('FRAGRANCE', 'Unscented', 'unscented', 1),
    ('FRAGRANCE', 'Floral', 'floral', 2),
    ('FRAGRANCE', 'Citrus', 'citrus', 3),
    ('FRAGRANCE', 'Herbal', 'herbal', 4),
    ('FRAGRANCE', 'Woody', 'woody', 5),
    ('FRAGRANCE', 'Fresh', 'fresh', 6),
    ('GENDER', 'Women', 'women', 1),
    ('GENDER', 'Men', 'men', 2),
    ('GENDER', 'Unisex', 'unisex', 3),
    ('SHADE', 'Fair', 'fair', 1),
    ('SHADE', 'Light', 'light', 2),
    ('SHADE', 'Medium', 'medium', 3),
    ('SHADE', 'Tan', 'tan', 4),
    ('SHADE', 'Deep', 'deep', 5),
    ('SHADE', 'Rose', 'rose', 6),
    ('SHADE', 'Nude', 'nude', 7),
    ('SHADE', 'Red', 'red', 8),
    ('SKIN_UNDERTONE', 'Cool', 'cool', 1),
    ('SKIN_UNDERTONE', 'Warm', 'warm', 2),
    ('SKIN_UNDERTONE', 'Neutral', 'neutral', 3),
    ('SKIN_UNDERTONE', 'Olive', 'olive', 4),
    ('SPF_VALUE', 'SPF 15', 'spf-15', 1),
    ('SPF_VALUE', 'SPF 30', 'spf-30', 2),
    ('SPF_VALUE', 'SPF 50', 'spf-50', 3),
    ('SPF_VALUE', 'SPF 50+', 'spf-50-plus', 4),
    ('MEASUREMENT_UNIT', 'ml', 'ml', 1),
    ('MEASUREMENT_UNIT', 'litre', 'litre', 2),
    ('MEASUREMENT_UNIT', 'g', 'g', 3),
    ('MEASUREMENT_UNIT', 'kg', 'kg', 4),
    ('MEASUREMENT_UNIT', 'pieces', 'pieces', 5),
    ('MEASUREMENT_UNIT', 'packs', 'packs', 6),
    ('MEASUREMENT_UNIT', 'sets', 'sets', 7),
    ('CERTIFICATION', 'Cruelty-free', 'cruelty-free', 1),
    ('CERTIFICATION', 'Vegan', 'vegan', 2),
    ('CERTIFICATION', 'Dermatologically tested', 'dermatologically-tested', 3),
    ('CERTIFICATION', 'Paraben-free', 'paraben-free', 4),
    ('CERTIFICATION', 'Sulphate-free', 'sulphate-free', 5),
    ('PRODUCT_MATERIAL', 'Synthetic bristles', 'synthetic-bristles', 1),
    ('PRODUCT_MATERIAL', 'Natural bristles', 'natural-bristles', 2),
    ('PRODUCT_MATERIAL', 'Silicone', 'silicone', 3),
    ('PRODUCT_MATERIAL', 'Sponge', 'sponge', 4),
    ('PRODUCT_MATERIAL', 'Wood', 'wood', 5),
    ('PRODUCT_MATERIAL', 'Aluminium', 'aluminium', 6),
    ('PRODUCT_BENEFIT', 'Hydration', 'hydration', 1),
    ('PRODUCT_BENEFIT', 'Brightening', 'brightening', 2),
    ('PRODUCT_BENEFIT', 'Oil control', 'oil-control', 3),
    ('PRODUCT_BENEFIT', 'Soothing', 'soothing', 4),
    ('PRODUCT_BENEFIT', 'Sun protection', 'sun-protection', 5),
    ('PRODUCT_BENEFIT', 'Repair', 'repair', 6)
) AS v(group_key, label, value, sort_order)
ON grp.key = v.group_key
ON CONFLICT (group_id, value) DO NOTHING;

-- Suggested beauty categories. New rows stay inactive so empty categories are not published.
INSERT INTO "Category" (id, name, slug, description, "displayOrder", "showInMenu", "showOnHomepage", "isActive", "createdAt", "updatedAt")
VALUES
  (gen_random_uuid()::text, 'Skin Care', 'skin-care', 'Face care for cleansing, treatment and protection.', 10, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Hair Care', 'hair-care', 'Cleansing, conditioning and scalp care.', 20, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Body Care', 'body-care', 'Daily body cleansing, moisture and odour care.', 30, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Makeup', 'makeup', 'Face, eye, lip and nail makeup.', 40, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Lip Care', 'lip-care', 'Balms, scrubs and lip treatments.', 50, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Bath and Wellness', 'bath-and-wellness', 'Bath, shower and wellness essentials.', 60, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Tools and Accessories', 'tools-and-accessories', 'Brushes, sponges and beauty tools.', 70, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Combos and Kits', 'combos-and-kits', 'Curated kits and gift sets.', 80, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Men''s Grooming', 'mens-grooming', 'Beard, face, shaving and hair styling.', 90, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Face Wash', 'face-wash', 'Daily face wash.', 11, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Cleanser', 'cleanser', 'Facial cleansers.', 12, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Toner', 'toner', 'Facial toners.', 13, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Serum', 'serum', 'Treatment serums.', 14, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Moisturiser', 'moisturiser', 'Face moisturisers.', 15, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Sunscreen', 'sunscreen', 'Face sunscreens.', 16, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Face Mask', 'face-mask', 'Face masks.', 17, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Face Scrub', 'face-scrub', 'Face scrubs.', 18, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Night Cream', 'night-cream', 'Night creams.', 19, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Shampoo', 'shampoo', 'Hair shampoos.', 21, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Conditioner', 'conditioner', 'Hair conditioners.', 22, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Hair Oil', 'hair-oil', 'Hair oils.', 23, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Hair Serum', 'hair-serum', 'Hair serums.', 24, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Hair Mask', 'hair-mask', 'Hair masks.', 25, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Scalp Care', 'scalp-care', 'Scalp treatments.', 26, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Body Wash', 'body-wash', 'Body washes.', 31, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Body Lotion', 'body-lotion', 'Body lotions.', 32, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Body Butter', 'body-butter', 'Body butters.', 33, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Body Scrub', 'body-scrub', 'Body scrubs.', 34, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Deodorant', 'deodorant', 'Deodorants.', 35, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Hand Care', 'hand-care', 'Hand care.', 36, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Foot Care', 'foot-care', 'Foot care.', 37, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Face Makeup', 'face-makeup', 'Face makeup.', 41, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Eye Makeup', 'eye-makeup', 'Eye makeup.', 42, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Lip Makeup', 'lip-makeup', 'Lip makeup.', 43, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Nail Makeup', 'nail-makeup', 'Nail makeup.', 44, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Lip Balm', 'lip-balm', 'Lip balms.', 51, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Lip Scrub', 'lip-scrub', 'Lip scrubs.', 52, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Lip Mask', 'lip-mask', 'Lip masks.', 53, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Lip Treatment', 'lip-treatment', 'Lip treatments.', 54, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Soap', 'soap', 'Bath soaps.', 61, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Bath Salts', 'bath-salts', 'Bath salts.', 62, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Shower Gel', 'shower-gel', 'Shower gels.', 63, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Essential Oils', 'essential-oils', 'Essential oils.', 64, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Makeup Brushes', 'makeup-brushes', 'Makeup brushes.', 71, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Sponges', 'sponges', 'Makeup sponges.', 72, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Applicators', 'applicators', 'Applicators.', 73, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Beauty Tools', 'beauty-tools', 'Beauty tools.', 74, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Skin Care Kits', 'skin-care-kits', 'Skin care kits.', 81, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Hair Care Kits', 'hair-care-kits', 'Hair care kits.', 82, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Makeup Kits', 'makeup-kits', 'Makeup kits.', 83, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Gift Sets', 'gift-sets', 'Gift sets.', 84, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Beard Care', 'beard-care', 'Beard care.', 91, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Face Care', 'face-care', 'Men''s face care.', 92, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Shaving Care', 'shaving-care', 'Shaving care.', 93, true, true, false, now(), now()),
  (gen_random_uuid()::text, 'Hair Styling', 'hair-styling', 'Hair styling.', 94, true, true, false, now(), now())
ON CONFLICT (slug) DO NOTHING;

UPDATE "Category" c
SET "parentId" = p.id, "updatedAt" = now()
FROM "Category" p
JOIN (
  VALUES
    ('face-wash', 'skin-care'), ('cleanser', 'skin-care'), ('toner', 'skin-care'), ('serum', 'skin-care'),
    ('moisturiser', 'skin-care'), ('sunscreen', 'skin-care'), ('face-mask', 'skin-care'), ('face-scrub', 'skin-care'),
    ('night-cream', 'skin-care'),
    ('shampoo', 'hair-care'), ('conditioner', 'hair-care'), ('hair-oil', 'hair-care'), ('hair-serum', 'hair-care'),
    ('hair-mask', 'hair-care'), ('scalp-care', 'hair-care'),
    ('body-wash', 'body-care'), ('body-lotion', 'body-care'), ('body-butter', 'body-care'), ('body-scrub', 'body-care'),
    ('deodorant', 'body-care'), ('hand-care', 'body-care'), ('foot-care', 'body-care'),
    ('face-makeup', 'makeup'), ('eye-makeup', 'makeup'), ('lip-makeup', 'makeup'), ('nail-makeup', 'makeup'),
    ('lip-balm', 'lip-care'), ('lip-scrub', 'lip-care'), ('lip-mask', 'lip-care'), ('lip-treatment', 'lip-care'),
    ('soap', 'bath-and-wellness'), ('bath-salts', 'bath-and-wellness'), ('shower-gel', 'bath-and-wellness'),
    ('essential-oils', 'bath-and-wellness'),
    ('makeup-brushes', 'tools-and-accessories'), ('sponges', 'tools-and-accessories'),
    ('applicators', 'tools-and-accessories'), ('beauty-tools', 'tools-and-accessories'),
    ('skin-care-kits', 'combos-and-kits'), ('hair-care-kits', 'combos-and-kits'),
    ('makeup-kits', 'combos-and-kits'), ('gift-sets', 'combos-and-kits'),
    ('beard-care', 'mens-grooming'), ('face-care', 'mens-grooming'),
    ('shaving-care', 'mens-grooming'), ('hair-styling', 'mens-grooming')
) AS rel(child_slug, parent_slug) ON rel.parent_slug = p.slug
WHERE c.slug = rel.child_slug
  AND c."parentId" IS NULL;

-- Keep existing live catalog categories published. New empty suggested categories stay inactive.
UPDATE "Category"
SET "displayOrder" = CASE slug
  WHEN 'skin-care' THEN 10
  WHEN 'body-care' THEN 30
  WHEN 'makeup' THEN 40
  ELSE "displayOrder"
END
WHERE slug IN ('skin-care', 'body-care', 'makeup');

INSERT INTO "AttributeDef" (
  id, name, slug, code, "groupName", "fieldType", "measurementUnit", "isRequired", "isMultiple",
  "isSearchable", "isFilterable", "isSortable", "showOnCard", "showOnDetails", "isVariantEligible",
  "displayOrder", "masterGroupKey", options, "isActive", "createdAt", "updatedAt"
)
VALUES
  (gen_random_uuid()::text, 'Net quantity', 'net-quantity', 'net_quantity', 'Pack', 'measurement', NULL, true, false, false, true, true, true, true, false, 10, 'MEASUREMENT_UNIT', '[]'::jsonb, true, now(), now()),
  (gen_random_uuid()::text, 'Skin type', 'skin-type', 'skin_type', 'Suitability', 'master_ref', NULL, false, true, true, true, false, false, true, false, 20, 'SKIN_TYPE', '[]'::jsonb, true, now(), now()),
  (gen_random_uuid()::text, 'Hair type', 'hair-type', 'hair_type', 'Suitability', 'master_ref', NULL, false, true, true, true, false, false, true, false, 21, 'HAIR_TYPE', '[]'::jsonb, true, now(), now()),
  (gen_random_uuid()::text, 'Skin concern', 'skin-concern', 'skin_concern', 'Concerns', 'master_ref', NULL, false, true, true, true, false, false, true, false, 30, 'SKIN_CONCERN', '[]'::jsonb, true, now(), now()),
  (gen_random_uuid()::text, 'Hair concern', 'hair-concern', 'hair_concern', 'Concerns', 'master_ref', NULL, false, true, true, true, false, false, true, false, 31, 'HAIR_CONCERN', '[]'::jsonb, true, now(), now()),
  (gen_random_uuid()::text, 'Body concern', 'body-concern', 'body_concern', 'Concerns', 'master_ref', NULL, false, true, true, true, false, false, true, false, 32, 'BODY_CONCERN', '[]'::jsonb, true, now(), now()),
  (gen_random_uuid()::text, 'Formulation', 'formulation', 'formulation', 'Formula', 'master_ref', NULL, false, false, true, true, false, true, true, false, 40, 'PRODUCT_FORMULATION', '[]'::jsonb, true, now(), now()),
  (gen_random_uuid()::text, 'Texture', 'texture', 'texture', 'Formula', 'master_ref', NULL, false, false, false, true, false, false, true, false, 41, 'PRODUCT_TEXTURE', '[]'::jsonb, true, now(), now()),
  (gen_random_uuid()::text, 'Finish', 'finish', 'finish', 'Formula', 'master_ref', NULL, false, false, true, true, false, true, true, false, 42, 'PRODUCT_FINISH', '[]'::jsonb, true, now(), now()),
  (gen_random_uuid()::text, 'Fragrance', 'fragrance', 'fragrance', 'Sensorial', 'master_ref', NULL, false, false, false, true, false, false, true, false, 50, 'FRAGRANCE', '[]'::jsonb, true, now(), now()),
  (gen_random_uuid()::text, 'Gender suitability', 'gender-suitability', 'gender', 'Suitability', 'master_ref', NULL, false, false, false, true, false, false, true, false, 51, 'GENDER', '[]'::jsonb, true, now(), now()),
  (gen_random_uuid()::text, 'Usage time', 'usage-time', 'usage_time', 'Usage', 'master_ref', NULL, false, true, false, true, false, false, true, false, 52, 'USAGE_TIME', '[]'::jsonb, true, now(), now()),
  (gen_random_uuid()::text, 'SPF', 'spf', 'spf', 'Protection', 'master_ref', NULL, false, false, true, true, true, true, true, false, 53, 'SPF_VALUE', '[]'::jsonb, true, now(), now()),
  (gen_random_uuid()::text, 'Shade', 'shade', 'shade', 'Colour', 'master_ref', NULL, false, false, true, true, false, true, true, true, 60, 'SHADE', '[]'::jsonb, true, now(), now()),
  (gen_random_uuid()::text, 'Undertone', 'undertone', 'undertone', 'Colour', 'master_ref', NULL, false, false, false, true, false, false, true, false, 61, 'SKIN_UNDERTONE', '[]'::jsonb, true, now(), now()),
  (gen_random_uuid()::text, 'Coverage', 'coverage', 'coverage', 'Colour', 'dropdown', NULL, false, false, false, true, false, true, true, false, 62, NULL, '["Sheer","Medium","Full"]'::jsonb, true, now(), now()),
  (gen_random_uuid()::text, 'Material', 'material', 'material', 'Tools', 'master_ref', NULL, false, true, false, true, false, false, true, false, 70, 'PRODUCT_MATERIAL', '[]'::jsonb, true, now(), now()),
  (gen_random_uuid()::text, 'Bristle type', 'bristle-type', 'bristle_type', 'Tools', 'dropdown', NULL, false, false, false, true, false, true, true, false, 71, NULL, '["Synthetic","Natural","Mixed"]'::jsonb, true, now(), now()),
  (gen_random_uuid()::text, 'Application area', 'application-area', 'application_area', 'Usage', 'master_ref', NULL, false, true, false, true, false, false, true, false, 72, 'APPLICATION_AREA', '[]'::jsonb, true, now(), now()),
  (gen_random_uuid()::text, 'Benefits', 'benefits', 'benefits', 'Claims', 'master_ref', NULL, false, true, true, true, false, false, true, false, 80, 'PRODUCT_BENEFIT', '[]'::jsonb, true, now(), now()),
  (gen_random_uuid()::text, 'Certifications', 'certifications', 'certifications', 'Claims', 'master_ref', NULL, false, true, false, true, false, false, true, false, 81, 'CERTIFICATION', '[]'::jsonb, true, now(), now())
ON CONFLICT (slug) DO NOTHING;

INSERT INTO category_attribute ("categoryId", "attributeId", "displayOrder")
SELECT c.id, a.id, a."displayOrder"
FROM "Category" c
JOIN "AttributeDef" a ON a.code IN ('net_quantity', 'skin_type', 'skin_concern', 'formulation', 'texture', 'fragrance', 'usage_time', 'benefits', 'certifications', 'gender')
WHERE c.slug IN ('skin-care', 'moisturiser', 'face-wash', 'cleanser', 'toner', 'serum', 'sunscreen', 'face-mask', 'face-scrub', 'night-cream', 'lotion')
ON CONFLICT DO NOTHING;

INSERT INTO category_attribute ("categoryId", "attributeId", "displayOrder")
SELECT c.id, a.id, a."displayOrder"
FROM "Category" c
JOIN "AttributeDef" a ON a.code = 'spf'
WHERE c.slug = 'sunscreen'
ON CONFLICT DO NOTHING;

INSERT INTO category_attribute ("categoryId", "attributeId", "displayOrder")
SELECT c.id, a.id, a."displayOrder"
FROM "Category" c
JOIN "AttributeDef" a ON a.code IN ('net_quantity', 'hair_type', 'hair_concern', 'formulation', 'fragrance', 'benefits', 'gender')
WHERE c.slug IN ('hair-care', 'shampoo', 'conditioner', 'hair-oil', 'hair-serum', 'hair-mask', 'scalp-care')
ON CONFLICT DO NOTHING;

INSERT INTO category_attribute ("categoryId", "attributeId", "displayOrder")
SELECT c.id, a.id, a."displayOrder"
FROM "Category" c
JOIN "AttributeDef" a ON a.code IN ('net_quantity', 'body_concern', 'formulation', 'fragrance', 'texture', 'gender')
WHERE c.slug IN ('body-care', 'body-wash', 'body-lotion', 'body-butter', 'body-scrub', 'deodorant', 'hand-care', 'foot-care')
ON CONFLICT DO NOTHING;

INSERT INTO category_attribute ("categoryId", "attributeId", "displayOrder")
SELECT c.id, a.id, a."displayOrder"
FROM "Category" c
JOIN "AttributeDef" a ON a.code IN ('shade', 'finish', 'formulation', 'coverage', 'undertone', 'skin_type')
WHERE c.slug IN ('makeup', 'lipstick', 'lip-makeup', 'face-makeup', 'mascara', 'eye-makeup')
ON CONFLICT DO NOTHING;

INSERT INTO category_attribute ("categoryId", "attributeId", "displayOrder")
SELECT c.id, a.id, a."displayOrder"
FROM "Category" c
JOIN "AttributeDef" a ON a.code IN ('material', 'bristle_type', 'application_area', 'net_quantity')
WHERE c.slug IN ('tools-and-accessories', 'makeup-brushes', 'sponges', 'applicators', 'beauty-tools')
ON CONFLICT DO NOTHING;

INSERT INTO ingredient (id, name, "alternativeNames", description, benefits, precautions, slug, "seoTitle", "metaDescription", "displayOrder", "isPublished", "createdAt", "updatedAt")
VALUES
  (gen_random_uuid()::text, 'Niacinamide', ARRAY['Vitamin B3'], 'A form of vitamin B3 used in many skin-care formulas.', 'Helps support a more even-looking complexion.', 'Patch test if you have sensitive skin.', 'niacinamide', 'Niacinamide', 'Niacinamide ingredient profile', 10, false, now(), now()),
  (gen_random_uuid()::text, 'Hyaluronic Acid', ARRAY['Sodium hyaluronate'], 'A humectant used to attract and hold moisture.', 'Helps skin feel hydrated.', 'Use with moisturiser in dry climates.', 'hyaluronic-acid', 'Hyaluronic Acid', 'Hyaluronic acid ingredient profile', 20, false, now(), now()),
  (gen_random_uuid()::text, 'Salicylic Acid', ARRAY['BHA'], 'A beta hydroxy acid used in clarifying formulas.', 'Helps keep pores feeling clear.', 'Avoid combining with other strong exfoliants unless advised.', 'salicylic-acid', 'Salicylic Acid', 'Salicylic acid ingredient profile', 30, false, now(), now())
ON CONFLICT (slug) DO NOTHING;

NOTIFY pgrst, 'reload schema';

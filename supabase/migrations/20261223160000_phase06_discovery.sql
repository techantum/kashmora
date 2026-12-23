-- Phase 06: product discovery, search synonyms, landing pages and unsuccessful search tracking.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS discovery_synonym (
  id TEXT PRIMARY KEY,
  term TEXT NOT NULL,
  synonyms TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS discovery_synonym_term_key
  ON discovery_synonym (lower(term));

CREATE TABLE IF NOT EXISTS discovery_search_log (
  id TEXT PRIMARY KEY,
  query TEXT NOT NULL,
  "normalizedQuery" TEXT NOT NULL,
  "resultCount" INTEGER NOT NULL DEFAULT 0,
  unsuccessful BOOLEAN NOT NULL DEFAULT false,
  source TEXT NOT NULL DEFAULT 'search',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_discovery_search_log_unsuccessful
  ON discovery_search_log (unsuccessful, "createdAt" DESC);

CREATE INDEX IF NOT EXISTS idx_discovery_search_log_query
  ON discovery_search_log ("normalizedQuery", "createdAt" DESC);

CREATE TABLE IF NOT EXISTS discovery_landing (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  intro TEXT,
  description TEXT,
  banner TEXT,
  "seoTitle" TEXT,
  "metaDescription" TEXT,
  "defaultSort" TEXT NOT NULL DEFAULT 'recommended',
  "relatedProductIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "isPublished" BOOLEAN NOT NULL DEFAULT true,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO discovery_synonym (id, term, synonyms, "isActive")
VALUES
  ('syn-lipstick', 'lipstick', ARRAY['lip colour', 'lip color', 'lip stick'], true),
  ('syn-moisturiser', 'moisturiser', ARRAY['moisturizer', 'face cream', 'hydrating cream'], true),
  ('syn-sunscreen', 'sunscreen', ARRAY['sunblock', 'spf', 'sun cream'], true),
  ('syn-shampoo', 'shampoo', ARRAY['hair wash', 'hair cleanser'], true),
  ('syn-serum', 'serum', ARRAY['essence', 'face serum'], true),
  ('syn-foundation', 'foundation', ARRAY['base makeup', 'complexion'], true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO discovery_landing (slug, title, intro, description, "seoTitle", "metaDescription", "defaultSort", "isPublished")
VALUES
  ('skin-type', 'Shop by Skin Type', 'Find products suited to your skin type.', 'Browse published products by skin type suitability.', 'Shop by Skin Type', 'Find Kashmora products suited to your skin type.', 'recommended', true),
  ('hair-type', 'Shop by Hair Type', 'Find products suited to your hair type.', 'Browse published products by hair type suitability.', 'Shop by Hair Type', 'Find Kashmora products suited to your hair type.', 'recommended', true),
  ('concern', 'Shop by Concern', 'Browse products by skin, hair and body concern.', 'Published concerns with matching products.', 'Shop by Concern', 'Shop Kashmora products by beauty concern.', 'recommended', true),
  ('ingredient', 'Shop by Ingredient', 'Explore published ingredient profiles.', 'Published ingredients used in current products.', 'Shop by Ingredient', 'Shop Kashmora products by ingredient.', 'recommended', true),
  ('brand', 'Shop by Brand', 'Browse published brands.', 'Published brands with available products.', 'Shop by Brand', 'Shop Kashmora products by brand.', 'recommended', true),
  ('offers', 'Offers', 'Products currently on offer.', 'Published products with a selling price below MRP.', 'Offers', 'Shop current Kashmora offers.', 'highest-discount', true),
  ('best-sellers', 'Best Sellers', 'The most purchased published products.', 'Ranked from recent sales and best-seller flags.', 'Best Sellers', 'Shop Kashmora best sellers.', 'best-sellers', true),
  ('new-arrivals', 'New Arrivals', 'Recently published products.', 'Products marked as new arrivals or recently added.', 'New Arrivals', 'Shop new Kashmora arrivals.', 'new-arrivals', true),
  ('combos', 'Combos and Kits', 'Published combos and kits.', 'Active combo bundles and kit products.', 'Combos and Kits', 'Shop Kashmora combos and kits.', 'recommended', true)
ON CONFLICT (slug) DO NOTHING;

NOTIFY pgrst, 'reload schema';

# Phase 03 — Product management, variants and media

Date: 23 December 2026  
Scope: local Kashmora admin product management. No production deploy.

## What changed

- Add Product and Edit Product now use an 11-section form covering basic information, category-driven beauty attributes, ingredients, usage, variants, media, inventory, manufacturer data, FAQs, related products, and SEO/publishing.
- Existing product IDs, SKUs, prices, stock, images and publication status are preserved. Historical `weight` values were copied into net quantity only. Shipping weight was left empty unless already known.
- Variant records keep their IDs on update so carts and orders continue to resolve.
- Beauty fields load from the selected category and its parents. Makeup brushes do not receive skincare ingredient requirements; moisturisers do not receive lipstick shade fields.
- Claim badges stay unpublished until supporting information is present and an admin approves them.
- Admin list tools add duplication, bulk status changes, CSV export/import with row errors, completion scores and preview.

## Verification

- Apply `supabase/migrations/20261223120000_phase03_product_management.sql`.
- `node --env-file=.env.local --import tsx --test test/phase03-product-management.test.ts test/phase02-catalog.test.ts test/phase01-storefront-baseline.test.ts`

## Remaining for later phases

- Batch and lot inventory workflows.
- Storefront rendering of the new FAQs, claim badges and usage media.
- Production data confirmation and deploy.

# Phase 02 — Category, master data and dynamic attributes

Date: 23 December 2026  
Scope: local Kashmora catalog architecture. No production deploy.

## What changed

- Categories now support hierarchy, merchandising fields, SEO, menu/homepage visibility, and associated attributes.
- Suggested beauty categories were added as inactive master records. Empty categories were not published.
- Existing live categories such as Skin Care, Makeup, Lipstick and Lotion stayed active.
- Beauty master groups reuse `master_groups` / `master_values`.
- Ingredients have their own profile records and stay unpublished until an admin publishes them.
- `AttributeDef` is now a reusable dynamic attribute engine. Child categories inherit parent attributes.
- Customer shop-by routes live under `/shop`.

## Verification

- `node --env-file=.env.local --import tsx --test test/phase02-catalog.test.ts test/phase01-storefront-baseline.test.ts`  
  Result: 9 passed, 0 failed.
- Applicable attributes differ by category: moisturiser uses skin type and formulation; lipstick uses shade and finish; shampoo uses hair type and hair concern; makeup brushes use material and bristle type.
- Storefront `/shop/categories` shows only active categories with published products.
- `/shop/skin-type` stays empty until products are assigned to published skin types.

## Remaining for later phases

- Assign confirmed product attribute values, skin/hair types, concerns and ingredients.
- Shade and size variants.
- Production data confirmation and deploy.

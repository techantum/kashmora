# Phase 01 — Existing application audit and architecture

Date: 23 December 2026  
Scope: local Kashmora app at `d:\Projects\fashion` and public reference `https://kashmora.store/`  
Constraint: no production deploy, no destructive database operations.

## Existing functionality reused

The current Next.js App Router application already provides catalog, cart, checkout, payments, shipping, orders, returns, coupons, CMS, newsletter, reviews, inventory lots, combos, abandoned carts, and admin reporting. Phase 01 reused those modules and did not recreate them.

## Module audit

| Module | Status | Notes |
| --- | --- | --- |
| Authentication and authorisation | Available | JWT + refresh tokens. Roles: `super_admin`, `admin`, `customer`. Seller portal redirects to admin. |
| Admin users and permissions | Available but requires enhancement | Static RBAC maps. DB `Permission` tables are not the runtime source. |
| Customer management | Available but requires enhancement | Users, profile, addresses, segments. Some routes still trust `x-user-id`. |
| Category and subcategory | Available | `Category.parentId`. Current catalog has 9 flat categories and no subcategories. |
| Product management | Available | Admin console, bulk upload, publish flags, SEO fields. |
| Product attributes | Available but requires enhancement | `AttributeDef` exists. `ProductAttributeValue` is unused. 0 attribute rows locally. |
| Product variants | Available | Schema and admin UI exist. Current catalog has 0 variants. |
| Product images and videos | Available but requires enhancement | Images and fallback exist. Product `videoUrl` is not clearly persisted. |
| Pricing and discounts | Available | Base/sale price, promotions, offers engine. |
| Inventory | Available but requires enhancement | Lots/FIFO APIs exist. Local lot count is 0. Storefront uses `totalStock`. |
| Search and filters | Available but requires enhancement | Server `q` plus client filters after bulk fetch. |
| Wishlist | Available but requires enhancement | localStorage first. Favorites API probes missing tables. |
| Shopping cart | Available | localStorage cart. Compatible with current checkout. |
| Checkout | Available | Address, coupons, offers, shipping slabs. |
| Payment gateway | Requires external integration | Razorpay / Stripe / mock already wired. |
| Shipping and delivery | Requires external integration | Slab shipping + Shiprocket. |
| Order management | Available | Admin and customer order flows. |
| Returns and refunds | Available | v1/v2 return paths and finance refunds. |
| Coupons and offers | Available but requires enhancement | Overlapping coupon/promotion systems. |
| Customer reviews | Available | DB reviews with moderation. Local published review count is 0. Homepage falls back to CMS beauty tips. |
| Homepage management | Available | CMS sections drive the homepage. |
| CMS and static pages | Available | About, FAQ, contact, terms, privacy, shipping, returns. |
| Blogs and news | Available but requires enhancement | News items live in home CMS JSON, not a blog table. |
| Notifications | Available but requires enhancement | Email/SMS exist. In-app `Notification` has no producers. |
| Newsletter | Available | Subscribe API + admin inbox tab. |
| SEO | Available but requires enhancement | Global metadata exists. Product/CMS meta, sitemap, and robots are weak. |
| Reports and analytics | Available | Sales, top products, enterprise reports, snapshots. |

## Verified issues

Confirmed on local DB and live `kashmora.store` APIs before correction:

1. All 8 products stored `weight = "100 g"`.
2. Storefront labelled that field as net weight / pack size.
3. Velvet Matte Lipstick used slug `lip-gloss`.
4. Foundation brushes were assigned to Powder.
5. Active Original Deodorant was assigned to Lotion.
6. Homepage featured shelf used source `new`, repeating the same catalog as later shelves.
7. Generic headings: `Awesome & Unique Features`, `Trend In Fashion`.
8. Partner logos used unrelated spa names.
9. Powder category image is a foundation brush.
10. Product descriptions are short generic copy.
11. No published customer reviews.
12. Currency formatting mixed `₹`, `Rs.`, and `INR`.
13. Related products used broad `cosmetics` / `makeup` overlap.

## Low-risk corrections completed locally

- Hid placeholder `100 g` on PDP, cart, checkout, profile, and cart drawer. Did not invent replacement quantities. DB still stores `100 g` until confirmed pack sizes are supplied.
- Relabelled remaining pack-size display from `Net wt.` to `Pack size`.
- Renamed lipstick slug to `velvet-matte-lipstick` and added a permanent redirect from `/product/lip-gloss`.
- API `GET /api/v1/products/by-slug/lip-gloss` resolves the canonical product.
- Removed Powder from the two brush products and Lotion from deodorant.
- Hid empty categories on the homepage special-category rail.
- Featured homepage shelf now uses source `featured` and title `Featured products`.
- Promotion heading changed to `The beauty edit`.
- Cleared unverified spa partner items so the section no longer renders.
- Homepage prices now use INR formatting.
- Related products prefer specific categories.
- Admin new-product variant defaults no longer start at `250g`.
- Seed script updated so a fresh local seed does not reintroduce these defects.

Live production data was not changed.

## Corrections requiring business confirmation

- Actual net quantity / pack size for every SKU.
- Whether Powder should stay active with no products, or receive real powder products.
- Whether Herbal Facial Moisturiser should remain in Lotion.
- Richer product descriptions, ingredients, and claims.
- Real partner brands, if that homepage section should return.
- Powder category image, currently a brush photo.
- Facial category image, currently a spa photo.

## Architecture classification

| Requirement | Classification |
| --- | --- |
| Dynamic product attributes | Available but requires enhancement |
| Category-specific product fields | Missing |
| Beauty master data | Missing. Master-data module exists and can be reused. |
| Product variants | Available but requires enhancement |
| Batch-based inventory | Available but requires enhancement |
| Product content sections | Available but requires enhancement |
| Customer reviews | Available |
| Product recommendations | Available but requires enhancement |
| Beauty routines | Missing |
| Bundles and kits | Available but requires enhancement |
| Customer beauty profiles | Missing |
| Promotional rules | Available but requires enhancement |
| Reporting | Available but requires enhancement |

## Database enhancement plan

Keep existing `Product`, `ProductVariant`, `ProductCategory`, `Order`, `OrderItem`, `InventoryStockLot`, and payment tables. Add only backward-compatible columns/tables:

1. `Product.netQuantity` and `Product.netQuantityUnit`, leaving `weight` for shipping until a dedicated shipping-weight field is confirmed.
2. Reuse `AttributeDef` / `ProductAttributeValue` and add category-to-attribute mapping.
3. Beauty master groups for skin type, concern, ingredient, finish, coverage, SPF.
4. Optional `ProductSlugRedirect` table if more slug changes are needed. Current lipstick alias is handled in code + redirect.
5. Do not rewrite historical order items.

No migration was applied in Phase 01 beyond local content corrections.

## Module dependencies

- Beauty attributes depend on master data and category mapping.
- PDP content sections depend on existing `product_sections`.
- Batch inventory depends on lots already in schema, plus checkout allocation.
- Recommendations depend on corrected categories and attributes.
- Routines and beauty profiles depend on attributes and customer accounts.
- Reporting depends on stable catalog fields.

## Testing completed

- `node --import tsx --test test/phase01-storefront-baseline.test.ts src/server/modules/site/shop-content.test.ts src/server/modules/site/brand.test.ts`  
  Result: 11 passed, 0 failed.
- Local API: `/api/v1/products/by-slug/lip-gloss` returned slug `velvet-matte-lipstick`.
- Local redirect: `/product/lip-gloss` returned `308` to `/product/velvet-matte-lipstick`.
- Browser: homepage no longer shows Powder or spa partners; featured shelf shows 4 featured products; lipstick PDP shows no `100 g`; cart shows no `100 g` or `Net wt.`; `/products?category=powder` shows `0 products` / `No matching products`.

## Pending dependencies

- Business confirmation of pack sizes, Powder, Lotion assignment, descriptions, and partner content.
- Approval before any live data change or deploy.
- Payment and shipping remain existing external integrations.

## Remaining issues

- Local and live product rows still store `weight = "100 g"` until confirmed values exist.
- Powder is now an empty active category.
- Featured and Trending homepage tabs can still share the same featured products.
- Live `kashmora.store` still has the pre-correction catalog.
- Mixed `Rs.` formatting remains on some admin and checkout totals.
- Seller portal remains redirected to admin.
- Wishlist persistence and `x-user-id` auth gaps remain.
- Automated browser overlay reported a ShopNav hydration warning; this matches the existing inspector `data-cursor-ref` noise and was not treated as a catalog defect.

## Recommended next phase

Phase 02: beauty master data and dynamic attributes, after pack-size and category confirmation. Do not start shade variants or routines until those masters exist.

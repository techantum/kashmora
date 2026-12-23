# Phase 06 — Product discovery, search and filters

Date: 23 December 2026  
Scope: local Kashmora storefront discovery. No production deploy.

## What changed

- Shop All, category pages and search results now use a shared listing page with breadcrumbs, heading, optional banner, description, product count, filters, sorting, active chips, clear-all, pagination and an empty state.
- Filters are generated from live catalog data: category, price, discount, availability and any assigned beauty attributes that currently have matching products. Empty filters stay hidden.
- Multi-select filters, price range and sort are stored in the URL, so refresh and browser back keep the same listing.
- Filter counts ignore the current facet and apply the other active filters. Availability uses sellable batch stock on the product or its variants.
- Sorting uses actual price, discount, rating, sales quantity, best-seller flags, new-arrival flags and created dates.
- Product cards show image, hover image when a second image exists, brand, benefit, skin type, net quantity, rating, MRP, selling price, discount, shade/size counts, wishlist, cart or Select Options, out-of-stock state and badges.
- Search matches name, SKU, category, brand, ingredients, concerns, benefits and tags. It also uses admin synonyms and light spelling tolerance. The overlay shows thumbnails, categories, ingredients, concerns, recent searches, popular searches and recommendations when nothing matches.
- Unsuccessful searches are stored for admin review.
- Landing pages exist for skin type, hair type, concern, ingredient, brand, offers, best sellers, new arrivals, and combos and kits. Each can store title, intro, SEO and default sort.
- Mobile listing uses a sticky filter/sort bar and a filter drawer.
- Admin discovery settings live at `/admin/discovery` for filter visibility and order, category-specific filters, synonyms, card attributes, default sort, badges and landing content.

## Verification

- Apply `supabase/migrations/20261223160000_phase06_discovery.sql`.
- `node --import tsx --test test/phase06-discovery.test.ts test/phase01-storefront-baseline.test.ts`
- Browser: `/products`, Makeup filter URL update, `/products?search=lipstik`, `/shop/category/skin-care`, `/shop/offers`, mobile filter drawer.

## Remaining for later phases

- Assign published skin types, concerns, ingredients, brands and shade variants so those filters can appear.
- Production data confirmation and deploy.

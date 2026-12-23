# Phase 07 — Beauty product details page

Date: 23 December 2026  
Scope: local Kashmora storefront product details. No production deploy.

## What changed

- The product details page now uses a two-column beauty layout with gallery zoom, swipeable media, purchase controls, PIN-code delivery check, shipping and return notes, and a mobile sticky Add to Cart / Buy Now bar.
- Storefront product-by-slug responses include a public PDP payload: brand, approved claims, published FAQs, usage, ingredients, certifications, relations, media roles, variant attributes and review aggregates.
- Variant selection supports size, volume, weight, shade, colour, pack, fragrance and custom attributes. Invalid combinations are not offered. Unavailable shades stay visible and disabled.
- Price, MRP, discount, SKU, gallery, net quantity, stock, offers and ingredient rows update from the selected variant.
- Empty headings, placeholder pack sizes such as `100 g`, fake ratings, unpublished FAQs, unapproved claims and unsubstantiated results stay hidden.
- Selected variant IDs and labels continue through cart, checkout, order confirmation storage, order history and invoices.

## Verification

- `node --import tsx --test test/phase07-pdp.test.ts test/phase01-storefront-baseline.test.ts`
- Browser: `/product/moisturiser`, `/product/velvet-matte-lipstick`, `/product/mascara`, `/product/face-pack`, `/product/foundation-brush`, PIN check `110001`, mobile sticky actions.

## Catalog notes

- Live published products are currently simple items. Shade, size and stock-out states are implemented and covered by unit tests, but the catalog does not yet contain multi-shade, multi-size, shampoo or out-of-stock products.
- Assign real net quantities, ingredients, usage, FAQs, brands and variants in admin so those PDP sections can appear.

## Remaining for later phases

- Publish confirmed beauty attributes, ingredients and shade/size variants.
- Production data confirmation and deploy.

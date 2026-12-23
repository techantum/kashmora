# Phase 05 — Homepage, navigation and brand experience

Date: 23 December 2026  
Scope: local Kashmora storefront and CMS. No production deploy.

## What changed

- The homepage now follows the recommended section order: announcement, header, hero, category, concern, best sellers, skin type, featured products, ingredients, combos, routine, Why Kashmora, reviews, beauty guides, newsletter and footer.
- Each section can be enabled, reordered, titled, subtitled, limited and scheduled from the existing CMS pages.
- Sections with no usable content stay hidden. That currently includes Shop by Concern, Shop by Skin Type, Shop by Ingredients, Combos and Kits, Hair Care and Real Customer Reviews, because no published products, combos or reviews are assigned to those records.
- Product shelves do not repeat the same product. Best sellers are shown first. Remaining featured products appear in Featured Products. The last unused product appears in the routine picks.
- Generic headings and the empty partner-logo section are gone. Headings now use Shop by Category, Our Best Sellers, Kashmora Favourites, Complete Your Beauty Routine and Beauty Tips and Guides.
- The announcement bar supports multiple messages, links, coupon text and start/end dates.
- Navigation uses the requested menu and hides empty categories, concerns, combos and offers. Search, account, wishlist and cart remain.
- Hero slides keep desktop images and can also store a mobile image, CTA, alignment, campaign name and schedule.
- Why Kashmora only shows trust points marked as approved. No unverified certification or award is displayed.
- Beauty guides now have a `/guides` index and article pages with related products and related articles.
- The footer is organised into Shop, Customer Support, About Us, Policies, My Account, contact information, social links and newsletter.
- About, contact, FAQs, shipping, returns, privacy and terms copy now describes the current shopping flow.
- Admin homepage management lives on the CMS Home tab at `/admin/cms`, with draft save, publish and a draft preview at `/admin/cms/preview`. Saving a draft keeps the published homepage live until Publish.

## Verification

- `node --import tsx --test test/phase05-homepage.test.ts test/phase01-storefront-baseline.test.ts src/server/modules/site/shop-content.test.ts`
- Local content update: `node --env-file=.env.local scripts/phase05-homepage-cms.mjs`
- Browser: homepage desktop and mobile, announcement rotation, `/shop/category/skin-care`, `/shop/category/makeup`, `/products?sale=true`, `/guides`, `/news/foundation-finish`, `/admin/cms` and `/admin/cms/preview`.

## Remaining for later phases

- Assign published concerns, skin types and ingredients to products before those homepage sections can appear.
- Add published customer reviews and active combos before those sections can appear.
- Production data confirmation and deploy.

# Phase 08 — Ratings, reviews and customer trust

Date: 23 December 2026  
Scope: local Kashmora reviews, before-and-after results, product trust information and return policy. No production deploy.

## What changed

- Logged-in customers with a delivered order can submit a star rating, title, detailed review, images, videos, purchased variant, and optional skin type, hair type, concern and usage duration.
- Verified purchase is set from delivered order records. One review is allowed per customer per product. New and edited reviews stay pending until moderation.
- Customers can edit their own review for 14 days, vote a review as helpful, and report inappropriate reviews. Submission and edit both return a confirmation message.
- Product pages show average rating, rating and review totals, rating distribution, verified badges, customer media, review date, purchased option, voluntary profile fields, helpful counts, admin replies, filters and sorting.
- Admin review management covers overview, pending, approved, rejected and reported queues, product and customer filters, media status, replies, moderation reasons and history. A review cannot be rejected only because the rating is low.
- Admin can manage before-and-after results with product mapping, images, usage duration, approved description, supporting information, consent and publication status. Published results require consent and are never generated.
- Product pages show available authenticity, manufacturer, claims, certifications, warnings, shelf life, return eligibility and customer support details.
- The returns page now shows a configurable policy for unopened, opened, used, damaged, leaking, incorrect, expired and missing items, plus evidence, refund timelines, replacement and support steps.
- Product-level `allowReturn` is shown on the product, cart, checkout and order details pages, and return requests reject items that are not eligible.

## Verification

- Apply `supabase/migrations/20261223180000_phase08_reviews_trust.sql`.
- `node --import tsx --test test/phase08-reviews-trust.test.ts test/phase07-pdp.test.ts test/phase01-storefront-baseline.test.ts`
- Browser: `/product/moisturiser` reviews and trust, `/cart`, `/checkout`, `/returns`, `/admin/reviews`, `/admin/before-after`, CMS Return & Refund policy fields.

## Remaining for later phases

- Confirm the default return-policy wording with the business before production use.
- Publish real consented before-and-after results and approved product trust fields.
- Production data confirmation and deploy.

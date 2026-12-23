# Phase 04 — Batch, inventory and expiry management

Date: 23 December 2026  
Scope: local Kashmora inventory. No production deploy.

## What changed

- Admin inventory now lives at `/admin/inventory` with overview, product-wise and variant-wise stock, batch management, inward/outward, adjustments, low-stock, out-of-stock, near-expiry, expired, damaged, quarantine, movements, returns, recalls, reports and settings.
- Each product variant can have multiple batches with supplier, purchase reference, dates, quantities, purchase price, location, status and remarks.
- Tools and accessories can be marked non-expiring. Expiry dates are not forced for those batches.
- Checkout reserves eligible stock with FEFO, including partial allocation across batches. Payment success commits the reservation. Failed payments, cancellations and reservation expiry release stock. Duplicate payment or webhook handling cannot deduct the same reservation twice.
- Expired, damaged, recalled and quarantined stock is excluded from sale. A configurable minimum remaining shelf life and near-expiry threshold control eligibility and alerts.
- Existing catalog quantities were migrated into unverified opening batches. Manufacturing and expiry dates were left empty.
- The storefront shows sellable quantity, low-stock and out-of-stock states, shelf-life text, minimum remaining shelf life, and a back-in-stock request. It does not show a dispatch batch expiry date before that batch is assigned.

## Verification

- Apply `supabase/migrations/20261223140000_phase04_batch_inventory.sql`.
- `node --env-file=.env.local --import tsx --test test/phase04-inventory.test.ts test/phase03-product-management.test.ts`

## Remaining for later phases

- Storefront rendering of FAQs, claim badges and usage media from Phase 03.
- Production data confirmation and deploy.

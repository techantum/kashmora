# Kashmora beauty enhancement — implementation checklist

Status key: `done` means frontend, backend, and admin are integrated and verified. Phase 01 does not mark later-phase features complete.

## Phase 01 — Audit and architecture

- [x] Existing application audit
- [x] Verified issue investigation
- [x] Low-risk corrections applied locally
- [x] Architecture classification
- [x] Database and migration plan
- [x] Baseline regression tests
- [ ] Live `kashmora.store` data corrections (blocked: no production deploy in this phase)

## Phase 02 — Category, master data and dynamic attributes

- [x] Hierarchical category management
- [x] Beauty master data groups and values
- [x] Ingredient management
- [x] Dynamic attribute engine with category inheritance
- [x] Shop-by landing routes and published catalog APIs

## Later phases (not started)

- [ ] Confirmed net quantity / pack size, separate from shipping weight
- [ ] Product variants for shades and sizes
- [ ] Batch / expiry inventory tied to checkout allocation
- [ ] Product content sections managed in admin
- [ ] Customer reviews with moderation (no fabricated reviews)
- [ ] Product recommendations
- [ ] Beauty routines
- [ ] Bundles and kits enhancement
- [ ] Customer beauty profiles
- [ ] Promotional rules enhancement
- [ ] Beauty reporting
- [ ] SEO metadata, sitemap, and remaining slug redirects
- [ ] Production data confirmation and deploy

## Business inputs still required

- Confirmed net quantity for every SKU
- Whether Powder remains a category and which products belong in it
- Whether Herbal Facial Moisturiser belongs in Lotion
- Confirmed product descriptions, ingredients, and claims
- Real partner / brand logos, if a partners section is required
- Shade / size variant plan

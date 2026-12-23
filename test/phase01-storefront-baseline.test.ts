import test from "node:test"
import assert from "node:assert/strict"
import {
  displayPackSize,
  formatInr,
  relatedCategorySlugs,
  resolveProductSlug,
} from "../lib/product-display"
import { toStorefrontProduct } from "../lib/storefront-products"

test("legacy lipstick slug resolves to the canonical product URL", () => {
  assert.equal(resolveProductSlug("lip-gloss"), "velvet-matte-lipstick")
  assert.equal(resolveProductSlug("Velvet-Matte-Lipstick"), "velvet-matte-lipstick")
  assert.equal(resolveProductSlug("mascara"), "mascara")
})

test("placeholder pack sizes are hidden instead of shown as net quantity", () => {
  assert.equal(displayPackSize("100 g"), "")
  assert.equal(displayPackSize("100g"), "")
  assert.equal(displayPackSize(""), "")
  assert.equal(displayPackSize("30 ml"), "30 ml")
})

test("related products prefer specific categories over cosmetics and makeup", () => {
  assert.deepEqual(relatedCategorySlugs(["cosmetics", "makeup", "lipstick"]), ["lipstick"])
  assert.deepEqual(relatedCategorySlugs(["makeup", "cosmetics"]), ["makeup", "cosmetics"])
})

test("storefront mapping keeps database slug, price and empty description", () => {
  const product = toStorefrontProduct({
    id: "1",
    name: "Velvet Matte Lipstick",
    sku: "BEAUTY-4",
    slug: "velvet-matte-lipstick",
    price: 289,
    spiceLevel: null,
    preparationType: null,
    weight: "100 g",
    categories: [{ category: { slug: "lipstick" } }],
  })
  assert.equal(product.slug, "velvet-matte-lipstick")
  assert.equal(product.price, 289)
  assert.equal(product.description, "")
  assert.equal(displayPackSize(product.weight), "")
})

test("INR formatting uses the Indian currency locale", () => {
  assert.match(formatInr(738), /₹|INR/)
  assert.match(formatInr(738), /738/)
})

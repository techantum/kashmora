import test from "node:test"
import assert from "node:assert/strict"
import { combinationKeyOf } from "../src/server/modules/products/product-management.types"
import { computeCompletion } from "../src/server/modules/products/product-management.service"
import { categoryIsTool, categoryNeedsIngredients, combinationKey, emptyVariant } from "../components/dashboard/product-form/types"
import { pgQuery } from "../src/server/db/pg"

test("variant combination keys stay unique across shade and size", () => {
  const rose = combinationKeyOf({ shade: "Rose", size: "50ml" }, "fallback")
  const nude = combinationKeyOf({ shade: "Nude", size: "50ml" }, "fallback")
  assert.notEqual(rose, nude)
  const first = emptyVariant("SKU-1")
  first.shade = "Rose"
  first.size = "50ml"
  const second = emptyVariant("SKU-2")
  second.shade = "Rose"
  second.size = "50ml"
  assert.equal(combinationKey(first), combinationKey(second))
})

test("tool categories do not require skincare ingredients", () => {
  assert.equal(categoryIsTool(["material", "bristle_type", "net_quantity"]), true)
  assert.equal(categoryNeedsIngredients(["material", "bristle_type"]), false)
  assert.equal(categoryNeedsIngredients(["skin_type", "formulation"]), true)
})

test("completion scoring reports missing catalog fields without inventing values", () => {
  const empty = computeCompletion({})
  assert.ok(empty.completionScore < 100)
  assert.ok(empty.missingFields.includes("Manufacturer"))
  const filled = computeCompletion({
    name: "Velvet Lipstick",
    sku: "LIP-1",
    slug: "velvet-lipstick",
    description: "A matte lipstick.",
    thumbnail: "/image.jpg",
    price: 499,
    categoryId: "cat",
    brandId: "brand",
    shortDescription: "Matte colour.",
    shelfLife: "24 months",
    manufacturerName: "Kashmora Labs",
    countryOfOrigin: "India",
    netQuantity: "3.5",
  })
  assert.equal(filled.completionScore, 100)
  assert.deepEqual(filled.missingFields, [])
})

test("phase 03 product columns exist and existing rows keep their identifiers", async () => {
  const columns = await pgQuery<Array<{ column_name: string }>>(
    `
      SELECT column_name
      FROM information_schema.columns
      WHERE table_name = 'Product'
        AND column_name IN ('shortDescription', 'netQuantity', 'shippingWeight', 'isNewArrival', 'completionScore')
    `,
  )
  assert.equal(columns.length, 5)
  const products = await pgQuery<Array<{ id: string; sku: string; name: string }>>(
    `SELECT id, sku, name FROM "Product" ORDER BY "createdAt" ASC LIMIT 1`,
  )
  if (products[0]) {
    assert.ok(products[0].id)
    assert.ok(products[0].sku)
    assert.ok(products[0].name)
  }
})

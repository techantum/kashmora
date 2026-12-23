import test from "node:test"
import assert from "node:assert/strict"
import {
  buildFilters,
  defaultSettings,
  expandQuery,
  matchesFilters,
  matchesSearch,
  sortProducts,
} from "../src/server/modules/discovery/discovery.engine"
import { parseListingSearch, listingSearchToParams } from "../lib/discovery"
import type { DiscoveryProduct, FilterKey } from "../src/server/modules/discovery/discovery.types"
import { FILTER_KEYS } from "../src/server/modules/discovery/discovery.types"

const emptyFacets = () => Object.fromEntries(FILTER_KEYS.map((key) => [key, [] as string[]])) as Record<FilterKey, string[]>

const product = (overrides: Omit<Partial<DiscoveryProduct>, "facets"> & { facets?: Partial<Record<FilterKey, string[]>> }): DiscoveryProduct => ({
  id: "1",
  name: "Velvet Matte Lipstick",
  slug: "velvet-matte-lipstick",
  sku: "BEAUTY-4",
  productKind: "variant",
  brand: "Kashmora",
  brandSlug: "kashmora",
  image: "/fallback-product.png",
  secondaryImage: null,
  gallery: [],
  price: 289,
  oldPrice: 399,
  finalPrice: 289,
  discountPercent: 28,
  stock: 4,
  stockStatus: "in_stock",
  available: true,
  isBestSeller: true,
  isFeatured: false,
  isNewArrival: false,
  isCombo: false,
  createdAt: "2026-12-01T00:00:00.000Z",
  salesQty: 12,
  rating: 4.5,
  reviewCount: 8,
  netQuantity: "3.5 g",
  primaryBenefit: "Long-wear colour",
  skinTypes: [],
  shadeCount: 2,
  sizeCount: 1,
  requiresSelection: true,
  badges: [],
  category: "lipstick",
  categorySlugs: ["lipstick", "makeup"],
  subcategorySlugs: ["lipstick"],
  tags: ["matte"],
  searchText: "Velvet Matte Lipstick BEAUTY-4 lipstick kashmora matte",
  facets: { ...emptyFacets(), category: ["makeup"], subcategory: ["lipstick"], brand: ["kashmora"], shade: ["ruby", "nude"], ...(overrides.facets ?? {}) },
  variants: [
    { id: "v1", name: "Ruby", sku: "BEAUTY-4-R", price: 289, mrp: 399, stock: 4, isDefault: true, weight: "3.5 g", discountPercent: 28, attributes: { shade: "ruby" } },
    { id: "v2", name: "Nude", sku: "BEAUTY-4-N", price: 289, mrp: 399, stock: 0, isDefault: false, weight: "3.5 g", discountPercent: 28, attributes: { shade: "nude" } },
  ],
  labels: [],
  description: "",
  weight: "3.5 g",
  status: "published",
  ...overrides,
})

test("search matches sku, synonyms and light spelling mistakes", () => {
  const lipstick = product({})
  const synonyms = [{ term: "lipstick", synonyms: ["lip colour"] }]
  assert.equal(matchesSearch(lipstick, "BEAUTY-4", synonyms), true)
  assert.equal(matchesSearch(lipstick, "lip colour", synonyms), true)
  assert.equal(matchesSearch(lipstick, "lipstik", synonyms), true)
  assert.equal(matchesSearch(lipstick, "shampoo", synonyms), false)
  assert.ok(expandQuery("lip colour", synonyms).includes("lipstick"))
})

test("filters use variant facets and sellable availability", () => {
  const lipstick = product({})
  assert.equal(matchesFilters(lipstick, { filters: { shade: ["ruby"] } }), true)
  assert.equal(matchesFilters(lipstick, { filters: { availability: ["in-stock"] } }), true)
  assert.equal(matchesFilters(product({ available: false, stock: 0 }), { filters: { availability: ["in-stock"] } }), false)
  assert.equal(matchesFilters(lipstick, { filters: { discount: ["20"] } }), true)
  assert.equal(matchesFilters(lipstick, { filters: {}, categorySlug: "makeup" }), true)
  assert.equal(matchesFilters(lipstick, { filters: {}, categorySlug: "shampoo" }), false)
})

test("sort uses price, rating, discount and sales data", () => {
  const cheap = product({ id: "a", name: "A", finalPrice: 100, rating: 3, discountPercent: 10, salesQty: 1 })
  const premium = product({ id: "b", name: "B", finalPrice: 500, rating: 4.8, discountPercent: 40, salesQty: 20 })
  assert.equal(sortProducts([premium, cheap], "price-low-high")[0].id, "a")
  assert.equal(sortProducts([cheap, premium], "highest-rated")[0].id, "b")
  assert.equal(sortProducts([cheap, premium], "highest-discount")[0].id, "b")
  assert.equal(sortProducts([cheap, premium], "best-sellers")[0].id, "b")
})

test("filter counts ignore the current facet and hide empty filters", () => {
  const catalog = [
    product({ id: "1", facets: { brand: ["kashmora"], shade: ["ruby"] } }),
    product({ id: "2", name: "Serum", brandSlug: "other", available: true, facets: { brand: ["other"], shade: [] } }),
  ]
  const filters = buildFilters(catalog, { filters: { brand: ["kashmora"] } }, defaultSettings())
  const brand = filters.find((item) => item.key === "brand")
  const shade = filters.find((item) => item.key === "shade")
  assert.ok(brand?.options.some((option) => option.value === "other" && option.count === 1))
  assert.ok(shade?.options.some((option) => option.value === "ruby"))
  assert.equal(filters.some((item) => item.key === "hairType"), false)
})

test("listing query params survive multi-select filters and sorting", () => {
  const parsed = parseListingSearch(new URLSearchParams("search=serum&brand=kashmora,other&sort=price-low-high&page=2&priceMin=100"))
  assert.equal(parsed.q, "serum")
  assert.deepEqual(parsed.filters.brand, ["kashmora", "other"])
  assert.equal(parsed.sort, "price-low-high")
  assert.equal(parsed.page, 2)
  const next = listingSearchToParams(parsed)
  assert.equal(next.get("brand"), "kashmora,other")
  assert.equal(next.get("sort"), "price-low-high")
})

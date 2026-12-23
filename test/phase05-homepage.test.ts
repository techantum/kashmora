import test from "node:test"
import assert from "node:assert/strict"
import { shopSections, inSchedule } from "../lib/shop-content"
import { buildStorefrontNav, pickSectionProducts, resolveHomepage } from "../lib/homepage"
import type { StorefrontProduct } from "../lib/storefront-products"

const product = (id: string, flags: Partial<StorefrontProduct> = {}): StorefrontProduct =>
  ({
    id,
    name: id,
    slug: id,
    sku: id,
    productKind: "simple",
    price: 100,
    oldPrice: 100,
    description: "",
    image: "/beauty/editorial.webp",
    status: "published",
    gallery: [],
    amazonLink: null,
    videoUrl: null,
    weight: "",
    type: "veg",
    spiceLevel: null,
    preparationType: null,
    category: "makeup",
    labels: [],
    features: [],
    details: [],
    sections: [],
    variants: [],
    ...flags,
  }) as StorefrontProduct

test("scheduled CMS items stay hidden outside their campaign window", () => {
  assert.equal(inSchedule("2099-01-01", undefined, new Date("2026-12-23")), false)
  assert.equal(inSchedule(undefined, "2020-01-01", new Date("2026-12-23")), false)
  const sections = shopSections(
    {
      status: "published",
      sections: [
        {
          sectionType: "hero",
          contentJson: {
            items: [
              { title: "Live", image: "/beauty/hero.webp", startAt: "2020-01-01" },
              { title: "Future", image: "/beauty/hero.webp", startAt: "2099-01-01" },
            ],
          },
        },
      ],
    },
    "Kashmora",
  )
  assert.equal(sections.hero?.items.length, 1)
  assert.equal(sections.hero?.items[0]?.title, "Live")
})

test("homepage product shelves do not repeat the same products", () => {
  const catalog = [
    product("a", { isBestSeller: true, isFeatured: true }),
    product("b", { isBestSeller: true }),
    product("c", { isFeatured: true }),
    product("d", { isFeatured: true }),
  ]
  const used = new Set<string>()
  const bestsellers = pickSectionProducts(catalog, { items: [], limit: 8 }, used, (item) => Boolean(item.isBestSeller))
  const featured = pickSectionProducts(catalog, { items: [], limit: 8 }, used, (item) => Boolean(item.isFeatured))
  assert.deepEqual(bestsellers.map((item) => item.id), ["a", "b"])
  assert.deepEqual(featured.map((item) => item.id), ["c", "d"])
})

test("empty catalog-driven homepage sections stay hidden", () => {
  const blocks = resolveHomepage(
    {
      hero: { title: "Hero", items: [{ title: "Slide", image: "/beauty/hero.webp", url: "/shop/category/skin-care", label: "Shop" }] },
      concerns: { title: "Shop by Concern", items: [] },
      reviews: { title: "Real Customer Reviews", items: [] },
      newsletter: { title: "Join Our Newsletter", items: [] },
    },
    ["hero", "concerns", "reviews", "newsletter"],
    {
      products: [product("a", { isBestSeller: true })],
      categories: [{ name: "Skin Care", slug: "skin-care", count: 2, image: "/beauty/skin-care.webp" }],
      concerns: [],
      skinTypes: [],
      ingredients: [],
      combos: [],
      reviews: [],
    },
  )
  assert.deepEqual(blocks.map((block) => block.type), ["hero", "newsletter", "categories", "bestsellers"])
  assert.equal(blocks.some((block) => block.type === "concerns" || block.type === "reviews" || block.type === "featured"), false)
})

test("navigation hides empty categories, concerns and combos", () => {
  const nav = buildStorefrontNav({
    items: [
      { title: "Home", url: "/" },
      { title: "Skin Care", category: "skin-care" },
      { title: "Hair Care", category: "hair-care" },
      { title: "Shop by Concern", source: "concerns", url: "/shop/concern" },
      { title: "Combos and Kits", source: "combos", url: "/products?combo=true" },
      { title: "Offers", source: "offers", url: "/products?sale=true" },
    ],
    categories: [{ name: "Skin Care", slug: "skin-care", count: 2 }],
    concerns: [],
    ingredients: [],
    combos: [],
    hasOffers: true,
    hasGuides: true,
  })
  assert.deepEqual(nav.map((item) => item.title), ["Home", "Shop", "Skin Care", "Offers"])
  assert.equal(nav.find((item) => item.title === "Shop")?.url, "/products")
})

test("why Kashmora only keeps verified trust claims", () => {
  const blocks = resolveHomepage(
    {
      why: {
        title: "Why Kashmora",
        items: [
          { title: "Support", description: "Contact page", verified: true },
          { title: "Unverified award", description: "Best brand", verified: false },
        ],
      },
    },
    ["why"],
    {
      products: [],
      categories: [],
      concerns: [],
      skinTypes: [],
      ingredients: [],
      combos: [],
      reviews: [],
    },
  )
  assert.equal(blocks[0]?.section.items.length, 1)
  assert.equal(blocks[0]?.section.items[0]?.title, "Support")
})

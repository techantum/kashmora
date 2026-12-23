import test from "node:test"
import assert from "node:assert/strict"
import {
  discountPercent,
  galleryForVariant,
  ingredientsForVariant,
  isMakeupShadeProduct,
  isToolProduct,
  netQuantityLabel,
  optionAvailability,
  quickInfoItems,
  resolveVariantSelection,
  unitPriceLabel,
  variantAxes,
  variantDisplayName,
} from "../lib/product-pdp"
import { displayPackSize } from "../lib/product-display"
import { toStorefrontProduct } from "../lib/storefront-products"

const lipstickVariants = [
  {
    id: "ruby-35",
    name: "Ruby",
    weight: "3.5 g",
    price: 289,
    sku: "LIP-RUBY-35",
    stock: 4,
    isDefault: true,
    attributes: { shade: "Ruby", size: "3.5 g", colour: "#9b2335" },
    netQuantity: "3.5",
    netQuantityUnit: "g",
  },
  {
    id: "nude-35",
    name: "Nude",
    weight: "3.5 g",
    price: 289,
    sku: "LIP-NUDE-35",
    stock: 0,
    isDefault: false,
    attributes: { shade: "Nude", size: "3.5 g" },
    netQuantity: "3.5",
    netQuantityUnit: "g",
  },
  {
    id: "ruby-50",
    name: "Ruby",
    weight: "5 g",
    price: 349,
    sku: "LIP-RUBY-50",
    stock: 2,
    isDefault: false,
    attributes: { shade: "Ruby", size: "5 g", colour: "#9b2335" },
    netQuantity: "5",
    netQuantityUnit: "g",
  },
]

test("placeholder pack sizes stay hidden on the product page", () => {
  assert.equal(netQuantityLabel({ weight: "100 g", netQuantity: "100 g" }), "")
  assert.equal(displayPackSize("100 g"), "")
  assert.equal(netQuantityLabel({ weight: "30 ml", netQuantity: "30", netQuantityUnit: "ml" }), "30 ml")
})

test("quick information hides empty and tool-irrelevant fields", () => {
  const moisturiser = quickInfoItems({
    categorySlugs: ["skin-care", "lotion"],
    attributes: [{ code: "formulation", name: "Formulation", value: "Cream" }],
    masters: [{ groupKey: "SKIN_TYPE", label: "Dry", value: "dry" }],
    keyBenefits: "Hydrates",
    ingredients: [{ name: "Glycerin", isKey: true }],
    usage: { steps: [], routineStep: "Moisturise" },
  })
  assert.deepEqual(moisturiser.map((item) => item.key), ["skinType", "benefits", "ingredients", "formulation", "routineStep"])

  const brush = quickInfoItems({
    categorySlugs: ["makeup", "brushes"],
    attributes: [
      { code: "material", name: "Material", value: "Synthetic" },
      { code: "texture", name: "Texture", value: "Soft" },
    ],
    masters: [{ groupKey: "SKIN_TYPE", label: "All", value: "all" }],
    keyBenefits: "Should stay hidden for tools",
    ingredients: [{ name: "Should stay hidden", isKey: true }],
    usage: { steps: [] },
  })
  assert.equal(isToolProduct(["brushes"]), true)
  assert.deepEqual(brush.map((item) => item.key), ["texture"])
})

test("variant axes, invalid combinations and unavailable shades", () => {
  const axes = variantAxes(lipstickVariants)
  assert.deepEqual(axes.map((axis) => axis.key), ["size", "shade", "colour"])
  const selected = { shade: "Ruby", size: "3.5 g", colour: "#9b2335" }
  assert.equal(optionAvailability(lipstickVariants, selected, "shade", "Nude").available, false)
  assert.equal(optionAvailability(lipstickVariants, selected, "size", "5 g").exists, true)
  const next = resolveVariantSelection(lipstickVariants, lipstickVariants[0], "size", "5 g")
  assert.equal(next?.id, "ruby-50")
  const missing = resolveVariantSelection(lipstickVariants, lipstickVariants[0], "shade", "Nude")
  assert.equal(missing?.id, "nude-35")
  assert.equal(variantDisplayName(lipstickVariants[0]), "3.5 g · Ruby · #9b2335")
})

test("shade gallery and ingredient information follow the selected variant", () => {
  const gallery = galleryForVariant(
    [
      { url: "/ruby.jpg", variantId: "ruby-35", mediaType: "image" },
      { url: "/nude.jpg", variantId: "nude-35", mediaType: "image" },
      { url: "/shared.jpg", mediaType: "image" },
      { url: "/apply.mp4", mediaType: "video" },
    ],
    ["/fallback.jpg"],
    "ruby-35",
  )
  assert.deepEqual(gallery.images, ["/ruby.jpg", "/shared.jpg"])
  assert.equal(gallery.videos[0]?.url, "/apply.mp4")

  const ingredients = ingredientsForVariant(
    [
      { name: "Wax", variantId: "ruby-35", isKey: true },
      { name: "Oil", variantId: null, isKey: true },
    ],
    "ruby-35",
  )
  assert.deepEqual(ingredients.map((item) => item.name), ["Wax", "Oil"])
})

test("unit price and discount use real quantity and MRP", () => {
  assert.match(unitPriceLabel(300, "30 ml"), /10/)
  assert.equal(discountPercent(289, 399, null), 28)
  assert.equal(isMakeupShadeProduct(["lipstick"], lipstickVariants), true)
})

test("storefront mapping keeps PDP payload and hides video files from the image gallery", () => {
  const product = toStorefrontProduct({
    id: "1",
    name: "Velvet Matte Lipstick",
    sku: "BEAUTY-4",
    slug: "velvet-matte-lipstick",
    price: 289,
    spiceLevel: null,
    preparationType: null,
    images: [
      { url: "/beauty/lip-gloss.webp" },
      { url: "/apply.mp4", mediaType: "video" } as { url: string },
    ],
    pdp: {
      attributes: [],
      masters: [],
      media: [],
      ingredients: [],
      usage: { steps: [] },
      faqs: [],
      claims: [],
      certifications: [],
      relations: [],
      offers: [],
      brandName: "Kashmora",
    },
  })
  assert.equal(product.brand, "Kashmora")
  assert.deepEqual(product.gallery, ["/beauty/lip-gloss.webp"])
})

import test from "node:test"
import assert from "node:assert/strict"
import { wouldCreateCategoryCycle, listCategories } from "../src/server/modules/categories/categories.service"
import { listApplicableAttributes } from "../src/server/modules/attributes/attributes.service"
import { listMasterGroups, listMasterValues } from "../src/server/modules/master/master.service"

const codesOf = async (slug: string) => {
  const categories = await listCategories()
  const category = categories.find((item) => item.slug === slug)
  assert.ok(category, `Missing category ${slug}`)
  const attributes = await listApplicableAttributes([category.id])
  return attributes.map((item) => item.code).sort()
}

test("suggested empty beauty categories stay unpublished", async () => {
  const categories = await listCategories()
  const shampoo = categories.find((item) => item.slug === "shampoo")
  const moisturiser = categories.find((item) => item.slug === "moisturiser")
  assert.equal(shampoo?.isActive, false)
  assert.equal(moisturiser?.isActive, false)
  assert.equal(categories.find((item) => item.slug === "skin-care")?.isActive, true)
})

test("category parent cycles are rejected", async () => {
  const categories = await listCategories()
  const parent = categories.find((item) => item.slug === "skin-care")
  const child = categories.find((item) => item.slug === "moisturiser")
  assert.ok(parent && child)
  assert.equal(await wouldCreateCategoryCycle(parent.id, child.id), true)
  assert.equal(await wouldCreateCategoryCycle(child.id, parent.id), false)
})

test("beauty master groups are reusable and populated", async () => {
  const groups = await listMasterGroups({ activeOnly: true })
  const keys = groups.map((group) => group.key)
  for (const key of ["SKIN_TYPE", "HAIR_TYPE", "SKIN_CONCERN", "HAIR_CONCERN", "BODY_CONCERN", "MEASUREMENT_UNIT"]) {
    assert.ok(keys.includes(key), `Missing master group ${key}`)
  }
  const skinTypes = await listMasterValues("SKIN_TYPE", { activeOnly: true })
  assert.ok(skinTypes.some((item) => item.value === "sensitive"))
})

test("the same attribute engine supports moisturiser, lipstick, shampoo and brushes", async () => {
  const moisturiser = await codesOf("moisturiser")
  const lipstick = await codesOf("lipstick")
  const shampoo = await codesOf("shampoo")
  const brushes = await codesOf("makeup-brushes")

  assert.ok(moisturiser.includes("skin_type"))
  assert.ok(moisturiser.includes("formulation"))
  assert.equal(moisturiser.includes("shade"), false)
  assert.equal(moisturiser.includes("bristle_type"), false)

  assert.ok(lipstick.includes("shade"))
  assert.ok(lipstick.includes("finish"))
  assert.equal(lipstick.includes("hair_type"), false)

  assert.ok(shampoo.includes("hair_type"))
  assert.ok(shampoo.includes("hair_concern"))
  assert.equal(shampoo.includes("shade"), false)

  assert.ok(brushes.includes("bristle_type"))
  assert.ok(brushes.includes("material"))
  assert.equal(brushes.includes("skin_type"), false)
})

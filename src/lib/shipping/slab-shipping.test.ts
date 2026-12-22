import test from "node:test"
import assert from "node:assert/strict"
import {
  calculateShipping,
  matchShippingSlab,
  totalPacksFromCheckoutLines,
  assertShippingWithinSlabCap,
  assertShippingMatchesSlab,
} from "@/src/lib/shipping/slab-shipping"

const expectCharge = (
  packs: number,
  charge: number,
  opts?: { freeLargeOrder?: boolean },
) => {
  const r = calculateShipping(packs)
  assert.equal(r.chargeInr, charge, `packs=${packs}`)
  assert.equal(r.usedHighestSlabFallback, false, `usedHighestSlabFallback packs=${packs}`)
  assert.equal(r.freeLargeOrderShipping, opts?.freeLargeOrder ?? false, `freeLargeOrder packs=${packs}`)
}

test("slab charges (spec table)", () => {
  expectCharge(1, 125)
  expectCharge(2, 125)
  expectCharge(3, 125)
  expectCharge(4, 250)
  expectCharge(5, 250)
  expectCharge(6, 250)
  expectCharge(7, 450)
  expectCharge(18, 450)
  expectCharge(19, 550)
  expectCharge(24, 550)
  expectCharge(30, 550)
})

test("31+ packs: free shipping", () => {
  expectCharge(31, 0, { freeLargeOrder: true })
  expectCharge(100, 0, { freeLargeOrder: true })
})

test("zero or invalid packs => no charge", () => {
  assert.equal(calculateShipping(0).chargeInr, 0)
  assert.equal(calculateShipping(-3).chargeInr, 0)
})

test("matchShippingSlab edge boundaries", () => {
  assert.equal(matchShippingSlab(3).slab?.chargeInr, 125)
  assert.equal(matchShippingSlab(4).slab?.chargeInr, 250)
  assert.equal(matchShippingSlab(6).slab?.chargeInr, 250)
  assert.equal(matchShippingSlab(7).slab?.chargeInr, 450)
  assert.equal(matchShippingSlab(30).slab?.chargeInr, 550)
  assert.equal(matchShippingSlab(31).slab, null)
})

test("shipping cap allows discounted or free shipping", () => {
  assert.equal(assertShippingWithinSlabCap(0, 5).ok, true)
  assert.equal(assertShippingWithinSlabCap(100, 5).ok, true)
  assert.equal(assertShippingWithinSlabCap(300, 5).ok, false)
})

test("large-order free cap: only zero shipping allowed when packs > 30", () => {
  assert.equal(assertShippingWithinSlabCap(0, 40).ok, true)
  assert.equal(assertShippingWithinSlabCap(1, 40).ok, false)
})

test("strict slab match helper", () => {
  assert.equal(assertShippingMatchesSlab(250, 5).ok, true)
  assert.equal(assertShippingMatchesSlab(125, 5).ok, false)
  assert.equal(assertShippingMatchesSlab(0, 40).ok, true)
  assert.equal(assertShippingMatchesSlab(550, 40).ok, false)
})

test("totalPacksFromCheckoutLines sums quantities", () => {
  assert.equal(
    totalPacksFromCheckoutLines([
      { quantity: 2 },
      { quantity: 3 },
    ]),
    5,
  )
})

import {
  SHIPROCKET_SERVICEABILITY_PLACEHOLDER_DECLARED_VALUE_INR,
  SHIPROCKET_SERVICEABILITY_PLACEHOLDER_WEIGHT_KG,
  PACKS_FREE_SHIPPING_ABOVE,
  SHIPPING_MIN_PACKS,
  SHIPPING_SLABS,
  type ShippingSlab,
} from "@/src/lib/shipping/slab-shipping.constants"

export type ShippingBreakdown = {
  totalPacks: number
  chargeInr: number
  slab: ShippingSlab | null
  /**
   * Kept for API backward compatibility; always false (no “charge highest slab” fallback).
   * Large orders use {@link freeLargeOrderShipping} instead.
   */
  usedHighestSlabFallback: boolean
  /** True when pack count is above {@link PACKS_FREE_SHIPPING_ABOVE} — shipping is ₹0. */
  freeLargeOrderShipping: boolean
}

export const matchShippingSlab = (
  totalPacks: number,
): { slab: ShippingSlab | null } => {
  const n = Math.floor(Number(totalPacks))
  if (!Number.isFinite(n) || n < SHIPPING_MIN_PACKS) {
    return { slab: null }
  }
  if (n > PACKS_FREE_SHIPPING_ABOVE) {
    return { slab: null }
  }
  for (const slab of SHIPPING_SLABS) {
    if (n >= slab.minQty && n <= slab.maxQty) {
      return { slab }
    }
  }
  return { slab: null }
}

/** @alias calculateShipping — centralized slab shipping (COD and prepaid). */
export const calculateShipping = (totalPacks: number): ShippingBreakdown => {
  const n = Math.floor(Number(totalPacks))
  if (!Number.isFinite(n) || n < SHIPPING_MIN_PACKS) {
    return {
      totalPacks: Math.max(0, n),
      chargeInr: 0,
      slab: null,
      usedHighestSlabFallback: false,
      freeLargeOrderShipping: false,
    }
  }
  const freeLargeOrderShipping = n > PACKS_FREE_SHIPPING_ABOVE
  const { slab } = matchShippingSlab(n)
  const chargeInr = freeLargeOrderShipping ? 0 : slab?.chargeInr ?? 0
  return {
    totalPacks: n,
    chargeInr,
    slab: freeLargeOrderShipping ? null : slab,
    usedHighestSlabFallback: false,
    freeLargeOrderShipping,
  }
}

export const totalPacksFromCheckoutLines = (
  items: Array<{ quantity: number }>,
): number => {
  let sum = 0
  for (const line of items) {
    const q = Math.floor(Number(line.quantity))
    if (!Number.isFinite(q) || q < 1) continue
    sum += q
  }
  return sum
}

const MONEY_EPS = 0.02

/** Ensures customer is never charged above the slab cap; allows free/discounted shipping from offers. */
export const assertShippingWithinSlabCap = (
  claimedShipping: number,
  totalPacks: number,
): { ok: true; slabCapInr: number } | { ok: false; slabCapInr: number; message: string } => {
  const { chargeInr: cap } = calculateShipping(totalPacks)
  const claimed = Number(claimedShipping)
  if (!Number.isFinite(claimed) || claimed < 0) {
    return { ok: false, slabCapInr: cap, message: "Invalid shipping charge." }
  }
  if (claimed > cap + MONEY_EPS) {
    return {
      ok: false,
      slabCapInr: cap,
      message: "Shipping charge exceeds the allowed rate. Please refresh checkout.",
    }
  }
  return { ok: true, slabCapInr: cap }
}

/** Strict equality against slab (e.g. regression tests, admin tools). */
export const assertShippingMatchesSlab = (
  claimedShipping: number,
  totalPacks: number,
): { ok: true; expected: number } | { ok: false; expected: number; message: string } => {
  const { chargeInr } = calculateShipping(totalPacks)
  const claimed = Number(claimedShipping)
  if (!Number.isFinite(claimed) || claimed < 0) {
    return { ok: false, expected: chargeInr, message: "Invalid shipping charge." }
  }
  if (Math.abs(claimed - chargeInr) > MONEY_EPS) {
    return {
      ok: false,
      expected: chargeInr,
      message: "Shipping charge does not match server pricing. Please refresh checkout.",
    }
  }
  return { ok: true, expected: chargeInr }
}

export const shiprocketServiceabilityPayload = (input: {
  pickupPostcode: string
  deliveryPostcode: string
  cod: 0 | 1
}) => ({
  pickup_postcode: input.pickupPostcode,
  delivery_postcode: input.deliveryPostcode,
  cod: input.cod,
  weight: SHIPROCKET_SERVICEABILITY_PLACEHOLDER_WEIGHT_KG,
  declared_value: SHIPROCKET_SERVICEABILITY_PLACEHOLDER_DECLARED_VALUE_INR,
})

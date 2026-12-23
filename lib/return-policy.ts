export type ReturnPolicyConfig = {
  requestPeriodDays: number
  unopenedProducts: string
  openedCosmetics: string
  usedProducts: string
  damagedProducts: string
  leakingProducts: string
  incorrectItems: string
  expiredProducts: string
  missingProducts: string
  requiredEvidence: string
  refundTimelines: string
  replacementEligibility: string
  supportProcedure: string
  updatedAt?: string | null
}

export const DEFAULT_RETURN_POLICY: ReturnPolicyConfig = {
  requestPeriodDays: 7,
  unopenedProducts: "Unopened products in original packaging, with seals intact, may be requested for return within the published return period if the product is marked returnable.",
  openedCosmetics: "Opened cosmetic products are generally not eligible for return because of hygiene and safety, unless the item arrived damaged, leaking, expired, incorrect or missing.",
  usedProducts: "Used products are not eligible for return unless they arrived damaged, leaking, expired, incorrect or incomplete.",
  damagedProducts: "Products that arrive damaged may be returned or replaced when the customer reports the issue within the return period and provides the required evidence.",
  leakingProducts: "Products that arrive leaking may be returned or replaced when the customer reports the issue within the return period and provides the required evidence.",
  incorrectItems: "If an incorrect item is delivered, the customer may request a replacement or refund within the return period after providing order and product evidence.",
  expiredProducts: "Expired products delivered to the customer may be returned or replaced when reported within the return period with evidence of the expiry or batch details.",
  missingProducts: "If an item is missing from the delivered order, the customer should contact support within the return period with order details so the case can be verified.",
  requiredEvidence: "Return requests should include the order number, product name, a short description, and clear photos or video of the product, packaging and shipping label where relevant.",
  refundTimelines: "Approved refunds are processed to the original payment method after the returned item is received and inspected. Bank or UPI timelines depend on the payment provider.",
  replacementEligibility: "Replacement is available for damaged, leaking, expired, incorrect or missing items when replacement stock is available. Otherwise an approved refund is issued.",
  supportProcedure: "Customers can raise a return from the order details page or contact customer support with the order number. Support reviews the request against this policy and the product return eligibility.",
}

export const RETURN_POLICY_SECTIONS: Array<{ key: keyof ReturnPolicyConfig; title: string }> = [
  { key: "unopenedProducts", title: "Unopened products" },
  { key: "openedCosmetics", title: "Opened cosmetic products" },
  { key: "usedProducts", title: "Used products" },
  { key: "damagedProducts", title: "Damaged products" },
  { key: "leakingProducts", title: "Leaking products" },
  { key: "incorrectItems", title: "Incorrect items" },
  { key: "expiredProducts", title: "Expired products" },
  { key: "missingProducts", title: "Missing products" },
  { key: "requiredEvidence", title: "Required supporting evidence" },
  { key: "refundTimelines", title: "Refund processing timelines" },
  { key: "replacementEligibility", title: "Replacement eligibility" },
  { key: "supportProcedure", title: "Customer support procedure" },
]

export const isProductReturnable = (allowReturn: boolean | null | undefined) => allowReturn !== false

export const productReturnLabel = (allowReturn: boolean | null | undefined) =>
  isProductReturnable(allowReturn)
    ? "Returns are accepted as per the store return policy."
    : "This product is not eligible for return."

export const mergeReturnPolicy = (input?: Partial<ReturnPolicyConfig> | null): ReturnPolicyConfig => ({
  ...DEFAULT_RETURN_POLICY,
  ...(input ?? {}),
  requestPeriodDays: Math.max(1, Number(input?.requestPeriodDays ?? DEFAULT_RETURN_POLICY.requestPeriodDays) || DEFAULT_RETURN_POLICY.requestPeriodDays),
})

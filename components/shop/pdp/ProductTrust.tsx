import { productReturnLabel } from "@/lib/return-policy"
import type { ProductPdpData } from "@/lib/product-pdp"

export function ProductTrust({
  pdp,
  shelfLife,
  minRemainingShelfLifeDays,
  requiresExpiry,
}: {
  pdp: ProductPdpData
  shelfLife?: string | null
  minRemainingShelfLifeDays?: number | null
  requiresExpiry?: boolean
}) {
  const rows = [
    pdp.authenticityDetails && { label: "Authenticity", value: pdp.authenticityDetails },
    (pdp.manufacturerName || pdp.manufacturerAddress) && {
      label: "Manufacturer",
      value: [pdp.manufacturerName, pdp.manufacturerAddress].filter(Boolean).join(", "),
    },
    pdp.claims.length > 0 && { label: "Product claims", value: pdp.claims.map((item) => item.label).join(" · ") },
    pdp.certifications.length > 0 && {
      label: "Certifications",
      value: pdp.certifications.map((item) => [item.name, item.licenceNumber].filter(Boolean).join(" · ")).join("; "),
    },
    (pdp.usage.precautions || pdp.usage.patchTestInstructions) && {
      label: "Applicable warnings",
      value: [pdp.usage.precautions, pdp.usage.patchTestInstructions].filter(Boolean).join(" "),
    },
    (shelfLife || pdp.periodAfterOpening) && {
      label: "Shelf life",
      value: [
        shelfLife && `Shelf life: ${shelfLife}`,
        pdp.periodAfterOpening && `Period after opening: ${pdp.periodAfterOpening}`,
        requiresExpiry !== false && minRemainingShelfLifeDays != null
          ? `Minimum remaining shelf life for eligible stock: ${minRemainingShelfLifeDays} days.`
          : "",
      ].filter(Boolean).join(" "),
    },
    { label: "Return eligibility", value: productReturnLabel(pdp.allowReturn) },
    (pdp.customerCareEmail || pdp.customerCarePhone) && {
      label: "Customer support",
      value: [pdp.customerCareEmail, pdp.customerCarePhone].filter(Boolean).join(" · "),
    },
  ].filter(Boolean) as Array<{ label: string; value: string }>

  if (!rows.length) return null

  return (
    <section className="mt-12">
      <h2 className="font-heading text-xl font-bold uppercase">Product trust information</h2>
      <dl className="mt-5 grid gap-3 sm:grid-cols-2">
        {rows.map((row) => (
          <div key={row.label} className="border border-neutral-200 p-4">
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-neutral-500">{row.label}</dt>
            <dd className="mt-1 text-sm leading-6 text-neutral-700">{row.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

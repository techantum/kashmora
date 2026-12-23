import { getBrandName } from "@/src/server/modules/site/site-settings"
import { escapeHtml, renderBrandText } from "@/lib/brand"
import BannerSection from "@/components/BannerSection"
import { getCmsPageSafe } from "@/src/server/modules/cms/cms.safe"
import { getReturnPolicy } from "@/src/server/modules/reviews/return-policy.service"
import { RETURN_POLICY_SECTIONS } from "@/lib/return-policy"

export default async function ReturnsPage() {
  const [page, brandName, policy] = await Promise.all([
    getCmsPageSafe("returns"),
    getBrandName(),
    getReturnPolicy(),
  ])

  const sectionData = page?.sections.find((s) => s.sectionType === "return-content")?.contentJson as {
    title?: string
    description?: string
    bgImage?: string
    content?: string
  } | undefined
  let returnsContent = sectionData?.content

  if (!returnsContent || returnsContent.trim() === "<p></p>" || returnsContent.trim() === "<p><br></p>") {
    returnsContent = undefined
  }

  return (
    <div>
      <BannerSection
        title={renderBrandText(sectionData?.title || "Returns", brandName)}
        subtitle={renderBrandText(sectionData?.description || "{{store_name}} returns and refund policy.", brandName)}
        bgImage={sectionData?.bgImage}
      />

      <section className="py-16">
        <div className="mx-auto max-w-5xl space-y-8 px-4 text-muted-foreground">
          <div className="rounded-xl border border-border bg-white p-5 text-foreground">
            <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Return request period</p>
            <p className="mt-2 text-lg font-semibold">{policy.requestPeriodDays} days after delivery</p>
            <p className="mt-2 text-sm text-neutral-600">
              Product-level return eligibility is shown on the product, cart, checkout and order details pages. Items marked not eligible for return cannot be requested for a standard return.
            </p>
          </div>

          <div className="grid gap-4">
            {RETURN_POLICY_SECTIONS.map((section) => {
              const content = String(policy[section.key] ?? "").trim()
              if (!content) return null
              return (
                <article key={section.key} className="rounded-xl border border-border bg-white p-5">
                  <h2 className="font-heading text-lg font-semibold text-foreground">{section.title}</h2>
                  <p className="mt-2 whitespace-pre-line text-sm leading-7">{content}</p>
                </article>
              )
            })}
          </div>

          {returnsContent && (
            <div
              className="prose max-w-none text-black whitespace-pre-wrap [&_p]:min-h-[1.5rem]"
              dangerouslySetInnerHTML={{ __html: renderBrandText(returnsContent, escapeHtml(brandName)) }}
            />
          )}
        </div>
      </section>
    </div>
  )
}

import BannerSection from "@/components/BannerSection";
import { getBrandName } from "@/src/server/modules/site/site-settings";
import { escapeHtml, renderBrandText } from "@/lib/brand";
import { getCmsPageSafe } from "@/src/server/modules/cms/cms.safe";

export default async function ShippingInfoPage() {
  const [page, brandName] = await Promise.all([getCmsPageSafe("shipping"), getBrandName()]);

  const sectionData = page?.sections.find(s => s.sectionType === "shipping-content")?.contentJson as any;
  let shippingContent = sectionData?.content;

  // Treat empty Tiptap editor states as null so the fallback shows
  if (!shippingContent || shippingContent.trim() === "<p></p>" || shippingContent.trim() === "<p><br></p>") {
    shippingContent = null;
  }

  return (
    <div>
      <BannerSection
        title={renderBrandText(sectionData?.title || "Shipping Info", brandName)}
        subtitle={renderBrandText(sectionData?.description || "Delivery timelines and shipping details.", brandName)}
        bgImage={sectionData?.bgImage}
      />

      <section className="py-16">
        <div className="mx-auto max-w-5xl px-4 space-y-6 text-muted-foreground">
          {shippingContent && (
            <div 
              className="prose max-w-none text-black whitespace-pre-wrap [&_p]:min-h-[1.5rem]"
              dangerouslySetInnerHTML={{ __html: renderBrandText(shippingContent, escapeHtml(brandName)) }}
            />
          )}
        </div>
      </section>
    </div>
  );
}

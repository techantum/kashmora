import { getBrandName } from "@/src/server/modules/site/site-settings"
import { escapeHtml, renderBrandText } from "@/lib/brand"
import BannerSection from "@/components/BannerSection";
import { getCmsPageSafe } from "@/src/server/modules/cms/cms.safe";

export default async function ReturnsPage() {
  const [page, brandName] = await Promise.all([getCmsPageSafe("returns"), getBrandName()]);

  const sectionData = page?.sections.find(s => s.sectionType === "return-content")?.contentJson as any;
  let returnsContent = sectionData?.content;

  // Treat empty Tiptap editor states as null so the fallback shows
  if (!returnsContent || returnsContent.trim() === "<p></p>" || returnsContent.trim() === "<p><br></p>") {
    returnsContent = null;
  }

  return (
    <div>
      <BannerSection
        title={renderBrandText(sectionData?.title || "Returns", brandName)}
        subtitle={renderBrandText(sectionData?.description || "{{store_name}} returns and refund policy.", brandName)}
        bgImage={sectionData?.bgImage}
      />

      <section className="py-16">
        <div className="mx-auto max-w-5xl px-4 space-y-6 text-muted-foreground">
          {returnsContent && (
            <div 
              className="prose max-w-none text-black whitespace-pre-wrap [&_p]:min-h-[1.5rem]"
              dangerouslySetInnerHTML={{ __html: renderBrandText(returnsContent, escapeHtml(brandName)) }}
            />
          )}
        </div>
      </section>
    </div>
  );
}

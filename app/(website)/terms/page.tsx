import { getBrandName } from "@/src/server/modules/site/site-settings"
import { escapeHtml, renderBrandText } from "@/lib/brand"
import BannerSection from "@/components/BannerSection";
import { getCmsPageSafe } from "@/src/server/modules/cms/cms.safe";

export default async function TermsPage() {
  const [page, brandName] = await Promise.all([getCmsPageSafe("terms"), getBrandName()]);

  const sectionData = page?.sections.find(s => s.sectionType === "terms-content")?.contentJson as any;
  let termsContent = sectionData?.content;

  // Treat empty Tiptap editor states as null so the fallback shows
  if (!termsContent || termsContent.trim() === "<p></p>" || termsContent.trim() === "<p><br></p>") {
    termsContent = null;
  }

  return (
    <div>
      <BannerSection
        title={renderBrandText(sectionData?.title || "Terms & Conditions", brandName)}
        subtitle={renderBrandText(sectionData?.description || "Please read the terms for using {{store_name}}.", brandName)}
        bgImage={sectionData?.bgImage}
      />

      <section className="py-16">
        <div className="mx-auto max-w-5xl px-4 space-y-6 text-muted-foreground">
          {termsContent && (
            <div 
              className="prose max-w-none text-black whitespace-pre-wrap [&_p]:min-h-[1.5rem]"
              dangerouslySetInnerHTML={{ __html: renderBrandText(termsContent, escapeHtml(brandName)) }}
            />
          )}
        </div>
      </section>
    </div>
  );
}
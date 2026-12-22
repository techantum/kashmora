"use client";

import { useEffect, useState } from "react";
import { useBrandName } from "@/components/providers/brand-provider"
import { renderBrandText } from "@/lib/brand"
import { shopUrl } from "@/lib/shop-content"

export default function FAQPage() {
  const brand = useBrandName()
  const [cmsData, setCmsData] = useState<any>(null);
  const [faqs, setFaqs] = useState<any[]>([]);
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  useEffect(() => {
    const fetchFaqs = async () => {
      try {
        const res = await fetch("/api/v1/cms/pages?slug=faq");
        const json = await res.json();

        const content =
          json?.data?.sections?.find(
            (s: any) => s.sectionType === "faq"
          )?.contentJson;

        if (content) {
          // Normalize data to support both the new object structure and the old array structure
          const isLegacyArray = Array.isArray(content);
          const normalizedContent = isLegacyArray ? { items: content } : content;
          setCmsData(normalizedContent);

          const items = normalizedContent.items || [];
          if (items.length > 0) {
            setFaqs(items.filter((faq: any) => faq.isVisible !== false));
          } else {
            setFaqs([]);
          }
        } else {
          setFaqs([]);
        }
      } catch (err) {
        console.error("Failed to load FAQs", err);

        //  fallback on error
        setFaqs([]);
      }
    };

    fetchFaqs();
  }, []);

  return (
    <div className="w-full">

      {/* HERO SECTION */}

      <section
        className="w-full bg-blush px-5 py-16 text-center bg-cover bg-center"
        style={{
          backgroundImage: shopUrl(cmsData?.bgImage) ? `url("${shopUrl(cmsData.bgImage)}")` : undefined,
        }}
      >
        {cmsData?.title && (
          <h1 className="text-3xl md:text-4xl uppercase">
            {renderBrandText(cmsData.title,brand)}
          </h1>
        )}

        {cmsData?.description && (
          <p className="text-sm text-gray-600 mt-2">
            {renderBrandText(cmsData.description,brand)}
          </p>
        )}
      </section>

      {/* FAQ SECTION */}

      <section className="max-w-4xl mx-auto px-4 py-12">

        <div className="space-y-4">

          {faqs.map((faq, index) => (
            <div
              key={index}
              className="border border-border p-4 bg-white cursor-pointer transition"
            >
              {/* QUESTION */}
              <button className="flex w-full items-center justify-between text-left"
                aria-expanded={openIndex === index}
                onClick={() => setOpenIndex(openIndex === index ? null : index)}>

                <span className="text-sm md:text-base font-medium text-gray-800">
                  {renderBrandText(faq.question,brand)}
                </span>

                <span className="w-8 h-8 flex items-center justify-center border border-primary text-primary">
                  {openIndex === index ? "−" : "+"}
                </span>

              </button>

              {/* ANSWER */}
              {openIndex === index && (
                <p className="text-sm text-gray-500 mt-3">
                  {renderBrandText(faq.answer,brand)}
                </p>
              )}

            </div>
          ))}

        </div>

      </section>

    </div>
  );
}
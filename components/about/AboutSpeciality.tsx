"use client";

import { useBrandName } from "@/components/providers/brand-provider";
import { renderBrandText } from "@/lib/brand";

import Link from "next/link";
import { ArrowRight } from "lucide-react";

interface SpecialityStat {
  stat?: string;
  desciption?: string;
}

interface AboutSpecialityProps {
  data?: {
    badge?: string;
    title?: string;
    description?: string;
    stats?: SpecialityStat[];
    points?: string[];
    cta?: string;
    ctaLink?: string;
    image?: string;
  };
}

export default function AboutSpeciality({
  data,
}: AboutSpecialityProps) {
  const brandName = useBrandName();

  const badge =
    data?.badge || "OUR SPECIALITY";

  const title = renderBrandText(data?.title || "The {{store_name}} Signature Collection", brandName);

  const description =
    data?.description ||
    "Experience the magic of a perfectly layered biryani — fragrant basmati rice, slow-cooked with a proprietary blend of whole spices and premium-quality proteins.";

  const stats = data?.stats || [
    {
      stat: "3+",
      desciption: "Biryani Variants",
    },
    {
      stat: "5 min",
      desciption: "Ready To Eat",
    },
    {
      stat: "0",
      desciption: "Preservatives",
    },
  ];

  const points = data?.points || [
    "Traditional Dum-Style Cooking",
    "Premium Basmati Rice",
    "Hand-Ground Whole Spices",
    "Retort-Sealed for Freshness",
  ];

  const cta =
    data?.cta || "Explore Biryani Range";

  const ctaLink =
    data?.ctaLink || "/collections";

  const image =
    data?.image ||
    "/assets/AboutPage/aboutHero.jpg";

  return (
    <section className="bg-blush overflow-hidden">

      <div className="grid lg:grid-cols-2 items-stretch">

        {/* LEFT IMAGE */}
        <div className="relative min-h-[300px] lg:min-h-[70px]">

          <img
            src={image}
            alt={title}
            className="absolute inset-0 w-full h-full object-cover"
          />

          {/* Overlay */}
          <div className="absolute inset-0 bg-black/10" />

        </div>

        {/* RIGHT CONTENT */}
        <div className="flex items-center px-4 sm:px-6 py-12 lg:px-16">

          <div className="max-w-2xl w-full">

            {/* Badge */}
            <div className="w-full rounded-full bg-blush px-5 py-3 mb-8">

              <span className="text-xs font-medium font-melon uppercase tracking-[0.25em] text-foreground">
                {badge}
              </span>

            </div>

            {/* Title */}
            <h2 className="text-3xl lg:text-5xl font-medium font-melon leading-[1.05] text-black">

              {title.split(/(Signature)/).map((part, index) =>
                part === "Signature" ? <span key={index} className="text-foreground">{part}</span> : part
              )}
            </h2>

            {/* Description */}
            <p className="mt-4 text-base leading-[2.2rem] text-[#555555]">
              {renderBrandText(description, brandName)}
            </p>

            {/* Stats Box */}
            {stats.length > 0 && (

              <div className="mt-4 bg-white rounded-[2rem] border border-border p-3 sm:p-4 shadow-sm">

                <div className="grid grid-cols-3 justify-between">

                  {stats.map((item, idx) => (

                    <div
                      key={idx}
                      className={`
                        text-center 
                        px-1 sm:px-2 md:px-4
                        ${idx !== stats.length - 1
                          ? "border-r border-border"
                          : ""
                        }
                      `}
                    >

                      <h3 className="text-xl lg:text-3xl font-medium font-melon text-foreground leading-none">
                        {item.stat}
                      </h3>

                      <p className="mt-2 text-[9px] sm:text-[10px] lg:text-xs uppercase tracking-[0.05em] sm:tracking-[0.18em] font-semibold text-[#666666] leading-relaxed break-words">
                        {item.desciption}
                      </p>

                    </div>

                  ))}

                </div>

              </div>

            )}

            {/* Points */}
            {points.length > 0 && (

              <div className="mt-10 grid sm:grid-cols-2 gap-y-5 gap-x-10">

                {points.map((point, idx) => (

                  <div
                    key={idx}
                    className="flex items-start gap-3"
                  >

                    <div className="w-2.5 h-2.5 rounded-full bg-secondary mt-3 shrink-0" />

                    <p className="text-foreground text-base font-semibold leading-[1.9rem]">
                      {point}
                    </p>

                  </div>

                ))}

              </div>

            )}

            {/* CTA */}
            {cta && ctaLink && (

              <div className="mt-14">

                <Link
                  href={ctaLink}
                  className="
                    group
                    inline-flex
                    items-center
                    gap-3
                    px-10
                    py-5
                    rounded-full
                    bg-secondary
                    hover:bg-primary
                    text-white
                    font-medium
                    font-melon
                    text-lg
                    transition-all
                    duration-300
                    shadow-xl
                    hover:shadow-2xl
                  "
                >

                  {cta}

                  <ArrowRight className="w-5 h-5 transition-transform duration-300 group-hover:translate-x-1" />

                </Link>

              </div>

            )}

          </div>

        </div>

      </div>

    </section>
  );
}
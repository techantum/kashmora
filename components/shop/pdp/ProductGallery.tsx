"use client"

import { useMemo, useRef, useState } from "react"
import Image from "next/image"
import { ChevronLeft, ChevronRight, Play, ZoomIn } from "lucide-react"
import { FALLBACK_PRODUCT_IMAGE } from "@/lib/storefront-products"
import type { PdpMedia } from "@/lib/product-pdp"

const ROLE_LABELS: Record<string, string> = {
  texture: "Texture",
  benefits_infographic: "Benefits",
  ingredients_infographic: "Ingredients",
  howto_infographic: "How to use",
  application_video: "Application",
  shade_swatch: "Shade",
  skin_tone_preview: "Skin tone",
  before_after: "Results",
  lifestyle: "Lifestyle",
  usage: "Usage",
  packaging: "Packaging",
  label: "Label",
  back: "Back",
  front: "Front",
}

type GalleryItem = {
  url: string
  alt: string
  role?: string | null
  mediaType: "image" | "video"
  thumbnailUrl?: string | null
}

export function ProductGallery({
  name,
  items,
  fallbackImages,
}: {
  name: string
  items: PdpMedia[]
  fallbackImages: string[]
}) {
  const gallery = useMemo<GalleryItem[]>(() => {
    const source = items.filter((item) => item.url)
    if (source.length) {
      return source.map((item) => ({
        url: item.url,
        alt: item.alt || name,
        role: item.role,
        mediaType: item.mediaType === "video" ? "video" : "image",
        thumbnailUrl: item.thumbnailUrl,
      }))
    }
    return [...new Set(fallbackImages.filter(Boolean))].map((url) => ({
      url,
      alt: name,
      mediaType: "image" as const,
    }))
  }, [fallbackImages, items, name])

  const [index, setIndex] = useState(0)
  const [zoomed, setZoomed] = useState(false)
  const touchX = useRef<number | null>(null)
  const current = gallery[Math.min(index, Math.max(gallery.length - 1, 0))] ?? {
    url: FALLBACK_PRODUCT_IMAGE,
    alt: name,
    mediaType: "image" as const,
  }

  const go = (next: number) => {
    if (!gallery.length) return
    setIndex((next + gallery.length) % gallery.length)
    setZoomed(false)
  }

  return (
    <div className="min-w-0">
      <div
        className="relative mx-auto aspect-square max-h-[70vh] overflow-hidden bg-[#f7f7f7]"
        onTouchStart={(event) => {
          touchX.current = event.changedTouches[0]?.clientX ?? null
        }}
        onTouchEnd={(event) => {
          if (touchX.current == null) return
          const delta = (event.changedTouches[0]?.clientX ?? touchX.current) - touchX.current
          touchX.current = null
          if (Math.abs(delta) < 40) return
          go(delta < 0 ? index + 1 : index - 1)
        }}
      >
        {current.mediaType === "video" ? (
          <video src={current.url} controls playsInline preload="metadata" className="h-full w-full bg-black object-contain" />
        ) : (
          <button
            type="button"
            className="absolute inset-0 cursor-zoom-in"
            aria-label={zoomed ? "Close image zoom" : "Zoom product image"}
            onClick={() => setZoomed((value) => !value)}
          >
            <Image
              src={current.url || FALLBACK_PRODUCT_IMAGE}
              alt={current.alt}
              fill
              priority
              sizes="(min-width: 1280px) 576px, (min-width: 768px) 48vw, 100vw"
              className={`object-contain mix-blend-multiply transition-transform duration-300 ${zoomed ? "scale-150" : ""}`}
            />
          </button>
        )}
        {gallery.length > 1 && (
          <div className="absolute inset-x-3 top-1/2 flex -translate-y-1/2 justify-between">
            <button type="button" aria-label="Previous image" className="grid size-9 cursor-pointer place-items-center rounded-full border border-neutral-300 bg-white" onClick={() => go(index - 1)}>
              <ChevronLeft size={17} />
            </button>
            <button type="button" aria-label="Next image" className="grid size-9 cursor-pointer place-items-center rounded-full border border-neutral-300 bg-white" onClick={() => go(index + 1)}>
              <ChevronRight size={17} />
            </button>
          </div>
        )}
        {current.mediaType !== "video" && (
          <span className="absolute bottom-3 right-3 grid size-9 place-items-center rounded-full bg-white/90 text-neutral-700">
            <ZoomIn size={16} />
          </span>
        )}
        {current.role && ROLE_LABELS[current.role] && (
          <span className="absolute left-3 top-3 bg-white/90 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide">
            {ROLE_LABELS[current.role]}
          </span>
        )}
      </div>
      {gallery.length > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {gallery.map((item, position) => (
            <button
              key={`${item.url}-${position}`}
              type="button"
              aria-label={`Show ${item.mediaType} ${position + 1} of ${gallery.length}`}
              aria-pressed={position === index}
              onClick={() => go(position)}
              className="relative size-16 shrink-0 cursor-pointer border border-transparent bg-[#f7f7f7] hover:border-neutral-300 aria-pressed:border-primary sm:size-20"
            >
              {item.mediaType === "video" ? (
                <span className="grid h-full place-items-center text-neutral-600"><Play size={18} /></span>
              ) : (
                <Image src={item.thumbnailUrl || item.url} fill sizes="80px" alt="" className="object-contain mix-blend-multiply" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

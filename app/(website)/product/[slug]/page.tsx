"use client"

import { Suspense, useEffect, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { BeautyProductDetails } from "@/components/shop/pdp/BeautyProductDetails"
import { normalizeMediaUrl, toStorefrontProduct, type StorefrontProduct } from "@/lib/storefront-products"
import { resolveProductSlug } from "@/lib/product-display"

type ApiProduct = Parameters<typeof toStorefrontProduct>[0]
type Section = NonNullable<ApiProduct["sections"]>[number] & { isActive?: boolean; sortOrder?: number }

function ProductLoader({ slug }: { slug: string }) {
  const [product, setProduct] = useState<StorefrontProduct | null>(null)
  const [error, setError] = useState("")
  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      const response = await fetch(`/api/v1/products/by-slug/${encodeURIComponent(resolveProductSlug(slug))}`, { signal: controller.signal })
      const result: { success?: boolean; data?: ApiProduct; message?: string } = await response.json()
      if (controller.signal.aborted) return
      if (!response.ok || !result.success || !result.data) {
        setError(result.message || "Product not found")
        return
      }
      const sections = result.data.sections?.map((section: Section) => ({
        ...section,
        is_active: section.is_active ?? section.isActive ?? true,
        sort_order: section.sort_order ?? section.sortOrder ?? 0,
      }))
      const item = toStorefrontProduct({ ...result.data, sections })
      if (item.pdp?.media?.length) {
        item.pdp = {
          ...item.pdp,
          media: item.pdp.media.map((media) => ({ ...media, url: normalizeMediaUrl(media.url) || media.url })),
        }
      }
      setProduct(item)
    }
    load().catch(() => {
      if (!controller.signal.aborted) setError("Unable to load this product.")
    })
    return () => controller.abort()
  }, [slug])

  if (error) return (
    <section className="flex min-h-[55vh] flex-col items-center justify-center gap-5 bg-blush">
      <p role="alert" className="font-heading text-xl font-semibold">{error}</p>
      <Link href="/products" className="bg-secondary px-6 py-3 text-xs font-semibold uppercase tracking-wider text-white hover:bg-primary">Back to shop</Link>
    </section>
  )
  if (!product) return (
    <div role="status" className="mx-auto grid max-w-7xl animate-pulse gap-8 px-4 py-14 md:grid-cols-2">
      <span className="sr-only">Loading product…</span>
      <div className="aspect-square bg-[#f7f7f7]" />
      <div className="space-y-5">
        <div className="h-9 w-4/5 bg-[#f7f7f7]" />
        <div className="h-7 w-1/3 bg-[#f7f7f7]" />
        <div className="h-28 bg-[#f7f7f7]" />
        <div className="h-12 bg-blush" />
      </div>
    </div>
  )
  return <BeautyProductDetails product={product} />
}

export default function ProductPage() {
  const { slug } = useParams<{ slug: string }>()
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-14 text-sm text-neutral-500">Loading product…</div>}>
      <ProductLoader key={slug} slug={slug} />
    </Suspense>
  )
}

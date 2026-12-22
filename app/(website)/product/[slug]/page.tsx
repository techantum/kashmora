"use client"

import { useEffect, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { useParams } from "next/navigation"
import { ArrowUpRight, ChevronLeft, ChevronRight, Plus, Star } from "lucide-react"
import { useStorefrontProducts } from "@/hooks/useStorefrontProducts"
import { normalizeMediaUrl, toStorefrontProduct, type StorefrontProduct } from "@/lib/storefront-products"
import {
  categoriesOf,
  defaultVariant,
  offerFor,
  ProductGrid,
  ProductPrice,
  PurchaseControls,
  useShopping,
  variantLabel,
  type CatalogProduct,
} from "../../products/product-shopping"

type ApiProduct = Parameters<typeof toStorefrontProduct>[0]
type Section = NonNullable<ApiProduct["sections"]>[number] & { isActive?: boolean; sortOrder?: number }
type Review = {
  id: string
  rating: number
  title?: string | null
  body?: string | null
  guestName?: string | null
  user?: { name?: string | null } | null
}

const arrow = "grid size-9 cursor-pointer place-items-center rounded-full border border-neutral-300 bg-white transition-colors hover:border-primary hover:text-primary"

function Gallery({ product }: { product: StorefrontProduct }) {
  const [index, setIndex] = useState(0)
  const images = [...new Set([product.image, ...product.gallery].filter(Boolean))]
  const video = normalizeMediaUrl(product.videoUrl)
  return (
    <div className="min-w-0">
      <div className="relative mx-auto aspect-square max-h-[70vh] bg-[#f7f7f7]">
        <Image
          src={images[index]}
          alt={product.name}
          fill
          priority
          sizes="(min-width: 1280px) 576px, (min-width: 768px) 48vw, 100vw"
          className="object-contain mix-blend-multiply"
        />
        {images.length > 1 && (
          <div className="absolute inset-x-3 top-1/2 flex -translate-y-1/2 justify-between">
            <button type="button" aria-label="Previous image" className={arrow} onClick={() => setIndex((index + images.length - 1) % images.length)}><ChevronLeft size={17} /></button>
            <button type="button" aria-label="Next image" className={arrow} onClick={() => setIndex((index + 1) % images.length)}><ChevronRight size={17} /></button>
          </div>
        )}
      </div>
      {images.length > 1 && (
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          {images.map((image, position) => (
            <button
              key={image}
              type="button"
              aria-label={`Show image ${position + 1} of ${images.length}`}
              aria-pressed={position === index}
              onClick={() => setIndex(position)}
              className="relative size-16 cursor-pointer border border-transparent bg-[#f7f7f7] hover:border-neutral-300 aria-pressed:border-primary sm:size-20"
            >
              <Image src={image} fill sizes="80px" alt="" className="object-contain mix-blend-multiply" />
            </button>
          ))}
        </div>
      )}
      {video && <video src={video} controls playsInline preload="metadata" className="mt-5 max-h-[60vh] w-full bg-black" />}
    </div>
  )
}

function ProductInformation({ product }: { product: StorefrontProduct }) {
  const features = product.features.filter((item) => item.title?.trim())
  return (
    <>
      {features.length > 0 && (
        <ul className="mt-6 flex flex-wrap justify-evenly gap-4 bg-blush px-3 py-5">
          {features.map((feature, index) => {
            const icon = normalizeMediaUrl(feature.icon)
            return (
              <li key={index} className="flex flex-col items-center justify-center gap-2 text-center text-xs font-semibold">
                {icon && <Image src={icon} width={32} height={32} alt="" className="size-8 object-contain" />}
                {feature.title}
              </li>
            )
          })}
        </ul>
      )}
      <div className="mt-6 divide-y divide-neutral-200 border-y border-neutral-200 empty:hidden">
        {product.details.filter((item) => item.title && item.content).map((item, index) => (
          <details className="group" key={index}>
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-4 font-heading text-sm font-semibold [&::-webkit-details-marker]:hidden">
              {item.title}
              <Plus className="shrink-0 transition-transform group-open:rotate-45" size={17} />
            </summary>
            {/* Only sections pass through the server's HTML sanitizer; legacy details are plain text. */}
            {product.sections.length ? (
              <div
                className="break-words pb-5 text-sm leading-7 text-neutral-600 [&_a]:underline [&_ol]:list-decimal [&_ol]:pl-5 [&_p+p]:mt-3 [&_ul]:list-disc [&_ul]:pl-5"
                dangerouslySetInnerHTML={{ __html: item.content }}
              />
            ) : (
              <p className="whitespace-pre-line break-words pb-5 text-sm leading-7 text-neutral-600">{item.content}</p>
            )}
          </details>
        ))}
      </div>
    </>
  )
}

function Reviews({ reviews }: { reviews: Review[] }) {
  return (
    <section id="reviews" className="mt-14 scroll-mt-28 border-t border-neutral-200 pt-10">
      <h2 className="font-heading text-xl font-bold uppercase">Customer reviews ({reviews.length})</h2>
      <div className="mt-3 divide-y divide-neutral-200">
        {reviews.map((review) => (
          <article className="py-5 text-sm" key={review.id}>
            <div className="flex flex-wrap items-center gap-3">
              <span aria-label={`${review.rating} out of 5 stars`} className="flex gap-0.5 text-primary">
                {[1, 2, 3, 4, 5].map((value) => <Star key={value} size={14} fill={value <= review.rating ? "currentColor" : "none"} />)}
              </span>
              <span className="font-semibold">{review.user?.name || review.guestName}</span>
            </div>
            {review.title && <h3 className="mt-3 font-semibold">{review.title}</h3>}
            {review.body && <p className="mt-2 whitespace-pre-line break-words leading-6 text-neutral-600">{review.body}</p>}
          </article>
        ))}
      </div>
    </section>
  )
}

function RelatedProducts({ product, shopping }: { product: StorefrontProduct; shopping: ReturnType<typeof useShopping> }) {
  const { products } = useStorefrontProducts(200)
  const [page, setPage] = useState(0)
  const categories = new Set(categoriesOf(product))
  const related = products.filter((item: CatalogProduct) =>
    !item.isCombo && item.id !== product.id && item.status === "published" &&
    categoriesOf(item).some((category) => categories.has(category)),
  )
  if (!related.length) return null
  const count = Math.ceil(related.length / 4)
  return (
    <section className="mt-14 border-t border-neutral-200 pt-10">
      <h2 className="mb-7 text-center font-heading text-xl font-bold uppercase md:text-2xl">You may also like</h2>
      <ProductGrid products={related.slice(page * 4, page * 4 + 4)} shopping={shopping} />
      {count > 1 && (
        <div className="mt-7 flex justify-center gap-3">
          <button type="button" aria-label="Previous related products" className={arrow} onClick={() => setPage((page + count - 1) % count)}><ChevronLeft size={16} /></button>
          <button type="button" aria-label="Next related products" className={arrow} onClick={() => setPage((page + 1) % count)}><ChevronRight size={16} /></button>
        </div>
      )}
    </section>
  )
}

function ProductDetail({ product }: { product: StorefrontProduct }) {
  const [reviews, setReviews] = useState<Review[]>([])
  const [variant, setVariant] = useState(() => defaultVariant(product))
  const shopping = useShopping()
  const offer = offerFor(product, variant)
  const discount = variant ? variant.discountPercent : product.discountPercent
  const promotion = variant ? variant.promotion?.name : product.saleName || product.promotion?.name
  const categories = categoriesOf(product)
  const sku = variant?.sku || product.sku

  useEffect(() => {
    const controller = new AbortController()
    fetch(`/api/v1/reviews?public=1&productId=${encodeURIComponent(product.id)}`, { signal: controller.signal })
      .then((response) => response.json())
      .then((result: { success: boolean; data?: Review[] }) => {
        if (!controller.signal.aborted && result.success && Array.isArray(result.data)) setReviews(result.data)
      })
      .catch(() => { /* A review service outage should not prevent shopping. */ })
    return () => controller.abort()
  }, [product.id])

  return (
    <div className="bg-white text-foreground">
      <div className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 py-6 text-xs text-neutral-500 sm:py-8">
          <Link className="hover:text-primary" href="/">Home</Link>
          <span aria-hidden>/</span>
          <Link className="hover:text-primary" href="/products">Shop</Link>
          <span aria-hidden>/</span>
          <span className="truncate text-foreground" aria-current="page">{product.name}</span>
        </nav>
        <div className="grid items-start gap-8 md:grid-cols-2 lg:gap-16">
          <Gallery product={product} />
          <section className="min-w-0 lg:pt-5">
            {categories.length > 0 && (
              <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-500">
                {categories.map((category) => (
                  <Link href={`/products?category=${encodeURIComponent(category)}`} key={category} className="hover:text-primary">{category.replace(/-/g, " ")}</Link>
                ))}
              </div>
            )}
            <h1 className="break-words font-heading text-2xl font-bold leading-tight tracking-tight lg:text-4xl">{product.name}</h1>
            {reviews.length > 0 && (
              <a className="mt-3 inline-flex items-center gap-2 text-sm hover:text-primary" href="#reviews">
                <Star size={15} className="fill-primary text-primary" />
                {(reviews.reduce((sum, review) => sum + Number(review.rating), 0) / reviews.length).toFixed(1)}
                <span className="text-neutral-600 underline underline-offset-4">{reviews.length} {reviews.length === 1 ? "review" : "reviews"}</span>
              </a>
            )}
            <div aria-live="polite" className="mt-5 flex flex-wrap items-center gap-3">
              <ProductPrice offer={offer} large />
              {offer.comparePrice > offer.price && <span className="bg-secondary px-2 py-1 text-xs font-semibold text-white">{discount && discount > 0 ? `${discount}% off` : "Sale"}</span>}
              {promotion && <span className="text-sm font-semibold text-primary-strong">{promotion}</span>}
            </div>
            {product.description && <p className="mt-5 whitespace-pre-line break-words text-sm leading-7 text-neutral-600">{product.description}</p>}
            {product.labels.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {product.labels.map(({ label }, index) => label && <span className="bg-blush px-3 py-1 text-xs font-semibold" key={index}>{label}</span>)}
              </div>
            )}
            {variant ? (
              <fieldset className="mt-6">
                <legend className="mb-3 text-sm font-semibold">Choose an option</legend>
                <div className="flex flex-wrap gap-2">
                  {product.variants.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={variant.id === item.id}
                      disabled={item.stock <= 0}
                      className="min-h-10 cursor-pointer border border-neutral-300 px-4 py-2 text-sm hover:border-primary disabled:cursor-not-allowed disabled:line-through disabled:opacity-50 aria-pressed:border-secondary aria-pressed:bg-secondary aria-pressed:text-white"
                      onClick={() => setVariant(item)}
                    >
                      {variantLabel(item)}
                    </button>
                  ))}
                </div>
              </fieldset>
            ) : product.weight && <p className="mt-5 text-sm font-semibold">{product.weight}</p>}
            <div aria-live="polite" className="mb-5 mt-6 flex flex-wrap justify-between gap-3 border-t border-neutral-200 pt-5 text-xs text-neutral-600">
              <span>{!offer.available ? "Out of stock" : offer.stock != null && offer.stock <= 5 ? `Only ${offer.stock} left` : "In stock"}</span>
              {sku && <span>SKU: {sku}</span>}
            </div>
            <PurchaseControls product={product} variant={variant} shopping={shopping} large />
            {product.amazonLink && /^https?:\/\//i.test(product.amazonLink) && (
              <a href={product.amazonLink} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex items-center gap-1 text-sm font-semibold hover:text-primary">
                Shop on Amazon <ArrowUpRight size={15} />
              </a>
            )}
            <ProductInformation product={product} />
          </section>
        </div>
        {reviews.length > 0 && <Reviews reviews={reviews} />}
        <RelatedProducts product={product} shopping={shopping} />
      </div>
    </div>
  )
}

function ProductLoader({ slug }: { slug: string }) {
  const [product, setProduct] = useState<StorefrontProduct | null>(null)
  const [error, setError] = useState("")
  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      const response = await fetch(`/api/v1/products/by-slug/${encodeURIComponent(slug)}`, { signal: controller.signal })
      const result: { success?: boolean; data?: ApiProduct; message?: string } = await response.json()
      if (controller.signal.aborted) return
      if (!response.ok || !result.success || !result.data) {
        setError(result.message || "Product not found")
        return
      }
      // Section records may use either casing depending on the backing table.
      const sections = result.data.sections?.map((section: Section) => ({
        ...section,
        is_active: section.is_active ?? section.isActive ?? true,
        sort_order: section.sort_order ?? section.sortOrder ?? 0,
      }))
      const item = toStorefrontProduct({ ...result.data, sections })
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
  return <ProductDetail product={product} />
}

export default function ProductPage() {
  const { slug } = useParams<{ slug: string }>()
  return <ProductLoader key={slug} slug={slug} />
}

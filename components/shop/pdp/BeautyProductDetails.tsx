"use client"

import { useEffect, useMemo, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Heart, Minus, Plus, Star } from "lucide-react"
import { ProductReviews } from "@/components/shop/reviews/ProductReviews"
import { ProductTrust } from "@/components/shop/pdp/ProductTrust"
import { productReturnLabel } from "@/lib/return-policy"
import { ProductGallery } from "@/components/shop/pdp/ProductGallery"
import { useStorefrontProducts } from "@/hooks/useStorefrontProducts"
import { setCartItemQuantity } from "@/lib/cart"
import { displayPackSize, relatedCategorySlugs } from "@/lib/product-display"
import { withRecaptcha } from "@/lib/recaptcha"
import {
  discountPercent,
  emptyPdpData,
  galleryForVariant,
  ingredientsForVariant,
  isMakeupShadeProduct,
  netQuantityLabel,
  optionAvailability,
  quickInfoItems,
  readRecentlyViewed,
  readSelectedVariant,
  rememberRecentlyViewed,
  rememberSelectedVariant,
  resolveVariantSelection,
  selectedAttributesOf,
  shadeMeta,
  unitPriceLabel,
  variantAxes,
  variantDisplayName,
  type PdpVariant,
} from "@/lib/product-pdp"
import { normalizeMediaUrl, type StorefrontProduct } from "@/lib/storefront-products"
import { SHIPPING_SLABS } from "@/src/lib/shipping/slab-shipping.constants"
import { toast } from "@/lib/toast"
import {
  categoriesOf,
  defaultVariant,
  offerFor,
  ProductGrid,
  ProductPrice,
  useShopping,
  type CatalogProduct,
} from "@/app/(website)/products/product-shopping"

const asVariant = (variant: StorefrontProduct["variants"][number]): PdpVariant => variant

function Accordion({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="group border-b border-neutral-200">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-4 font-heading text-sm font-semibold [&::-webkit-details-marker]:hidden">
        {title}
        <Plus className="shrink-0 transition-transform group-open:rotate-45" size={17} />
      </summary>
      <div className="break-words pb-5 text-sm leading-7 text-neutral-600">{children}</div>
    </details>
  )
}

function BackInStockForm({ productId, variantId }: { productId: string; variantId?: string }) {
  const [email, setEmail] = useState("")
  const [status, setStatus] = useState("")
  return (
    <form
      className="mt-4 flex flex-col gap-2 sm:flex-row"
      onSubmit={(event) => {
        event.preventDefault()
        setStatus("")
        void withRecaptcha("BACK_IN_STOCK", { productId, variantId: variantId ?? null, email })
          .then((payload) =>
            fetch("/api/v1/inventory/back-in-stock", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
            }),
          )
          .then(async (response) => {
            const result = await response.json()
            if (!response.ok || !result.success) throw new Error(result.message || "Could not save request")
            setStatus("We will email you when this item is back in stock.")
            setEmail("")
          })
          .catch((error: Error) => setStatus(error.message))
      }}
    >
      <input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Email for back-in-stock alert" className="h-11 flex-1 border border-neutral-300 px-3 text-sm" />
      <button type="submit" className="h-11 bg-secondary px-4 text-xs font-semibold uppercase tracking-wider text-white">Notify me</button>
      {status && <p className="text-xs text-neutral-600 sm:basis-full">{status}</p>}
    </form>
  )
}

function PincodeCheck() {
  const [pin, setPin] = useState("")
  const [status, setStatus] = useState("")
  const [busy, setBusy] = useState(false)
  return (
    <form
      className="mt-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (!/^\d{6}$/.test(pin)) {
          setStatus("Enter a 6-digit PIN code.")
          return
        }
        setBusy(true)
        setStatus("")
        fetch("/api/shipping/check-serviceability", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ delivery_postcode: pin, cod: true, totalItems: 1 }),
        })
          .then(async (response) => {
            const result = await response.json()
            if (!response.ok || !result.success) throw new Error(result.message || "Could not check this PIN code")
            const data = result.data
            if (!data?.deliverable) {
              setStatus("Delivery is not available for this PIN code.")
              return
            }
            const min = data.estimatedDeliveryDaysMin
            const max = data.estimatedDeliveryDaysMax
            const eta = min && max ? ` Estimated delivery in ${min}–${max} days.` : min ? ` Estimated delivery in ${min} days.` : ""
            setStatus(`Delivery is available to ${pin}.${eta}`)
          })
          .catch((error: Error) => setStatus(error.message))
          .finally(() => setBusy(false))
      }}
    >
      <label className="text-xs font-semibold uppercase tracking-wide text-neutral-500" htmlFor="pdp-pin">Check delivery</label>
      <div className="mt-2 flex gap-2">
        <input id="pdp-pin" inputMode="numeric" maxLength={6} value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="PIN code" className="h-11 flex-1 border border-neutral-300 px-3 text-sm" />
        <button type="submit" disabled={busy} className="h-11 border border-neutral-300 px-4 text-xs font-semibold uppercase tracking-wider hover:border-primary disabled:opacity-50">
          {busy ? "Checking" : "Check"}
        </button>
      </div>
      {status && <p className="mt-2 text-xs text-neutral-600">{status}</p>}
    </form>
  )
}

function ProductShelfSection({ title, products, shopping }: { title: string; products: CatalogProduct[]; shopping: ReturnType<typeof useShopping> }) {
  if (!products.length) return null
  return (
    <section className="mt-14 border-t border-neutral-200 pt-10">
      <h2 className="mb-7 text-center font-heading text-xl font-bold uppercase md:text-2xl">{title}</h2>
      <ProductGrid products={products.slice(0, 4)} shopping={shopping} />
    </section>
  )
}

export function BeautyProductDetails({ product }: { product: StorefrontProduct }) {
  const pdp = product.pdp ?? emptyPdpData()
  const shopping = useShopping()
  const router = useRouter()
  const searchParams = useSearchParams()
  const { products } = useStorefrontProducts(200)
  const variants = product.variants.map(asVariant)
  const axes = variantAxes(variants)
  const makeup = isMakeupShadeProduct(categoriesOf(product), variants)

  const initialVariant = () => {
    const requested = searchParams.get("variant") || readSelectedVariant(product.slug)
    return variants.find((item) => item.id === requested) ?? defaultVariant(product)
  }
  const [variant, setVariant] = useState<PdpVariant | undefined>(initialVariant)
  const [quantity, setQuantity] = useState(1)
  const [recentSlugs, setRecentSlugs] = useState<string[]>([])

  useEffect(() => {
    rememberRecentlyViewed(product.slug)
    setRecentSlugs(readRecentlyViewed().filter((slug) => slug !== product.slug))
  }, [product.slug])

  useEffect(() => {
    if (variant?.id) rememberSelectedVariant(product.slug, variant.id)
  }, [product.slug, variant?.id])

  const offer = offerFor(product, variant)
  const mrp = variant ? variant.mrp : product.oldPrice
  const discount = discountPercent(offer.price, mrp, variant?.discountPercent ?? product.discountPercent)
  const quantityLabel = netQuantityLabel({ netQuantity: pdp.netQuantity, netQuantityUnit: pdp.netQuantityUnit, weight: product.weight }, variant)
  const unitPrice = unitPriceLabel(offer.price, quantityLabel, variant?.unitPrice)
  const sku = variant?.sku || product.sku
  const selected = selectedAttributesOf(variant)
  const gallery = galleryForVariant(pdp.media, [product.image, ...product.gallery], variant?.id)
  const ingredients = ingredientsForVariant(pdp.ingredients, variant?.id)
  const keyIngredients = ingredients.filter((item) => item.isKey !== false)
  const quickInfo = quickInfoItems({
    categorySlugs: categoriesOf(product),
    attributes: pdp.attributes,
    masters: pdp.masters,
    keyBenefits: pdp.keyBenefits,
    ingredients: keyIngredients,
    usage: pdp.usage,
  })
  const benefit = product.shortDescription || pdp.shortDescription || product.description || ""
  const reviewCount = pdp.reviewCount || 0
  const rating = pdp.rating
  const favorite = shopping.favorites.includes(product.slug)
  const maxQty = offer.stock && offer.stock > 0 ? offer.stock : 1
  const selectedShade = variant && makeup ? shadeMeta(variant, pdp.attributes) : null
  const beforeAfter = pdp.beforeAfterResults ?? []
  const howToVideo = pdp.media.find((item) => item.role === "application_video" || (item.mediaType === "video" && item.role === "usage"))

  const catalogBySlug = useMemo(() => new Map(products.map((item) => [item.slug, item as CatalogProduct])), [products])
  const relatedFrom = (type: string) => pdp.relations.filter((item) => item.relationType === type).map((item) => catalogBySlug.get(item.slug)).filter((item): item is CatalogProduct => Boolean(item))
  const relatedCategories = new Set(relatedCategorySlugs(categoriesOf(product)))
  const categoryRelated = products.filter((item: CatalogProduct) =>
    !item.isCombo && item.id !== product.id && item.status === "published" &&
    relatedCategorySlugs(categoriesOf(item)).some((category) => relatedCategories.has(category)),
  ) as CatalogProduct[]

  const add = (nextQuantity: number, buyNow = false) => {
    if (!offer.available) return
    const label = variant ? variantDisplayName(variant) : displayPackSize(product.weight)
    const existing = shopping.cart.find((item) => item.productId === product.id && (item.variantId ?? null) === (variant?.id ?? null))?.quantity ?? 0
    const quantityToStore = buyNow ? Math.max(existing, nextQuantity) : existing + nextQuantity
    setCartItemQuantity({
      productId: product.id,
      variantId: variant?.id ?? null,
      variantLabel: label,
      variantOptions: label ? [label] : [],
      name: product.name,
      slug: product.slug,
      image: gallery.images[0] || product.image,
      weight: quantityLabel,
      sku,
      price: offer.price,
      comparePrice: offer.comparePrice,
      stock: offer.stock,
      allowReturn: pdp.allowReturn !== false,
    }, quantityToStore)
    if (buyNow) router.push("/checkout")
    else toast.success("Added to cart")
  }

  const sections = [
    { title: "About the Product", content: product.description },
    { title: "Key Benefits", content: pdp.keyBenefits },
    { title: "Key Ingredients", content: keyIngredients.map((item) => item.name).join(", ") },
    { title: "Full Ingredient List", content: pdp.fullIngredientList },
    { title: "Suitable For", content: [quickInfo.find((item) => item.key === "skinType")?.value, quickInfo.find((item) => item.key === "hairType")?.value, quickInfo.find((item) => item.key === "concerns")?.value].filter(Boolean).join(" · ") },
    { title: "How to Use", content: pdp.usage.steps.length ? "" : "" },
    { title: "When to Use", content: [pdp.usage.usageTime, pdp.usage.usageFrequency].filter(Boolean).join(" · ") },
    { title: "Routine Step", content: pdp.usage.routineStep },
    { title: "Precautions", content: [pdp.usage.precautions, pdp.usage.patchTestInstructions].filter(Boolean).join("\n") },
    { title: "Expected Results", content: pdp.usage.expectedResults },
    { title: "Product Specifications", content: quickInfo.map((item) => `${item.label}: ${item.value}`).join("\n") },
    { title: "Storage Instructions", content: pdp.usage.storageInstructions },
    {
      title: "Manufacturer and Marketer Details",
      content: [
        pdp.manufacturerName && `Manufacturer: ${pdp.manufacturerName}${pdp.manufacturerAddress ? `, ${pdp.manufacturerAddress}` : ""}`,
        pdp.marketerName && `Marketer: ${pdp.marketerName}${pdp.marketerAddress ? `, ${pdp.marketerAddress}` : ""}`,
        pdp.importerName && `Importer: ${pdp.importerName}${pdp.importerAddress ? `, ${pdp.importerAddress}` : ""}`,
        pdp.customerCareEmail && `Customer care: ${pdp.customerCareEmail}`,
        pdp.customerCarePhone && `Phone: ${pdp.customerCarePhone}`,
      ].filter(Boolean).join("\n"),
    },
    { title: "Country of Origin", content: pdp.countryOfOrigin },
    { title: "Shelf Life and Expiry Information", content: [product.shelfLife && `Shelf life: ${product.shelfLife}`, pdp.periodAfterOpening && `Period after opening: ${pdp.periodAfterOpening}`, product.requiresExpiry !== false && product.minRemainingShelfLifeDays != null ? `Minimum remaining shelf life for eligible stock: ${product.minRemainingShelfLifeDays} days.` : ""].filter(Boolean).join("\n") },
    {
      title: "Certifications and Authenticity",
      content: [...pdp.certifications.map((item) => [item.name, item.licenceNumber].filter(Boolean).join(" · ")), pdp.licenceInfo, pdp.authenticityDetails, ...pdp.claims.map((item) => item.label)].filter(Boolean).join("\n"),
    },
  ].filter((section) => section.title !== "How to Use" && String(section.content ?? "").trim())

  const extraDetails = product.details.filter((item) => item.title && item.content && !sections.some((section) => section.title === item.title))

  return (
    <div className="bg-white pb-28 text-foreground md:pb-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 py-6 text-xs text-neutral-500 sm:py-8">
          <Link className="hover:text-primary" href="/">Home</Link>
          <span aria-hidden>/</span>
          <Link className="hover:text-primary" href="/products">Shop</Link>
          {categoriesOf(product)[0] && (
            <>
              <span aria-hidden>/</span>
              <Link className="hover:text-primary" href={`/products?category=${encodeURIComponent(categoriesOf(product)[0])}`}>{categoriesOf(product)[0].replace(/-/g, " ")}</Link>
            </>
          )}
          <span aria-hidden>/</span>
          <span className="truncate text-foreground" aria-current="page">{product.name}</span>
        </nav>

        <div className="grid items-start gap-8 md:grid-cols-2 lg:gap-16">
          <ProductGallery key={variant?.id || product.id} name={product.name} items={gallery.items} fallbackImages={gallery.images} />

          <section className="min-w-0 lg:pt-2">
            {pdp.brandName && (
              pdp.brandSlug
                ? <Link href={`/shop/brand/${pdp.brandSlug}`} className="text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-500 hover:text-primary">{pdp.brandName}</Link>
                : <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-500">{pdp.brandName}</p>
            )}
            <h1 className="mt-2 break-words font-heading text-2xl font-bold leading-tight tracking-tight lg:text-4xl">{product.name}</h1>
            {benefit && <p className="mt-3 text-sm leading-6 text-neutral-600">{benefit}</p>}
            {reviewCount > 0 && rating ? (
              <a className="mt-3 inline-flex items-center gap-2 text-sm hover:text-primary" href="#reviews">
                <Star size={15} className="fill-primary text-primary" />
                {rating.toFixed(1)}
                <span className="text-neutral-600 underline underline-offset-4">{reviewCount} {reviewCount === 1 ? "review" : "reviews"}</span>
              </a>
            ) : null}

            <div aria-live="polite" className="mt-5 flex flex-wrap items-end gap-3">
              <ProductPrice offer={offer} large />
              {discount > 0 && <span className="bg-secondary px-2 py-1 text-xs font-semibold text-white">{discount}% off</span>}
            </div>
            <p className="mt-2 text-xs text-neutral-500">
              {pdp.taxIncluded === false ? "Taxes extra" : "Inclusive of all taxes"}
              {quantityLabel ? ` · Net quantity ${quantityLabel}` : ""}
              {unitPrice ? ` · ${unitPrice}` : ""}
            </p>

            {pdp.claims.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {pdp.claims.map((claim) => <span key={claim.key} className="bg-blush px-3 py-1 text-xs font-semibold">{claim.label}</span>)}
              </div>
            )}

            {axes.map((axis) => (
              <fieldset key={axis.key} className="mt-6">
                <legend className="mb-3 text-sm font-semibold">
                  {axis.label}{selected[axis.key] ? `: ${selected[axis.key]}` : ""}
                </legend>
                <div className="flex flex-wrap gap-2">
                  {axis.values.map((value) => {
                    const state = optionAvailability(variants, selected, axis.key, value)
                    const pressed = selected[axis.key] === value
                    const shadeVariant = makeup && (axis.key === "shade" || axis.key === "colour")
                      ? variants.find((item) => selectedAttributesOf(item)[axis.key] === value)
                      : undefined
                    const hex = shadeVariant ? shadeMeta(shadeVariant, pdp.attributes).hex : ""
                    return (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={pressed}
                        disabled={!state.exists}
                        title={!state.available ? `${value} is unavailable` : value}
                        onClick={() => setVariant(resolveVariantSelection(variants, variant, axis.key, value))}
                        className={`min-h-11 min-w-11 cursor-pointer border px-3 py-2 text-sm hover:border-primary disabled:cursor-not-allowed disabled:opacity-40 ${pressed ? "border-secondary bg-secondary text-white" : "border-neutral-300"} ${!state.available ? "line-through" : ""}`}
                      >
                        {hex ? <span className="mr-2 inline-block size-4 rounded-full border border-white/40 align-middle" style={{ background: hex }} /> : null}
                        {value}
                      </button>
                    )
                  })}
                </div>
              </fieldset>
            ))}

            {selectedShade && (
              <div className="mt-4 border border-neutral-200 p-4 text-sm">
                <p className="font-semibold">{selectedShade.name}</p>
                <p className="mt-1 text-xs text-neutral-500">Shade code {selectedShade.code}</p>
                {selectedShade.undertone && <p className="mt-2 text-neutral-600">Undertone: {selectedShade.undertone}</p>}
                {(selectedShade.finish || selectedShade.coverage) && (
                  <p className="mt-1 text-neutral-600">{[selectedShade.finish, selectedShade.coverage].filter(Boolean).join(" · ")}</p>
                )}
                <p className="mt-1 text-neutral-600">{variant && variant.stock > 0 ? "Shade available" : "Shade unavailable"}</p>
              </div>
            )}

            <div aria-live="polite" className="mt-5 flex flex-wrap justify-between gap-3 border-t border-neutral-200 pt-5 text-xs text-neutral-600">
              <span>
                {!offer.available
                  ? "Out of stock"
                  : product.showLowStock !== false && (variant?.lowStock || product.lowStock || (offer.stock != null && offer.stock <= 5))
                    ? `Low stock · ${offer.stock} left`
                    : "In stock"}
              </span>
              {sku && <span>SKU: {sku}</span>}
            </div>

            {!offer.available && <BackInStockForm productId={product.id} variantId={variant?.id} />}

            <div className="mt-5 flex items-stretch gap-2">
              <div className="flex h-12 items-center border border-neutral-300">
                <button type="button" className="grid size-11 place-items-center" aria-label="Decrease quantity" onClick={() => setQuantity((value) => Math.max(1, value - 1))}><Minus size={14} /></button>
                <span className="min-w-8 text-center text-sm">{quantity}</span>
                <button type="button" className="grid size-11 place-items-center disabled:opacity-30" aria-label="Increase quantity" disabled={!offer.available || quantity >= maxQty} onClick={() => setQuantity((value) => Math.min(maxQty, value + 1))}><Plus size={14} /></button>
              </div>
              <div className="hidden flex-1 items-stretch gap-2 md:flex">
                <button type="button" disabled={!offer.available} onClick={() => add(quantity)} className="h-12 flex-1 border border-foreground/25 text-xs font-semibold uppercase tracking-wider hover:border-secondary hover:bg-secondary hover:text-white disabled:opacity-50">
                  {offer.available ? "Add to cart" : "Sold out"}
                </button>
                {offer.available && (
                  <button type="button" onClick={() => add(quantity, true)} className="h-12 flex-1 bg-primary text-xs font-semibold uppercase tracking-wider text-primary-foreground hover:bg-secondary hover:text-white">
                    Buy now
                  </button>
                )}
                <button
                  type="button"
                  aria-pressed={favorite}
                  aria-label={`${favorite ? "Remove from" : "Add to"} wishlist`}
                  onClick={() => {
                    rememberSelectedVariant(product.slug, variant?.id)
                    void shopping.toggleFavorite(product.slug)
                  }}
                  className={`grid size-12 place-items-center border border-neutral-300 ${favorite ? "text-primary" : ""}`}
                >
                  <Heart size={20} fill={favorite ? "currentColor" : "none"} />
                </button>
              </div>
            </div>

            {(pdp.offers.length > 0 || product.saleName) && (
              <div className="mt-5 bg-blush px-4 py-3 text-sm">
                <p className="text-xs font-semibold uppercase tracking-wide">Available offers</p>
                <ul className="mt-2 space-y-1">
                  {pdp.offers.map((item) => <li key={item.name}>{item.name}</li>)}
                </ul>
              </div>
            )}

            <PincodeCheck />
            <div className="mt-4 space-y-1 text-xs text-neutral-600">
              <p>Shipping is calculated by pack quantity at checkout, starting at ₹{SHIPPING_SLABS[0].chargeInr}.</p>
              {pdp.deliveryRestrictions && <p>{pdp.deliveryRestrictions}</p>}
              <p>{productReturnLabel(pdp.allowReturn)} <a href="/returns" className="underline underline-offset-4">View return policy</a></p>
            </div>
          </section>
        </div>

        {quickInfo.length > 0 && (
          <section className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {quickInfo.map((item) => (
              <div key={item.key} className="bg-[#f7f7f7] px-4 py-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-neutral-500">{item.label}</p>
                <p className="mt-1 text-sm">{item.value}</p>
              </div>
            ))}
          </section>
        )}

        {keyIngredients.length > 0 && (
          <section className="mt-12">
            <h2 className="font-heading text-xl font-bold uppercase">Key ingredients</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {keyIngredients.map((item) => (
                <article key={`${item.name}-${item.variantId ?? "all"}`} className="flex gap-3 border border-neutral-200 p-4">
                  {item.image && (
                    <div className="relative size-16 shrink-0 bg-[#f7f7f7]">
                      <Image src={item.image} alt="" fill sizes="64px" className="object-cover" />
                    </div>
                  )}
                  <div>
                    {item.slug ? <Link href={`/shop/ingredient/${item.slug}`} className="font-semibold hover:text-primary">{item.name}</Link> : <p className="font-semibold">{item.name}</p>}
                    {item.benefits && <p className="mt-1 text-sm text-neutral-600">{item.benefits}</p>}
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {pdp.usage.steps.length > 0 && (
          <section className="mt-12">
            <h2 className="font-heading text-xl font-bold uppercase">How to use</h2>
            <ol className="mt-5 grid gap-4 md:grid-cols-2">
              {pdp.usage.steps.map((step, index) => (
                <li key={`${step.title}-${index}`} className="flex gap-4 border border-neutral-200 p-4">
                  <span className="grid size-8 shrink-0 place-items-center bg-secondary text-xs font-semibold text-white">{index + 1}</span>
                  <div>
                    {step.title && <p className="font-semibold">{step.title}</p>}
                    <p className="mt-1 text-sm leading-6 text-neutral-600">{step.instruction}</p>
                    {normalizeMediaUrl(step.imageUrl) && (
                      <div className="relative mt-3 aspect-video bg-[#f7f7f7]">
                        <Image src={normalizeMediaUrl(step.imageUrl)!} alt="" fill sizes="320px" className="object-contain" />
                      </div>
                    )}
                    {normalizeMediaUrl(step.videoUrl) && <video src={normalizeMediaUrl(step.videoUrl)!} controls playsInline className="mt-3 w-full" />}
                  </div>
                </li>
              ))}
            </ol>
            {howToVideo && <video src={howToVideo.url} controls playsInline className="mt-5 w-full bg-black" />}
          </section>
        )}

        {beforeAfter.length > 0 && (
          <section className="mt-12">
            <h2 className="font-heading text-xl font-bold uppercase">Results</h2>
            <div className="mt-5 grid gap-6">
              {beforeAfter.map((item) => (
                <article key={item.id} className="grid gap-4 border border-neutral-200 p-4 md:grid-cols-2">
                  <div>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-500">Before</p>
                    <div className="relative aspect-[4/3] bg-[#f7f7f7]">
                      <Image src={item.beforeImage} alt="Before use" fill sizes="50vw" className="object-contain" />
                    </div>
                  </div>
                  <div>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-500">After</p>
                    <div className="relative aspect-[4/3] bg-[#f7f7f7]">
                      <Image src={item.afterImage} alt="After use" fill sizes="50vw" className="object-contain" />
                    </div>
                  </div>
                  <div className="md:col-span-2 text-sm text-neutral-600">
                    {item.usageDuration && <p>Usage duration: {item.usageDuration}</p>}
                    {item.description && <p className="mt-2 whitespace-pre-line">{item.description}</p>}
                    {item.supportingInfo && <p className="mt-2 whitespace-pre-line">{item.supportingInfo}</p>}
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        <ProductTrust
          pdp={pdp}
          shelfLife={product.shelfLife}
          minRemainingShelfLifeDays={product.minRemainingShelfLifeDays}
          requiresExpiry={product.requiresExpiry}
        />

        <div className="mt-12 border-t border-neutral-200">
          {sections.map((section) => (
            <Accordion key={section.title} title={section.title}>
              <p className="whitespace-pre-line">{section.content}</p>
            </Accordion>
          ))}
          {pdp.usage.steps.length > 0 && (
            <Accordion title="How to Use">
              <ol className="list-decimal space-y-2 pl-5">
                {pdp.usage.steps.map((step, index) => <li key={index}>{step.instruction}</li>)}
              </ol>
            </Accordion>
          )}
          {extraDetails.map((item) => (
            <Accordion key={item.title} title={item.title}>
              {product.sections.length ? <div dangerouslySetInnerHTML={{ __html: item.content }} /> : <p className="whitespace-pre-line">{item.content}</p>}
            </Accordion>
          ))}
          {pdp.faqs.length > 0 && (
            <Accordion title="Product FAQs">
              <div className="space-y-4">
                {pdp.faqs.map((item) => (
                  <div key={item.question}>
                    <p className="font-semibold text-foreground">{item.question}</p>
                    <p className="mt-1">{item.answer}</p>
                  </div>
                ))}
              </div>
            </Accordion>
          )}
        </div>

        <ProductReviews
          productId={product.id}
          productName={product.name}
          variants={variants.map((item) => ({ id: item.id, name: variantDisplayName(item) }))}
        />

        <ProductShelfSection title="Frequently bought together" products={relatedFrom("frequently_bought_together")} shopping={shopping} />
        <ProductShelfSection title="Complete your routine" products={[...relatedFrom("complete_routine"), ...relatedFrom("complementary")]} shopping={shopping} />
        <ProductShelfSection title="Related products" products={relatedFrom("related").length ? relatedFrom("related") : categoryRelated} shopping={shopping} />
        <ProductShelfSection title="Alternative products" products={relatedFrom("alternative")} shopping={shopping} />
        <ProductShelfSection
          title="Recently viewed"
          products={recentSlugs.map((slug) => catalogBySlug.get(slug)).filter((item): item is CatalogProduct => Boolean(item))}
          shopping={shopping}
        />
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-neutral-200 bg-white p-3 md:hidden">
        <div className="mx-auto flex max-w-7xl items-center gap-2">
          <button
            type="button"
            aria-pressed={favorite}
            aria-label={`${favorite ? "Remove from" : "Add to"} wishlist`}
            onClick={() => {
              rememberSelectedVariant(product.slug, variant?.id)
              void shopping.toggleFavorite(product.slug)
            }}
            className={`grid size-12 shrink-0 place-items-center border border-neutral-300 ${favorite ? "text-primary" : ""}`}
          >
            <Heart size={20} fill={favorite ? "currentColor" : "none"} />
          </button>
          <button type="button" disabled={!offer.available} onClick={() => add(quantity)} className="h-12 flex-1 border border-foreground/25 text-xs font-semibold uppercase tracking-wider disabled:opacity-50">
            {offer.available ? "Add to cart" : "Sold out"}
          </button>
          {offer.available && (
            <button type="button" onClick={() => add(quantity, true)} className="h-12 flex-1 bg-primary text-xs font-semibold uppercase tracking-wider text-primary-foreground">
              Buy now
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

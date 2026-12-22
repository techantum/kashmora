"use client"

import { useEffect, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Heart, Minus, Plus } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { getCartItems, setCartItemQuantity, type CartItem } from "@/lib/cart"
import { getFavoriteSlugs, syncFavoritesFromDb, toggleFavoriteSlug } from "@/lib/favorites"
import { FALLBACK_PRODUCT_IMAGE, normalizeMediaUrl, type StorefrontProduct } from "@/lib/storefront-products"
import { toast } from "@/lib/toast"

export type CatalogProduct = StorefrontProduct & {
  isCombo?: boolean
  bundleProducts?: Array<{ thumbnail?: string | null }>
}
type Variant = StorefrontProduct["variants"][number]

const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" })
const action = "inline-flex min-h-10 cursor-pointer items-center justify-center px-3 text-[11px] font-semibold uppercase tracking-wider transition-colors disabled:pointer-events-none disabled:opacity-50"
const outline = `${action} border border-foreground/25 hover:border-secondary hover:bg-secondary hover:text-white`

export function categoriesOf(product: StorefrontProduct) {
  return [...new Set([product.category, ...(product.categorySlugs ?? [])])]
    .filter((slug) => slug && slug !== "all")
}

export function defaultVariant(product: StorefrontProduct) {
  if (product.productKind !== "variant") return undefined
  return product.variants.find((v) => v.isDefault && v.stock > 0)
    ?? product.variants.find((v) => v.stock > 0)
    ?? product.variants.find((v) => v.isDefault)
    ?? product.variants[0]
}

export function variantLabel(variant: Variant) {
  return [...new Set([variant.name, variant.weight].filter(Boolean))].join(" · ") || variant.sku
}

// The API applies discounts before returning prices. Keep display, sort and cart in sync.
export function offerFor(product: StorefrontProduct, variant = defaultVariant(product)) {
  const price = variant?.price ?? product.finalPrice ?? product.price
  const original = variant ? variant.mrp : product.oldPrice
  const stock = variant?.stock ?? (product.productKind === "variant" ? 0 : product.stock)
  return {
    price,
    comparePrice: original && original > price ? original : price,
    stock,
    available: (stock ?? 0) > 0 && (variant != null || product.stockStatus !== "out_of_stock"),
  }
}

type Offer = ReturnType<typeof offerFor>

export function ProductPrice({ offer, large }: { offer: Offer; large?: boolean }) {
  const discounted = offer.comparePrice > offer.price
  return (
    <p className={`flex flex-wrap items-baseline gap-x-2 gap-y-1 ${large ? "text-2xl font-semibold" : "justify-center text-sm"}`}>
      <span className={discounted ? "text-primary-strong" : ""}>{currency.format(offer.price)}</span>
      {discounted && (
        <del className={`font-normal text-neutral-500 ${large ? "text-base" : "text-xs"}`}>
          {currency.format(offer.comparePrice)}
        </del>
      )}
    </p>
  )
}

export function useShopping() {
  const [cart, setCart] = useState<CartItem[]>([])
  const [favorites, setFavorites] = useState<string[]>([])
  const router = useRouter()

  useEffect(() => {
    const controller = new AbortController()
    const syncCart = () => setCart(getCartItems())
    const syncFavorites = () => {
      // Don't let a late initial response overwrite a wishlist change.
      controller.abort()
      setFavorites(getFavoriteSlugs())
    }
    syncCart()
    setFavorites(getFavoriteSlugs())
    window.addEventListener("storefront:cart-updated", syncCart)
    window.addEventListener("storefront:favorites-updated", syncFavorites)
    window.addEventListener("storage", syncCart)
    window.addEventListener("storage", syncFavorites)

    async function loadFavorites() {
      const token = localStorage.getItem("storefront_access_token")
      const userId = JSON.parse(localStorage.getItem("storefront_user") || "null")?.id
      if (!token || !userId) return
      const response = await fetch("/api/v1/favorites", {
        signal: controller.signal,
        headers: { Authorization: `Bearer ${token}`, "x-user-id": userId },
      })
      const result = await response.json()
      if (!controller.signal.aborted && response.ok && result.success && Array.isArray(result.data)) {
        syncFavoritesFromDb(result.data)
      }
    }
    loadFavorites().catch(() => { /* Keep the local wishlist available offline. */ })
    return () => {
      controller.abort()
      window.removeEventListener("storefront:cart-updated", syncCart)
      window.removeEventListener("storefront:favorites-updated", syncFavorites)
      window.removeEventListener("storage", syncCart)
      window.removeEventListener("storage", syncFavorites)
    }
  }, [])

  async function toggleFavorite(slug: string) {
    if (!localStorage.getItem("storefront_access_token")) {
      localStorage.setItem("storefront_pending_wishlist_slug", slug)
      router.push(`/login?next=${encodeURIComponent(location.pathname + location.search)}`)
      return
    }
    if (await toggleFavoriteSlug(slug)) toast.success("Added to favorites")
    else toast.info("Removed from favorites")
  }

  return { cart, favorites, toggleFavorite }
}

type Shopping = ReturnType<typeof useShopping>
type ProductProps = { product: CatalogProduct; shopping: Shopping }

function FavoriteButton({ product, shopping, large }: ProductProps & { large?: boolean }) {
  const active = shopping.favorites.includes(product.slug)
  return (
    <button
      type="button"
      aria-label={`${active ? "Remove from" : "Add to"} favorites: ${product.name}`}
      aria-pressed={active}
      onClick={() => shopping.toggleFavorite(product.slug)}
      className={`grid shrink-0 cursor-pointer place-items-center transition-colors hover:text-primary ${active ? "text-primary" : ""} ${large ? "size-12 border border-neutral-300" : "absolute right-1 top-1 size-10 sm:right-2 sm:top-2"}`}
    >
      <Heart size={large ? 21 : 18} strokeWidth={1.6} fill={active ? "currentColor" : "none"} />
    </button>
  )
}

export function PurchaseControls({ product, shopping, variant, large }: ProductProps & { variant?: Variant; large?: boolean }) {
  const router = useRouter()
  const { price, comparePrice, stock, available } = offerFor(product, variant)
  const quantity = shopping.cart.find((item) =>
    item.productId === product.id && (item.variantId ?? null) === (variant?.id ?? null),
  )?.quantity ?? 0

  function update(next: number) {
    const label = variant ? variantLabel(variant) : product.weight
    setCartItemQuantity({
      productId: product.id,
      variantId: variant?.id ?? null,
      variantLabel: label,
      variantOptions: label ? [label] : [],
      name: product.name,
      slug: product.slug,
      image: product.image,
      weight: variant?.weight ?? product.weight,
      sku: variant?.sku ?? product.sku,
      price,
      comparePrice,
      stock,
    }, next)
  }

  return (
    <div className={`flex flex-wrap items-stretch justify-center ${large ? "gap-2" : "gap-1.5"}`}>
      {quantity > 0 ? (
        <div className={`flex items-center justify-between border border-neutral-300 ${large ? "h-12 flex-1" : "h-10 grow"}`}>
          <button type="button" className="grid size-9 cursor-pointer place-items-center hover:text-primary" aria-label={`Decrease ${product.name} quantity`} onClick={() => update(quantity - 1)}>
            <Minus size={14} />
          </button>
          <span aria-live="polite" className="min-w-5 text-center text-sm">{quantity}</span>
          <button type="button" className="grid size-9 cursor-pointer place-items-center hover:text-primary disabled:opacity-30" aria-label={`Increase ${product.name} quantity`} disabled={!available || (stock != null && quantity >= stock)} onClick={() => update(quantity + 1)}>
            <Plus size={14} />
          </button>
        </div>
      ) : (
        <button type="button" disabled={!available} onClick={() => update(1)} className={`${outline} ${large ? "h-12 flex-1" : "grow"}`}>
          {available ? "Add to cart" : "Sold out"}
        </button>
      )}
      {available && (
        <button
          type="button"
          disabled={stock != null && quantity > stock}
          onClick={() => {
            if (!quantity) update(1)
            router.push("/checkout")
          }}
          className={`${action} ${large ? "h-12 flex-1 bg-primary text-primary-foreground hover:bg-secondary hover:text-white" : "grow bg-secondary text-white hover:bg-primary hover:text-primary-foreground"}`}
        >
          Buy now
        </button>
      )}
      {large && <FavoriteButton product={product} shopping={shopping} large />}
    </div>
  )
}

function VariantDialog({ product, shopping }: ProductProps) {
  return (
    <Dialog>
      <DialogTrigger className={`${outline} w-full`}>Select options</DialogTrigger>
      <DialogContent className="z-[150] max-h-[85dvh] overflow-y-auto rounded-none border-0 bg-white">
        <DialogTitle className="pr-6 font-heading leading-snug">{product.name}</DialogTitle>
        <DialogDescription>Choose an option to add to your cart.</DialogDescription>
        <div className="divide-y divide-neutral-200 border-y border-neutral-200">
          {product.variants.map((variant) => (
            <div className="flex flex-wrap items-center justify-between gap-3 py-4" key={variant.id}>
              <div className="flex flex-col items-start gap-1 text-sm font-semibold">
                {variantLabel(variant)}
                <ProductPrice offer={offerFor(product, variant)} />
              </div>
              <PurchaseControls product={product} variant={variant} shopping={shopping} />
            </div>
          ))}
        </div>
        <Link className={`${action} bg-primary text-primary-foreground hover:bg-secondary hover:text-white`} href="/cart">View cart</Link>
      </DialogContent>
    </Dialog>
  )
}

function ProductCard({ product, shopping }: ProductProps) {
  const offer = offerFor(product)
  const href = `/${product.isCombo ? "combo" : "product"}/${encodeURIComponent(product.slug)}`
  const badge = !offer.available ? "Sold out" : offer.comparePrice > offer.price ? "Sale" : product.isBestSeller ? "Best seller" : null
  const thumbnails = product.isCombo && (!product.image || product.image === FALLBACK_PRODUCT_IMAGE)
    ? product.bundleProducts?.map((item) => normalizeMediaUrl(item.thumbnail)).filter((url): url is string => !!url).slice(0, 3)
    : null
  return (
    <article className="relative flex min-w-0 flex-col text-center">
      <Link href={href} className="group mb-4 block grow">
        <div className="relative flex aspect-[6/7] overflow-hidden bg-[#f7f7f7]">
          {(thumbnails?.length ? thumbnails : [product.image]).map((src, index) => (
            <div key={index} className="relative flex-1">
              <Image
                src={src || FALLBACK_PRODUCT_IMAGE}
                alt=""
                fill
                sizes="(min-width: 1280px) 294px, (min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
                className="object-contain mix-blend-multiply transition-transform duration-500 motion-safe:group-hover:scale-105"
              />
            </div>
          ))}
          {badge && <span className="absolute left-0 top-0 bg-secondary px-2 py-1 text-[10px] font-semibold text-white">{badge}</span>}
        </div>
        <h3 className="mb-1.5 mt-4 break-words font-heading text-[13px] font-semibold leading-snug transition-colors group-hover:text-primary sm:text-sm">{product.name}</h3>
        <ProductPrice offer={offer} />
      </Link>
      <FavoriteButton product={product} shopping={shopping} />
      {product.isCombo ? (
        <Link href={href} className={outline}>View combo</Link>
      ) : product.productKind === "variant" && product.variants.length ? (
        <VariantDialog product={product} shopping={shopping} />
      ) : (
        <PurchaseControls product={product} shopping={shopping} />
      )}
    </article>
  )
}

export function ProductGrid({ products, shopping }: { products: CatalogProduct[]; shopping: Shopping }) {
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-9 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4 lg:gap-x-6 lg:gap-y-12">
      {products.map((product) => <ProductCard key={`${product.isCombo ? "combo" : "product"}-${product.id}`} product={product} shopping={shopping} />)}
    </div>
  )
}

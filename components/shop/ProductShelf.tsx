"use client"

import { useEffect, useState, type ReactNode } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ChevronLeft, ChevronRight, Heart, ShoppingBag } from "lucide-react"
import useEmblaCarousel from "embla-carousel-react"
import { addToCart, getCartQuantity } from "@/lib/cart"
import { getFavoriteSlugs, toggleFavoriteSlug } from "@/lib/favorites"
import type { StorefrontProduct } from "@/lib/storefront-products"
import { formatInr } from "@/lib/product-display"
import type { ShopSection } from "@/lib/shop-content"
import { toast } from "@/lib/toast"

export function Rail({ children, label, layout }: { children: ReactNode; label: string; layout: string }) {
  const [ref, api] = useEmblaCarousel({ align: "start", containScroll: "trimSnaps" })
  const [prev, setPrev] = useState(false)
  const [next, setNext] = useState(false)
  useEffect(() => {
    if (!api) return
    const sync = () => { setPrev(api.canScrollPrev()); setNext(api.canScrollNext()) }
    sync()
    api.on("select", sync).on("reInit", sync)
    return () => { api.off("select", sync).off("reInit", sync) }
  }, [api])
  return <div className={`shop-rail ${layout}`} role="region" aria-label={label}>
    <div ref={ref} className="shop-viewport"><div className="shop-track">{children}</div></div>
    {(prev || next) && <div className="shop-controls">
      <button aria-label={`Previous ${label}`} disabled={!prev} onClick={() => api?.scrollPrev()}><ChevronLeft /></button>
      <button aria-label={`Next ${label}`} disabled={!next} onClick={() => api?.scrollNext()}><ChevronRight /></button>
    </div>}
  </div>
}

function collection(products: StorefrontProduct[], source?: string) {
  switch (source) {
    case "featured": return products.filter(p => p.isFeatured)
    case "bestsellers": return products.filter(p => p.isBestSeller)
    case "sale": return products.filter(p => p.oldPrice > (p.finalPrice ?? p.price))
    default: return products
  }
}

export function ProductShelf({ section, products, compact = false, selected }: {
  section: ShopSection; products: StorefrontProduct[]; compact?: boolean; selected?: StorefrontProduct[]
}) {
  const router = useRouter()
  const [favorites, setFavorites] = useState<string[]>([])
  const [selectedTab, setSelected] = useState("")
  useEffect(() => {
    const sync = () => setFavorites(getFavoriteSlugs())
    sync()
    window.addEventListener("storefront:favorites-updated", sync)
    window.addEventListener("storage", sync)
    return () => {
      window.removeEventListener("storefront:favorites-updated", sync)
      window.removeEventListener("storage", sync)
    }
  }, [])

  const tabs = selected ? [] : section.items.filter(t => t.title && t.source && collection(products, t.source).length)
  const source = tabs.find(t => t.source === selectedTab)?.source ?? tabs[0]?.source ?? section.source
  const items = (selected ?? collection(products, source)).slice(0, section.limit ?? 15)
  if (!items.length || (!selected && section.items.length && !tabs.length)) return null

  async function wishlist(slug: string) {
    if (!localStorage.getItem("storefront_access_token")) {
      localStorage.setItem("storefront_pending_wishlist_slug", slug)
      router.push("/login?next=/")
      return
    }
    const added = await toggleFavoriteSlug(slug)
    toast.success(added ? "Added to wishlist" : "Removed from wishlist")
  }

  function buy(p: StorefrontProduct) {
    if (p.productKind === "variant") return router.push(`/product/${p.slug}`)
    if (getCartQuantity(p.id) >= (p.stock ?? 0)) {
      toast.info("No more stock available")
      return
    }
    addToCart({
      productId: p.id, slug: p.slug, sku: p.sku, image: p.image, name: p.name, stock: p.stock,
      price: p.finalPrice ?? p.price, comparePrice: p.oldPrice, weight: p.weight,
    })
    toast.success("Added to cart", p.name)
  }

  return <section className={compact ? "shop-famous" : "shop-featured"}>
    <h2 className="shop-heading">{section.title}</h2>
    {(section.subtitle || section.description) && <p className="shop-intro">{section.subtitle || section.description}</p>}
    {tabs.length > 0 && <div className="shop-tabs" role="group" aria-label={section.title}>
      {tabs.map(tab => <button key={tab.source} aria-pressed={source === tab.source} onClick={() => setSelected(tab.source!)}>{tab.title}</button>)}
    </div>}
    <Rail key={source} layout={compact ? "three-up" : "five-up"} label={section.title || "Products"}>
      {items.map(p => {
        const url = `/product/${p.slug}`
        const price = p.finalPrice ?? p.price
        const sale = p.oldPrice > price
        const available = p.productKind === "variant" ? p.variants.some(v => v.stock > 0) : p.stockStatus === "in_stock" && Number(p.stock) > 0
        const saved = favorites.includes(p.slug)
        return <article className="shop-product" key={p.id}>
          <div className="shop-photo">
            <Link href={url}><img loading="lazy" src={p.image} alt={p.name} /></Link>
            {(!available || sale) && <small>{available ? "Sale" : "Sold out"}</small>}
            <div className="shop-product-tools">
              <button aria-label={`Wishlist ${p.name}`} aria-pressed={saved} onClick={() => void wishlist(p.slug)}><Heart fill={saved ? "currentColor" : "none"} /></button>
              <button disabled={!available} aria-label={`${p.productKind === "variant" ? "Choose options for" : "Add to cart:"} ${p.name}`} onClick={() => buy(p)}><ShoppingBag /></button>
            </div>
          </div>
          <h3><Link href={url}>{p.name}</Link></h3>
          <p>{formatInr(price)}{sale && <del>{formatInr(p.oldPrice)}</del>}</p>
        </article>
      })}
    </Rail>
  </section>
}

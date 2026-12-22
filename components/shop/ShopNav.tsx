"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useCallback, useEffect, useRef, useState } from "react"
import { ChevronDown, Heart, Menu, Search, ShoppingCart, User, X } from "lucide-react"
import { useSearch } from "@/hooks/useSearch"
import { BrandLogo } from "@/components/BrandLogo"
import type { ShopCategory, ShopItem, ShopSections } from "@/lib/shop-content"
import { useBrandName } from "@/components/providers/brand-provider"
import LocationDropdown from "../LocationDropdown"
import CartDropdown from "../CartDropdown"
import type { CartItem } from "@/lib/cart"

type Props = {
  sections: ShopSections
  categories: ShopCategory[]
  cart: CartItem[]
  cartOpen: boolean
  openCart: () => void
  closeCart: () => void
  changeQty: (id: string, delta: number) => void
  wishlist: number
  loggedIn: boolean
  profileHref: string
  logout: () => void
}

function target(item: ShopItem) {
  return item.category ? `/products?category=${encodeURIComponent(item.category)}` : item.url
}

export function ShopNav({ sections, categories, cart, cartOpen, openCart, closeCart, changeQty, wishlist, loggedIn, profileHref, logout }: Props) {
  const name = useBrandName()
  const pathname = usePathname()
  const [mobile, setMobile] = useState(false)
  const [panel, setPanel] = useState("")
  const header = useRef<HTMLElement>(null)
  const { searchOpen, setSearchOpen, searchQuery, setSearchQuery, searchResults, handleSearch } = useSearch()
  const data = sections.header
  const toggle = (key: string) => setPanel(p => p === key ? "" : key)
  const count = cart.reduce((sum, item) => sum + item.quantity, 0)
  const close = useCallback(() => { setMobile(false); setPanel(""); setSearchOpen(false) }, [setSearchOpen])
  useEffect(() => {
    const outside = (e: PointerEvent) => { if (!header.current?.contains(e.target as Node)) close() }
    const keyboard = (e: KeyboardEvent) => { if (e.key === "Escape") close() }
    document.addEventListener("pointerdown", outside)
    document.addEventListener("keydown", keyboard)
    return () => {
      document.removeEventListener("pointerdown", outside)
      document.removeEventListener("keydown", keyboard)
    }
  }, [close])
  useEffect(() => { close() }, [pathname,close])

  return <header className="shop-header" ref={header}>
    {data?.description && <div className="shop-announcement">{data.description}</div>}
    <div className="shop-navigation">
      <button aria-label="Toggle menu" aria-expanded={mobile} className="shop-menu-toggle" onClick={() => { setMobile(!mobile); setPanel("") }}>
        {mobile ? <X /> : <Menu />}
      </button>
      <Link className="shop-logo" href="/" onClick={close}>
        <BrandLogo fallbackImage={data?.image} textClassName="block max-w-[min(215px,17vw)] truncate text-[clamp(34px,2.7vw,50px)] px-2 pt-2" />
        {!data?.image && data?.label && <small>{data.label}</small>}
      </Link>
      <nav className={`shop-links ${mobile ? "is-open" : ""}`} aria-label="Main menu">
        {data?.items.map((item, index) => {
          if (item.source === "pages" || item.title?.trim().toLowerCase() === "pages") return null
          const href = target(item)
          const links: ShopItem[] = item.source === "catalog"
            ? categories.map(c => ({ title: c.name, category: c.slug }))
            : []
          const title = item.source === "catalog" || /^(catalog|catalogue)$/i.test(item.title || "")
            ? "Our Products"
            : item.title
          const id = `nav-${index}`
          if (!title || (!href && !links.length)) return null
          return <div key={id} className="shop-menu-entry" onMouseLeave={() => !mobile && setPanel("")}>
            {links.length > 0 ? <>
              <button type="button" aria-expanded={panel === id} aria-haspopup="true" onClick={() => toggle(id)}>
                {title}<ChevronDown size={13} />
              </button>
              {panel === id && <div className="shop-popup">
                {href && <Link href={href} onClick={close}>All products</Link>}
                {links.map((link,i) => target(link) && link.title &&
                  <Link key={i} href={target(link)!} onClick={close}>{link.title}</Link>)}
              </div>}
            </> : href && <Link href={href} aria-current={href === pathname ? "page" : undefined} onClick={close}>{title}</Link>}
          </div>
        })}
        <div className="shop-mobile-location"><LocationDropdown /></div>
      </nav>
      <div className="shop-actions">
        <div>
          <button aria-label="My account" aria-expanded={panel === "account"} onClick={() => toggle("account")}><User fill="currentColor" /></button>
          {panel === "account" && <div className="shop-popup">
            {loggedIn ? <>
              <Link href={profileHref} onClick={close}>My profile</Link>
              <Link href="/profile?tab=orders" onClick={close}>My orders</Link>
              <button onClick={() => { close(); logout() }}>Sign out</button>
            </> : <Link href="/login" onClick={close}>Sign in</Link>}
            <LocationDropdown />
          </div>}
        </div>
        <div onMouseEnter={openCart} onMouseLeave={closeCart}>
          <Link aria-label={`Cart, ${count} items`} href="/cart" onClick={close}><ShoppingCart /><sup>{count}</sup></Link>
          <div className="hidden lg:block">
            <CartDropdown items={cart} total={cart.reduce((sum, i) => sum + i.price * i.quantity, 0)} open={cartOpen}
              onIncrement={id => changeQty(id, 1)} onDecrement={id => changeQty(id, -1)} />
          </div>
        </div>
        <Link href="/favorites" aria-label="Wishlist" onClick={close}><Heart fill="currentColor" />{wishlist > 0 && <sup>{wishlist}</sup>}</Link>
        <button aria-label="Search" onClick={() => { setMobile(false); setPanel(""); setSearchOpen(true) }}><Search /></button>
      </div>
    </div>
    {searchOpen && <div className="shop-search-layer" onClick={close}>
      <div role="dialog" aria-label="Search products" className="shop-search" onClick={e => e.stopPropagation()}>
        <form onSubmit={handleSearch}>
          <input autoFocus type="search" aria-label="Search products" placeholder="Search products" value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
          <button type="submit" aria-label="Submit search"><Search /></button>
          <button type="button" aria-label="Close search" onClick={close}><X /></button>
        </form>
        {searchResults.slice(0, 8).map(item => <Link key={item.id} href={`/${"isCombo" in item && item.isCombo ? "combo" : "product"}/${item.slug}`} onClick={close}>
          <img src={item.image} alt="" />{item.name}<strong>₹{item.finalPrice ?? item.price}</strong>
        </Link>)}
        {searchQuery && !searchResults.length && <p>No matching products.</p>}
      </div>
    </div>}
  </header>
}

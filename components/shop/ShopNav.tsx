"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useCallback, useEffect, useRef, useState } from "react"
import { ChevronDown, Heart, Menu, Search, ShoppingCart, User, X } from "lucide-react"
import { useSearch } from "@/hooks/useSearch"
import { BrandLogo } from "@/components/BrandLogo"
import type { ShopItem, ShopNavLink, ShopSections } from "@/lib/shop-content"
import { announcementMessages } from "@/lib/homepage"
import { useBrandName } from "@/components/providers/brand-provider"
import LocationDropdown from "../LocationDropdown"
import CartDropdown from "../CartDropdown"
import type { CartItem } from "@/lib/cart"

type Props = {
  sections: ShopSections
  nav: ShopNavLink[]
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

function AnnouncementBar({ items }: { items: ShopItem[] }) {
  const [index, setIndex] = useState(0)
  const [ready, setReady] = useState(false)
  useEffect(() => { setReady(true) }, [])
  useEffect(() => {
    if (!ready || items.length < 2) return
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % items.length), 5200)
    return () => window.clearInterval(timer)
  }, [items.length, ready])
  const item = items[index] ?? items[0]
  if (!item) return null
  const text = [item.title, item.description, item.coupon ? `Code ${item.coupon}` : ""].filter(Boolean).join(" · ")
  const content = <>
    <span>{text}</span>
    {item.label && item.url ? <strong>{item.label}</strong> : null}
  </>
  return <div className="shop-announcement" role="region" aria-label="Announcements">
    {item.url ? <Link href={item.url}>{content}</Link> : content}
    {items.length > 1 && <div className="shop-announcement-dots">
      {items.map((_, i) => <button key={i} aria-label={`Show announcement ${i + 1}`} aria-pressed={i === index} onClick={() => setIndex(i)} />)}
    </div>}
  </div>
}

export function ShopNav({ sections, nav, cart, cartOpen, openCart, closeCart, changeQty, wishlist, loggedIn, profileHref, logout }: Props) {
  const name = useBrandName()
  const pathname = usePathname()
  const [mobile, setMobile] = useState(false)
  const [panel, setPanel] = useState("")
  const header = useRef<HTMLElement>(null)
  const { searchOpen, setSearchOpen, searchQuery, setSearchQuery, searchResults, grouped, popular, recent, recommendations, handleSearch, rememberSearch } = useSearch()
  const data = sections.header
  const announcements = announcementMessages(sections.announcement || (data?.description ? { items: [], description: data.description } : undefined))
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
    {announcements.length > 0 && sections.announcement?.hidden !== true && <AnnouncementBar items={announcements} />}
    <div className="shop-navigation">
      <button aria-label="Toggle menu" aria-expanded={mobile} className="shop-menu-toggle" onClick={() => { setMobile(!mobile); setPanel("") }}>
        {mobile ? <X /> : <Menu />}
      </button>
      <Link className="shop-logo" href="/" onClick={close}>
        <BrandLogo fallbackImage={data?.image} className="shop-logo-image" textClassName="shop-logo-text" />
      </Link>
      <nav className={`shop-links ${mobile ? "is-open" : ""}`} aria-label="Main menu">
        {nav.map((item, index) => {
          const id = `nav-${index}`
          const children = item.children?.filter(child => child.title && child.url) ?? []
          if (!item.title || (!item.url && !children.length)) return null
          return <div key={id} className="shop-menu-entry" onMouseEnter={() => !mobile && children.length && setPanel(id)} onMouseLeave={() => !mobile && setPanel("")}>
            {children.length > 0 ? <>
              <button type="button" aria-expanded={panel === id} aria-haspopup="true" onClick={() => toggle(id)}>
                {item.title}<ChevronDown size={13} />
              </button>
              {panel === id && <div className={`shop-popup ${children.length > 6 ? "shop-mega" : ""}`}>
                {item.url && <Link href={item.url} onClick={close}>View all</Link>}
                {children.map((link,i) => <Link key={i} href={link.url} onClick={close}>{link.title}</Link>)}
              </div>}
            </> : <Link href={item.url} aria-current={item.url === pathname ? "page" : undefined} onClick={close}>{item.title}</Link>}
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
        {!searchQuery && recent.length > 0 && <div className="shop-search-group"><p>Recent searches</p>{recent.map(item => <button key={item} type="button" onClick={() => { rememberSearch(item); setSearchQuery(item) }}>{item}</button>)}</div>}
        {!searchQuery && popular.length > 0 && <div className="shop-search-group"><p>Popular searches</p>{popular.map(item => <button key={item} type="button" onClick={() => setSearchQuery(item)}>{item}</button>)}</div>}
        {searchResults.slice(0, 6).map(item => <Link key={item.id} href={`/product/${item.slug}`} onClick={close}>
          <img src={item.image} alt="" />
          <span>{item.name}{item.brand ? <small>{item.brand}</small> : null}</span>
          <strong>₹{item.finalPrice ?? item.price}</strong>
        </Link>)}
        {grouped.categories.length > 0 && <div className="shop-search-group"><p>Categories</p>{grouped.categories.map(item => <Link key={item.href} href={item.href} onClick={close}>{item.label}</Link>)}</div>}
        {grouped.ingredients.length > 0 && <div className="shop-search-group"><p>Ingredients</p>{grouped.ingredients.map(item => <Link key={item.href} href={item.href} onClick={close}>{item.label}</Link>)}</div>}
        {grouped.concerns.length > 0 && <div className="shop-search-group"><p>Concerns</p>{grouped.concerns.map(item => <Link key={item.href} href={item.href} onClick={close}>{item.label}</Link>)}</div>}
        {searchQuery && !searchResults.length && <>
          <p>No matching products.</p>
          {recommendations.map(item => <Link key={item.href} href={item.href} onClick={close}>
            {item.image ? <img src={item.image} alt="" /> : null}{item.label}<strong>{item.meta}</strong>
          </Link>)}
        </>}
      </div>
    </div>}
    <span className="sr-only">{name}</span>
  </header>
}

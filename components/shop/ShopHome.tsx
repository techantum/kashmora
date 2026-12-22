"use client"

import { useEffect, useRef, useState, type FormEvent } from "react"
import Link from "next/link"
import { CalendarDays, CircleUserRound, Gift, Headphones, Send, ShieldCheck, Truck } from "lucide-react"
import type { ShopCategory, ShopItem, ShopSection, ShopSections } from "@/lib/shop-content"
import type { StorefrontProduct } from "@/lib/storefront-products"
import { ProductShelf, Rail } from "./ProductShelf"

function Action({ item }: { item: ShopItem }) {
  return item.label && item.url ? <Link className="shop-cta" href={item.url}>{item.label}</Link> : null
}

function Hero({ section, socials }: { section: ShopSection; socials?: ShopSection }) {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const start = useRef(0)
  const slides = section.items.filter(s => s.title && s.image)
  const slide = slides[index] ?? slides[0]
  const total = String(slides.length).padStart(2, "0")
  useEffect(() => {
    if (slides.length < 2 || paused) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const timer = window.setInterval(() => setIndex(i => (i + 1) % slides.length), 5600)
    return () => window.clearInterval(timer)
  }, [paused, slides.length])
  if (!slide) return null
  return <section className="shop-hero" aria-label={section.title} aria-roledescription="carousel"
    onMouseEnter={() => setPaused(true)}
    onMouseLeave={() => setPaused(false)}
    onFocusCapture={() => setPaused(true)}
    onBlurCapture={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPaused(false) }}
    onTouchStart={e => { start.current = e.touches[0].clientX }}
    onTouchEnd={e => {
      const dx = e.changedTouches[0].clientX - start.current
      if (Math.abs(dx) > 60) setIndex(i => (i + slides.length - Math.sign(dx)) % slides.length)
    }}>
    <div className="shop-hero-copy" aria-live="polite">
      {slides.length > 1 && <div className="shop-pagination" aria-hidden={false}>
        <span>{String(index + 1).padStart(2, "0")}</span>
        <i />
        <span>{total}</span>
        <div>
          {slides.map((s,i) => <button key={i} aria-pressed={index === i} aria-label={`Show slide ${i+1}: ${s.title}`} onClick={() => setIndex(i)}>{String(i+1).padStart(2,"0")}</button>)}
        </div>
      </div>}
      <div className="shop-hero-copy-inner" key={index}>
        {slide.eyebrow && <p className="shop-hero-script">{slide.eyebrow}</p>}
        <h1>{slide.title}</h1>
        {slide.description && <p className="shop-hero-desc">{slide.description}</p>}
        <Action item={slide} />
      </div>
    </div>
    <div className="shop-hero-stage">
      {section.title && <p className="shop-hero-collection">{section.title}</p>}
      <div className="shop-hero-hang">
        {slides.map((item, i) => (
          <figure key={item.image} className={i === index ? "is-active" : ""}>
            <img
              src={item.image}
              alt={i === index ? item.description || item.title || "" : ""}
              fetchPriority={i === 0 ? "high" : "low"}
            />
          </figure>
        ))}
      </div>
      <div className="shop-social-rail">
        {socials?.items.map(item => item.url && item.title && <a key={item.title} href={item.url} target="_blank" rel="noopener noreferrer">{item.title}</a>)}
      </div>
    </div>
  </section>
}

function Categories({ section, categories, large = false }: { section: ShopSection; categories: ShopCategory[]; large?: boolean }) {
  if (!large) {
    const entries = section.items.flatMap(item => {
      const category = categories.find(c => c.slug === item.category)
      if (!category) return []
      const image = item.image || category.icon || category.image
      const name = item.title || category.name
      return image && name ? [{ slug: category.slug, image, name, tone: item.tone, badge: item.label }] : []
    })
    if (!entries.length) return null
    return <section className="shop-shortcuts">
      {section.title && <h2 className="shop-heading">{section.title}</h2>}
      <div>{entries.map(({ slug, image, name, tone, badge }) => <Link key={slug} href={`/products?category=${encodeURIComponent(slug)}`} data-tone={tone || "mint"}>
        {badge && <span className="shop-shortcut-badge" data-badge={badge.toLowerCase()}>{badge}</span>}
        <img loading="lazy" src={image} alt="" />
        <h3>{name}</h3>
      </Link>)}</div>
    </section>
  }
  const fromCms = section.items.flatMap(item => {
    const category = categories.find(c => c.slug === item.category)
    if (!category) return []
    const image = category.image || category.icon || item.image
    return image ? [{ ...category, image }] : []
  })
  const listed = new Set(fromCms.map(entry => entry.slug))
  const extras = categories.flatMap(category => {
    if (listed.has(category.slug)) return []
    return category.image ? [{ ...category, image: category.image }] : []
  })
  const entries = fromCms.length || extras.length ? [...fromCms, ...extras] : []
  if (!entries.length) return null
  return <section className="shop-special">
    {section.title && <h2 className="shop-heading">{section.title}</h2>}
    <div>{entries.map(({slug, image, name, count}) => <Link key={slug} href={`/products?category=${encodeURIComponent(slug)}`}>
      <img loading="lazy" src={image} alt="" />
      <h3>{name}</h3>
      <span>{count} {count === 1 ? "item" : "items"}</span>
    </Link>)}</div>
  </section>
}

function Stories({ section, reviews }: { section: ShopSection; reviews: ShopItem[] }) {
  const [index, setIndex] = useState(0)
  const items = reviews.length ? reviews : section.items.filter(i => i.description).slice(0,5)
  const item = items[index] ?? items[0]
  if (!item) return null
  return <section className="shop-stories">
    <h2>{reviews.length ? section.title : section.eyebrow}</h2>
    <div className="shop-story-list">
      <div className="shop-faces">
        {items.map((entry, i) => <button key={i} aria-label={`Show ${i+1}: ${entry.title || entry.author}`} aria-pressed={i === index} onClick={() => setIndex(i)}>
          {entry.image ? <img src={entry.image} loading="lazy" alt="" /> : <CircleUserRound />}
        </button>)}
      </div>
      <div className="shop-quote" aria-live="polite">
        <p>{item.description}</p>
        <div>
          {item.image && <img src={item.image} alt="" loading="lazy" />}
          <div><strong>{item.author}</strong>{item.url ? <Link href={item.url}>{item.title}</Link> : <span>{item.title}</span>}</div>
        </div>
      </div>
    </div>
  </section>
}

function Newsletter({ section }: { section: ShopSection }) {
  const [sending, setSending] = useState(false)
  const [message, setMessage] = useState("")
  async function subscribe(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const email = String(new FormData(form).get("email") || "").trim()
    setSending(true)
    setMessage("")
    try {
      const res = await fetch("/api/v1/newsletter", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error()
      form.reset()
      setMessage(data.message)
    } catch {
      setMessage("Could not subscribe. Please try again.")
    } finally { setSending(false) }
  }
  return <section className="shop-newsletter">
    {section.image && <img src={section.image} alt="" loading="lazy" />}
    <h2 className="shop-heading">{section.title}</h2>
    <p>{section.description}</p>
    <form onSubmit={subscribe}>
      <input type="email" name="email" autoComplete="email" required maxLength={254} aria-label="Email address" placeholder={section.eyebrow} />
      <button disabled={sending}>{sending ? "…" : section.label}<Send size={15} /></button>
    </form>
    <div role="status">{message}</div>
  </section>
}

const icons = { truck: Truck, gift: Gift, shield: ShieldCheck, support: Headphones }

export function ShopHome({ sections: s, categories, products, reviews }: {
  sections: ShopSections; categories: ShopCategory[]; products: StorefrontProduct[]; reviews: ShopItem[]
}) {
  const banner = s.promotion
  return <div className="shop-home">
    {s.hero && <Hero section={s.hero} socials={s.socials} />}
    {s.shortcuts && <Categories section={s.shortcuts} categories={categories} />}
    {s.campaigns && <section className="shop-campaigns">
      {s.campaigns.items.filter(i => i.image && i.url).map((item,i) => <Link key={i} href={item.url!} data-tone={item.tone}>
        <img src={item.image} loading="lazy" alt="" />
        <div>
          <h2>{item.title}</h2>
          <p>{item.eyebrow}</p>
          {item.label && <span>{item.label}</span>}
        </div>
      </Link>)}
    </section>}
    {s.featured && <ProductShelf section={s.featured} products={products} />}
    {(s.collections || s.spotlight) && <div className="shop-gold">
      {s.collections?.image && <img className="shop-gold-bg" src={s.collections.image} alt="" loading="lazy" />}
      {s.collections && <ProductShelf section={s.collections} products={products} compact />}
      {s.spotlight && <Categories section={s.spotlight} categories={categories} large />}
    </div>}
    {s.testimonials && <Stories section={s.testimonials} reviews={reviews} />}
    {banner && <section className="shop-promotion">
      {banner.image && <img src={banner.image} alt="" loading="lazy" />}
      <div>
        <p>{banner.eyebrow}</p>
        <h2>{banner.title}</h2>
        <strong>{banner.description}</strong>
        <Action item={banner} />
      </div>
      {banner.items[0]?.image && <img src={banner.items[0].image} alt="" loading="lazy" />}
    </section>}
    {s.news?.items.length ? <section className="shop-news" id="news">
      <h2 className="shop-heading">{s.news.title}</h2>
      <Rail label={s.news.title || "News"} layout="two-up">
        {s.news.items.filter(i => i.slug && i.title && i.body).map(item => <article key={item.slug}>
          {item.image && <img src={item.image} alt="" loading="lazy" />}
          <div>
            <div className="shop-byline">
              {item.author && <span><CircleUserRound />{item.author}</span>}
              {item.date && <span><CalendarDays />{item.date}</span>}
            </div>
            <h3>{item.title}</h3>
            <p>{item.description}</p>
            <Link href={`/news/${encodeURIComponent(item.slug!)}`} className="shop-cta">{s.news?.label}</Link>
          </div>
        </article>)}
      </Rail>
    </section> : null}
    {s.partners?.items.length ? <div className="shop-partners">
      {s.partners.items.map((item,i) => {
        if (!item.image) return null
        const image = <img key={i} loading="lazy" src={item.image} alt={item.title || ""} />
        return item.url ? <Link key={i} href={item.url}>{image}</Link> : image
      })}
    </div> : null}
    {s.benefits?.items.length ? <div className="shop-benefits">
      {s.benefits.items.map((item,i) => {
        const Icon = icons[item.icon as keyof typeof icons]
        return <div key={i}>
          {Icon && <Icon />}<h3>{item.title}</h3><p>{item.description}</p>
        </div>
      })}
    </div> : null}
    {s.newsletter && <Newsletter section={s.newsletter} />}
  </div>
}

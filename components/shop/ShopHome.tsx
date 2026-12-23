"use client"

import { useEffect, useRef, useState, type FormEvent } from "react"
import Link from "next/link"
import { CalendarDays, CircleUserRound, Gift, Headphones, Send, ShieldCheck, Truck } from "lucide-react"
import type { ShopCategory, ShopCombo, ShopFacet, ShopItem, ShopSection } from "@/lib/shop-content"
import type { ResolvedHomeSection } from "@/lib/homepage"
import type { StorefrontProduct } from "@/lib/storefront-products"
import { formatInr } from "@/lib/product-display"
import { ProductShelf, Rail } from "./ProductShelf"
import { withRecaptcha } from "@/lib/recaptcha"

function ShopNow() {
  return <Link className="shop-cta shop-cta-now" href="/products">Shop Now</Link>
}

function Hero({ section, socials }: { section: ShopSection; socials?: ShopSection }) {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const start = useRef(0)
  const slides = section.items.filter(s => s.title && (s.image || s.mobileImage))
  const slide = slides[index] ?? slides[0]
  const total = String(slides.length).padStart(2, "0")
  useEffect(() => {
    if (slides.length < 2 || paused) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const timer = window.setInterval(() => setIndex(i => (i + 1) % slides.length), 5600)
    return () => window.clearInterval(timer)
  }, [paused, slides.length])
  if (!slide) return null
  const align = slide.align || section.align || "left"
  return <section className="shop-hero" data-align={align} aria-label={section.title} aria-roledescription="carousel"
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
        {(slide.campaign || slide.eyebrow) && <p className="shop-hero-script">{slide.campaign || slide.eyebrow}</p>}
        <h1>{slide.title}</h1>
        {slide.description && <p className="shop-hero-desc">{slide.description}</p>}
        <ShopNow />
      </div>
    </div>
    <div className="shop-hero-stage">
      {section.title && <p className="shop-hero-collection">{section.title}</p>}
      <div className="shop-hero-hang">
        {slides.map((item, i) => (
          <figure key={`${item.image}-${i}`} className={i === index ? "is-active" : ""}>
            <picture>
              {item.mobileImage && <source media="(max-width: 700px)" srcSet={item.mobileImage} />}
              <img
                src={item.image || item.mobileImage}
                alt={i === index ? item.description || item.title || "" : ""}
                fetchPriority={i === 0 ? "high" : "low"}
              />
            </picture>
          </figure>
        ))}
      </div>
      <div className="shop-social-rail">
        {socials?.items.map(item => item.url && item.title && <a key={item.title} href={item.url} target="_blank" rel="noopener noreferrer">{item.title}</a>)}
      </div>
    </div>
  </section>
}

function SectionIntro({ section }: { section: ShopSection }) {
  return <>
    {section.title && <h2 className="shop-heading">{section.title}</h2>}
    {(section.subtitle || section.description) && <p className="shop-intro">{section.subtitle || section.description}</p>}
  </>
}

function CategoryGrid({ section, categories }: { section: ShopSection; categories: ShopCategory[] }) {
  if (!categories.length) return null
  return <section className="shop-shortcuts shop-home-block">
    <SectionIntro section={section} />
    <div>{categories.map((category, index) => {
      const cms = section.items.find(item => item.category === category.slug)
      const image = cms?.image || category.icon || category.image
      return <Link key={category.slug} href={`/shop/category/${encodeURIComponent(category.slug)}`} data-tone={cms?.tone || ["mint","lemon","lilac","peach","blush","cream"][index % 6]}>
        {cms?.label && <span className="shop-shortcut-badge" data-badge={cms.label.toLowerCase()}>{cms.label}</span>}
        {image ? <img loading="lazy" src={image} alt="" /> : <span className="shop-facet-mark">{(cms?.title || category.name).slice(0, 1)}</span>}
        <h3>{cms?.title || category.name}</h3>
      </Link>
    })}</div>
  </section>
}

function FacetGrid({ section, facets, base }: { section: ShopSection; facets: ShopFacet[]; base: string }) {
  if (!facets.length) return null
  return <section className="shop-facets shop-home-block">
    <SectionIntro section={section} />
    <div>{facets.map(facet => {
      const cms = section.items.find(item => item.slug === facet.slug || item.category === facet.slug)
      return <Link key={facet.slug} href={`${base}/${encodeURIComponent(facet.slug)}`}>
        {(cms?.image || facet.image) ? <img loading="lazy" src={cms?.image || facet.image || ""} alt="" /> : <span className="shop-facet-mark">{facet.name.slice(0, 1)}</span>}
        <h3>{cms?.title || facet.name}</h3>
        <p>{facet.count} {facet.count === 1 ? "product" : "products"}</p>
      </Link>
    })}</div>
  </section>
}

function ComboGrid({ section, combos }: { section: ShopSection; combos: ShopCombo[] }) {
  if (!combos.length) return null
  return <section className="shop-combos shop-home-block">
    <SectionIntro section={section} />
    <div>{combos.map(combo => <Link key={combo.id} href={`/combo/${combo.slug}`}>
      {combo.image && <img loading="lazy" src={combo.image} alt="" />}
      <h3>{combo.name}</h3>
      {combo.price != null && <p>{formatInr(combo.price)}</p>}
    </Link>)}</div>
  </section>
}

function Routine({ section, products }: { section: ShopSection; products: StorefrontProduct[] }) {
  return <section className="shop-routine shop-home-block">
    <SectionIntro section={section} />
    {section.items.length > 0 && <ol>
      {section.items.map((item, index) => {
        const href = item.url || (item.category ? `/shop/category/${encodeURIComponent(item.category)}` : "")
        if (!href) return null
        return <li key={`${item.title}-${index}`}>
          <Link href={href}>
            <span>{String(index + 1).padStart(2, "0")}</span>
            {item.image && <img src={item.image} alt="" loading="lazy" />}
            <h3>{item.title}</h3>
            {item.description && <p>{item.description}</p>}
          </Link>
        </li>
      })}
    </ol>}
    {products.length > 0 && <div className="shop-routine-picks"><ProductShelf section={{ ...section, title: section.label || "Routine picks", items: [] }} products={products} selected={products} compact /></div>}
  </section>
}

function Stories({ section, reviews }: { section: ShopSection; reviews: ShopItem[] }) {
  const [index, setIndex] = useState(0)
  const item = reviews[index] ?? reviews[0]
  if (!item) return null
  return <section className="shop-stories">
    <h2>{section.title}</h2>
    {section.subtitle && <p className="shop-intro">{section.subtitle}</p>}
    <div className="shop-story-list">
      <div className="shop-faces">
        {reviews.map((entry, i) => <button key={i} aria-label={`Show ${i+1}: ${entry.title || entry.author}`} aria-pressed={i === index} onClick={() => setIndex(i)}>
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
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(await withRecaptcha("NEWSLETTER", { email })),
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
    <p>{section.subtitle || section.description}</p>
    <form onSubmit={subscribe}>
      <input type="email" name="email" autoComplete="email" required maxLength={254} aria-label="Email address" placeholder={section.eyebrow || "Your email address"} />
      <button disabled={sending}>{sending ? "…" : section.label || "Submit"}<Send size={15} /></button>
    </form>
    <div role="status">{message}</div>
  </section>
}

const icons = { truck: Truck, gift: Gift, shield: ShieldCheck, support: Headphones }

function WhyKashmora({ section }: { section: ShopSection }) {
  return <section className="shop-why shop-home-block">
    <SectionIntro section={section} />
    {section.description && section.description !== section.subtitle && <p className="shop-intro">{section.description}</p>}
    {section.items.length > 0 && <div className="shop-benefits">
      {section.items.map((item, i) => {
        const Icon = icons[item.icon as keyof typeof icons]
        return <div key={i}>
          {Icon && <Icon />}
          <h3>{item.title}</h3>
          <p>{item.description}</p>
        </div>
      })}
    </div>}
  </section>
}

function Guides({ section }: { section: ShopSection }) {
  return <section className="shop-news shop-home-block" id="guides">
    <SectionIntro section={section} />
    <Rail label={section.title || "Beauty guides"} layout="two-up">
      {section.items.map(item => <article key={item.slug}>
        {item.image && <img src={item.image} alt="" loading="lazy" />}
        <div>
          <div className="shop-byline">
            {item.kind && <span>{item.kind}</span>}
            {item.author && <span><CircleUserRound />{item.author}</span>}
            {item.date && <span><CalendarDays />{item.date}</span>}
          </div>
          <h3>{item.title}</h3>
          <p>{item.description}</p>
          <Link href={`/news/${encodeURIComponent(item.slug!)}`} className="shop-cta">{section.label || "Read guide"}</Link>
        </div>
      </article>)}
    </Rail>
    <p className="shop-guide-more"><Link href="/guides">View all beauty guides</Link></p>
  </section>
}

export function ShopHome({ blocks, products, socials }: {
  blocks: ResolvedHomeSection[]
  products: StorefrontProduct[]
  socials?: ShopSection
}) {
  return <div className="shop-home">
    {blocks.map(block => {
      switch (block.type) {
        case "hero":
          return <Hero key={block.type} section={block.section} socials={socials} />
        case "categories":
          return <CategoryGrid key={block.type} section={block.section} categories={block.categories || []} />
        case "concerns":
          return <FacetGrid key={block.type} section={block.section} facets={block.facets || []} base="/shop/concern" />
        case "skin-types":
          return <FacetGrid key={block.type} section={block.section} facets={block.facets || []} base="/shop/skin-type" />
        case "ingredients":
          return <FacetGrid key={block.type} section={block.section} facets={block.facets || []} base="/shop/ingredient" />
        case "bestsellers":
        case "featured":
          return <ProductShelf key={block.type} section={block.section} products={products} selected={block.products} />
        case "combos":
          return <ComboGrid key={block.type} section={block.section} combos={block.combos || []} />
        case "routine":
          return <Routine key={block.type} section={block.section} products={block.products || []} />
        case "why":
          return <WhyKashmora key={block.type} section={block.section} />
        case "reviews":
          return <Stories key={block.type} section={block.section} reviews={block.reviews || []} />
        case "guides":
          return <Guides key={block.type} section={block.section} />
        case "newsletter":
          return <Newsletter key={block.type} section={block.section} />
        default:
          return null
      }
    })}
  </div>
}

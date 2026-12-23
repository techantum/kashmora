"use client";

import { useBrandName } from "@/components/providers/brand-provider"
import { renderBrandText } from "@/lib/brand"

import Link from "next/link"
import { ArrowUp } from "lucide-react"
import { FaFacebookF, FaInstagram, FaLinkedinIn, FaYoutube } from "react-icons/fa"
import { shopUrl } from "@/lib/shop-content"
import { BrandLogo } from "@/components/BrandLogo"
import { FormEvent, useState } from "react"
import { withRecaptcha } from "@/lib/recaptcha"

type FooterProps = {
  cmsPayload?: Record<string, unknown>;
};

const DEFAULT_COLUMNS = [
  {
    key: "shop",
    title: "Shop",
    links: [
      { label: "Shop all", href: "/products" },
      { label: "Skin Care", href: "/shop/category/skin-care" },
      { label: "Makeup", href: "/shop/category/makeup" },
      { label: "Body Care", href: "/shop/category/body-care" },
      { label: "Combos and Kits", href: "/products?combo=true" },
      { label: "Offers", href: "/products?sale=true" },
    ],
  },
  {
    key: "support",
    title: "Customer Support",
    links: [
      { label: "Contact Us", href: "/contact" },
      { label: "FAQs", href: "/faq" },
      { label: "Shipping Policy", href: "/shipping" },
      { label: "Returns and Refunds", href: "/returns" },
    ],
  },
  {
    key: "about",
    title: "About Us",
    links: [
      { label: "Our story", href: "/about" },
      { label: "Beauty Guide", href: "/guides" },
    ],
  },
  {
    key: "policies",
    title: "Policies",
    links: [
      { label: "Privacy Policy", href: "/privacy-policy" },
      { label: "Terms and Conditions", href: "/terms" },
      { label: "Shipping Policy", href: "/shipping" },
      { label: "Returns and Refunds", href: "/returns" },
    ],
  },
  {
    key: "account",
    title: "My Account",
    links: [
      { label: "Sign in", href: "/login" },
      { label: "My orders", href: "/profile?tab=orders" },
      { label: "Wishlist", href: "/favorites" },
      { label: "Shopping cart", href: "/cart" },
    ],
  },
]

export default function Footer({ cmsPayload = {} }: FooterProps) {
  const brandName = useBrandName()
  const cmsData = cmsPayload;
  const [email, setEmail] = useState("")
  const [note, setNote] = useState("")

  const mapFooterLinks = (section: unknown) => {
    const s = section as { links?: unknown } | null | undefined;
    if (!Array.isArray(s?.links)) return [];
    return s.links.map((l: { label?: unknown; url?: unknown; href?: unknown }) => {
      const hrefRaw = l.url ?? l.href ?? "";
      const href = shopUrl(hrefRaw) || "";
      return { label: String(l.label ?? "").trim(), href };
    });
  };

  const filterRenderableLinks = (links: { label: string; href: string }[]) =>
    links.filter((l) => l.label.length > 0 && !!l.href);

  const columns = DEFAULT_COLUMNS.map((fallback) => {
    const custom = cmsData[fallback.key] as { title?: unknown; links?: unknown } | undefined
    const links = filterRenderableLinks(mapFooterLinks(custom?.links ? custom : { links: fallback.links.map((link) => ({ label: link.label, url: link.href })) }))
    return {
      title: String(custom?.title || fallback.title),
      links: links.length ? links : fallback.links,
    }
  }).filter((column) => column.links.length > 0)

  const text = (key: string) => renderBrandText(String(cmsData[key] || ""), brandName)
  const footerLeft = shopUrl(cmsData.footerLeftImage) || "/beauty/footer-left.webp"
  const footerRight = shopUrl(cmsData.footerRightImage) || "/beauty/footer-right.webp"
  const networks = [
    { icon: FaLinkedinIn, label: "LinkedIn", href: shopUrl(cmsData.social1) },
    { icon: FaInstagram, label: "Instagram", href: shopUrl(cmsData.social2) },
    { icon: FaFacebookF, label: "Facebook", href: shopUrl(cmsData.social3) },
    { icon: FaYoutube, label: "YouTube", href: shopUrl(cmsData.social4) },
  ]

  async function subscribe(event: FormEvent) {
    event.preventDefault()
    setNote("")
    try {
      const res = await fetch("/api/v1/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(await withRecaptcha("NEWSLETTER", { email })),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error()
      setEmail("")
      setNote(data.message || "Subscribed.")
    } catch {
      setNote("Could not subscribe. Please try again.")
    }
  }

  return (
    <footer
      className="shop-footer"
      style={{
        backgroundImage: `url("${footerLeft.replace(/"/g, "")}"), url("${footerRight.replace(/"/g, "")}")`,
      }}
    >
      <div className="shop-footer-grid">
        <div>
          <Link href="/" className="inline-block"><BrandLogo placement="footer" fallbackImage={shopUrl(cmsData.logo)} className="shop-footer-logo" textClassName="shop-footer-logo-text" /></Link>
          {text("description") && <p>{text("description")}</p>}
          <h2>Contact Information</h2>
          {text("phone") && <a href={`tel:${text("phone")}`}>{text("phone")}</a>}
          {text("email") && <a href={`mailto:${text("email")}`}>{text("email")}</a>}
          {text("fromDay") && <p>{text("fromDay")} – {text("toDay")} {text("fromTime")} – {text("toTime")}</p>}
          {!text("phone") && !text("email") && <Link href="/contact">Send a message</Link>}
        </div>
        {columns.map(({title,links}) => <div key={title}>
          <h2>{renderBrandText(title, brandName)}</h2>
          {links.map(({label,href},j) => <Link key={j} href={href}>{renderBrandText(label, brandName)}</Link>)}
        </div>)}
        <div>
          <h2>Newsletter</h2>
          <p>Get updates on new arrivals and offers.</p>
          <form className="shop-footer-newsletter" onSubmit={subscribe}>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email address" aria-label="Newsletter email" />
            <button type="submit">Subscribe</button>
          </form>
          {note && <p role="status">{note}</p>}
        </div>
      </div>
      {networks.some(n => n.href) && <div className="shop-networks">
        {networks.map(({icon: Icon, label, href}) => href && <a href={href} key={label} target="_blank" rel="noopener noreferrer" aria-label={label}><Icon /></a>)}
      </div>}
      <div className="shop-copyright">
        © {text("copyrightMsg").replaceAll("{{year}}", String(new Date().getFullYear())) || brandName}
        <button aria-label="Back to top" onClick={() => window.scrollTo({top: 0, behavior: "smooth"})}><ArrowUp size={17} /></button>
      </div>
    </footer>
  )
}

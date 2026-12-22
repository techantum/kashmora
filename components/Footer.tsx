"use client";

import { useBrandName } from "@/components/providers/brand-provider"
import { renderBrandText } from "@/lib/brand"

import Link from "next/link"
import { ArrowUp } from "lucide-react"
import { FaFacebookF, FaInstagram, FaLinkedinIn, FaYoutube } from "react-icons/fa"
import { shopUrl } from "@/lib/shop-content"
import { BrandLogo } from "@/components/BrandLogo"

type FooterProps = {
  /** Loaded in `app/(website)/layout.tsx` via DB — avoids client fetch misses & stale caches */
  cmsPayload?: Record<string, unknown>;
};

export default function Footer({ cmsPayload = {} }: FooterProps) {
  const brandName = useBrandName()
  const cmsData = cmsPayload;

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

  const sec1 = cmsData.section1 as { title?: unknown; links?: unknown } | undefined;
  const sec2 = cmsData.section2 as { title?: unknown; links?: unknown } | undefined;
  const sec3 = cmsData.section3 as { title?: unknown; links?: unknown } | undefined;

  const col1Title = String(sec1?.title ?? "").trim();
  const col1Links = filterRenderableLinks(mapFooterLinks(sec1));
  const columns = [
    { title: col1Title, links: col1Links },
    { title: String(sec2?.title || ""), links: filterRenderableLinks(mapFooterLinks(sec2)) },
    { title: String(sec3?.title || ""), links: filterRenderableLinks(mapFooterLinks(sec3)) },
  ]
  const text = (key: string) => renderBrandText(String(cmsData[key] || ""), brandName)
  const footerLeft = shopUrl(cmsData.footerLeftImage) || "/beauty/footer-left.webp"
  const footerRight = shopUrl(cmsData.footerRightImage) || "/beauty/footer-right.webp"
  const networks = [
    { icon: FaLinkedinIn, label: "LinkedIn", href: shopUrl(cmsData.social1) },
    { icon: FaInstagram, label: "Instagram", href: shopUrl(cmsData.social2) },
    { icon: FaFacebookF, label: "Facebook", href: shopUrl(cmsData.social3) },
    { icon: FaYoutube, label: "YouTube", href: shopUrl(cmsData.social4) },
  ]
  return (
    <footer
      className="shop-footer"
      style={{
        backgroundImage: `url("${footerLeft.replace(/"/g, "")}"), url("${footerRight.replace(/"/g, "")}")`,
      }}
    >
      <div className="shop-footer-grid">
        <div>
          <Link href="/" className="inline-block"><BrandLogo placement="footer" fallbackImage={shopUrl(cmsData.logo)} className="max-h-16 max-w-[180px] object-contain" textClassName="text-3xl text-white" /></Link>
          {text("description") && <p>{text("description")}</p>}
          {text("phone") && <a href={`tel:${text("phone")}`}>{text("phone")}</a>}
          {text("email") && <a href={`mailto:${text("email")}`}>{text("email")}</a>}
          {text("fromDay") && <p>{text("fromDay")} – {text("toDay")} {text("fromTime")} – {text("toTime")}</p>}
        </div>
        {columns.map(({title,links},i) => links.length > 0 && <div key={i}>
          <h2>{renderBrandText(title, brandName)}</h2>
          {links.map(({label,href},j) => <Link key={j} href={href}>{renderBrandText(label, brandName)}</Link>)}
        </div>)}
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

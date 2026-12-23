import type React from "react"
import { unstable_noStore as noStore } from "next/cache"
import Header from "@/components/Header"
import Footer from "@/components/Footer"
import { PageTransition } from "@/components/animations/PageTransition"
import { SiteMotion } from "@/components/website/SiteMotion"
import { getCmsPageSafe } from "@/src/server/modules/cms/cms.safe"
import { extractFooterPayloadFromPage } from "@/lib/footer-cms"
import {
  getShopCategories,
  getShopCombos,
  getShopConcerns,
  getShopIngredients,
  getShopPage,
  getShopSections,
} from "@/src/server/modules/site/shop-content"
import { getBrandTheme } from "@/src/server/modules/site/site-settings"
import { SiteLoader } from "@/components/website/SiteLoader"
import { buildStorefrontNav } from "@/lib/homepage"
import { listProducts } from "@/src/server/modules/products/products.service"
import "./shop.css"

export default async function WebsiteLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  noStore()
  const [header, footerPage, theme, home, categories, concerns, ingredients, combos, catalog] = await Promise.all([
    getShopSections("header"),
    getCmsPageSafe("footer"),
    getBrandTheme(),
    getShopPage("home"),
    getShopCategories(),
    getShopConcerns(),
    getShopIngredients(),
    getShopCombos(),
    listProducts(1, 100, "public"),
  ])
  const footerPayload = extractFooterPayloadFromPage(footerPage?.status === "published" ? footerPage : null)
  const hasOffers = catalog.items.some((product: { salePrice?: number | null; price?: number; basePrice?: number | null }) => {
    const price = Number(product.salePrice ?? product.price ?? 0)
    const compare = Number(product.basePrice ?? price)
    return compare > price
  })
  const nav = buildStorefrontNav({
    items: header.header?.items,
    categories,
    concerns,
    ingredients,
    combos,
    hasOffers,
    hasGuides: Boolean(home.sections.guides?.items.length || home.sections.news?.items.length),
  })

  return (
    <>
      <SiteLoader boot imageUrl={theme.loaderImageUrl} fallbackImage={theme.logoUrl} />
      <SiteMotion />
      <Header sections={header} nav={nav} />
      <main className="site-shell flex flex-1 flex-col">
        <PageTransition>{children}</PageTransition>
      </main>
      <Footer cmsPayload={footerPayload} />
    </>
  )
}

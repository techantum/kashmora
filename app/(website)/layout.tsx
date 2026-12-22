import type React from "react"
import { unstable_noStore as noStore } from "next/cache"
import Header from "@/components/Header"
import Footer from "@/components/Footer"
import { PageTransition } from "@/components/animations/PageTransition"
import { SiteMotion } from "@/components/website/SiteMotion"
import WebsiteImageFallbackHandler from "@/components/website/WebsiteImageFallbackHandler"
import { getCmsPageSafe } from "@/src/server/modules/cms/cms.safe"
import { extractFooterPayloadFromPage } from "@/lib/footer-cms"
import { getShopCategories, getShopSections } from "@/src/server/modules/site/shop-content"
import { getBrandTheme } from "@/src/server/modules/site/site-settings"
import { SiteLoader } from "@/components/website/SiteLoader"
import "./shop.css"

export default async function WebsiteLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  noStore()
  const [header, footerPage, theme] = await Promise.all([getShopSections("header"), getCmsPageSafe("footer"), getBrandTheme()])
  const categories = header.header ? await getShopCategories() : []
  const footerPayload = extractFooterPayloadFromPage(footerPage?.status === "published" ? footerPage : null)

  return (
    <>
      <WebsiteImageFallbackHandler />
      <SiteLoader boot imageUrl={theme.loaderImageUrl} fallbackImage={theme.logoUrl} />
      <SiteMotion />
      <Header sections={header} categories={categories} />
      <main className="site-shell flex flex-1 flex-col">
        <PageTransition>{children}</PageTransition>
      </main>
      <Footer cmsPayload={footerPayload} />
    </>
  )
}

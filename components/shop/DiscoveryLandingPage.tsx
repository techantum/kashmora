import { notFound } from "next/navigation"
import { ProductListing } from "@/components/shop/ProductListing"
import { getDiscoveryLanding } from "@/src/server/modules/discovery/discovery.service"

const COLLECTION: Record<string, string | undefined> = {
  offers: "offers",
  "best-sellers": "best-sellers",
  "new-arrivals": "new-arrivals",
  combos: "combos",
}

export async function discoveryLandingMetadata(slug: string) {
  const landing = await getDiscoveryLanding(slug)
  return {
    title: landing?.seoTitle || landing?.title || "Shop",
    description: landing?.metaDescription || landing?.intro || undefined,
  }
}

export async function DiscoveryLandingPage({ slug }: { slug: string }) {
  const landing = await getDiscoveryLanding(slug)
  if (!landing) notFound()
  return (
    <ProductListing
      heading={landing.title}
      description={landing.description || landing.intro}
      banner={landing.banner}
      collection={COLLECTION[slug]}
      defaultSort={landing.defaultSort}
      breadcrumbs={[
        { href: "/", label: "Home" },
        { href: "/products", label: "Shop" },
        { href: `/shop/${slug}`, label: landing.title },
      ]}
    />
  )
}

import { notFound } from "next/navigation"
import { ShopLandingIndex } from "@/components/shop/ShopLanding"
import { listPublishedFacet, listPublishedIngredients, FACET_GROUPS } from "@/src/server/modules/catalog/catalog.service"
import { getDiscoveryLanding } from "@/src/server/modules/discovery/discovery.service"

const titles: Record<string, { title: string; intro: string }> = {
  "skin-type": { title: "Shop by Skin Type", intro: "Published skin types with matching products." },
  "hair-type": { title: "Shop by Hair Type", intro: "Published hair types with matching products." },
  concern: { title: "Shop by Concern", intro: "Published concerns with matching products." },
  ingredient: { title: "Shop by Ingredient", intro: "Published ingredients used in current products." },
  brand: { title: "Shop by Brand", intro: "Published brands with available products." },
}

export default async function ShopFacetIndexPage({ params }: { params: Promise<{ facet: string }> }) {
  const { facet } = await params
  const copy = titles[facet]
  if (!copy) notFound()
  const landing = await getDiscoveryLanding(facet).catch(() => null)
  const title = landing?.title || copy.title
  const intro = landing?.intro || copy.intro

  if (facet === "ingredient") {
    const ingredients = await listPublishedIngredients()
    return (
      <ShopLandingIndex
        title={title}
        intro={intro}
        cards={ingredients.map((item) => ({
          href: `/shop/ingredient/${item.slug}`,
          title: item.name,
          description: item.description,
          image: item.image,
          count: item.productCount,
        }))}
      />
    )
  }

  if (!(facet in FACET_GROUPS)) notFound()
  const rows = await listPublishedFacet(facet as keyof typeof FACET_GROUPS)
  return (
    <ShopLandingIndex
      title={title}
      intro={intro}
      cards={rows.map((item: any) => ({
        href: `/shop/${facet}/${item.slug || item.value}`,
        title: item.name || item.label,
        image: item.image,
        count: item.productCount,
      }))}
    />
  )
}

import { notFound } from "next/navigation"
import { ProductListing } from "@/components/shop/ProductListing"
import { getPublishedFacetValue, getPublishedIngredient, FACET_GROUPS } from "@/src/server/modules/catalog/catalog.service"
import { getDiscoveryLanding } from "@/src/server/modules/discovery/discovery.service"
import { lockedFiltersForLanding } from "@/src/server/modules/discovery/discovery.service"

export async function generateMetadata({ params }: { params: Promise<{ facet: string; slug: string }> }) {
  const { facet, slug } = await params
  const landing = await getDiscoveryLanding(facet).catch(() => null)
  if (facet === "ingredient") {
    const ingredient = await getPublishedIngredient(slug)
    return { title: ingredient?.seoTitle || ingredient?.name || landing?.seoTitle || "Ingredient", description: ingredient?.metaDescription || landing?.metaDescription || undefined }
  }
  if (facet in FACET_GROUPS) {
    const row = await getPublishedFacetValue(facet as keyof typeof FACET_GROUPS, slug)
    return { title: (row as any)?.seoTitle || (row as any)?.name || (row as any)?.label || landing?.seoTitle || "Shop", description: (row as any)?.metaDescription || landing?.metaDescription || undefined }
  }
  return { title: landing?.seoTitle || "Shop" }
}

export default async function ShopFacetDetailPage({ params }: { params: Promise<{ facet: string; slug: string }> }) {
  const { facet, slug } = await params
  const landing = await getDiscoveryLanding(facet).catch(() => null)

  if (facet === "ingredient") {
    const ingredient = await getPublishedIngredient(slug)
    if (!ingredient) notFound()
    return (
      <ProductListing
        heading={ingredient.seoTitle || ingredient.name}
        description={ingredient.metaDescription || ingredient.description || landing?.description}
        banner={ingredient.image || landing?.banner}
        locked={lockedFiltersForLanding("ingredient", ingredient.slug)}
        defaultSort={landing?.defaultSort}
        breadcrumbs={[
          { href: "/", label: "Home" },
          { href: "/products", label: "Shop" },
          { href: "/shop/ingredient", label: landing?.title || "Shop by Ingredient" },
          { href: `/shop/ingredient/${ingredient.slug}`, label: ingredient.name },
        ]}
      />
    )
  }

  if (!(facet in FACET_GROUPS)) notFound()
  const row = await getPublishedFacetValue(facet as keyof typeof FACET_GROUPS, slug)
  if (!row) notFound()
  const title = (row as any).seoTitle || (row as any).name || (row as any).label
  return (
    <ProductListing
      heading={title}
      description={(row as any).metaDescription || (row as any).description || landing?.description}
      banner={(row as any).banner || (row as any).image || landing?.banner}
      locked={lockedFiltersForLanding(facet, slug)}
      concernSlug={facet === "concern" ? slug : undefined}
      defaultSort={landing?.defaultSort}
      breadcrumbs={[
        { href: "/", label: "Home" },
        { href: "/products", label: "Shop" },
        { href: `/shop/${facet}`, label: landing?.title || facet },
        { href: `/shop/${facet}/${slug}`, label: title },
      ]}
    />
  )
}

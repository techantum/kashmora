import { notFound } from "next/navigation"
import { ProductListing } from "@/components/shop/ProductListing"
import { getPublishedCategoryBySlug } from "@/src/server/modules/catalog/catalog.service"

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const category = await getPublishedCategoryBySlug(slug)
  if (!category) return { title: "Category" }
  return {
    title: category.seoTitle || category.name,
    description: category.metaDescription || category.description || undefined,
  }
}

export default async function ShopCategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const category = await getPublishedCategoryBySlug(slug)
  if (!category) notFound()
  return (
    <ProductListing
      heading={category.seoTitle || category.name}
      description={category.description || category.metaDescription}
      banner={category.banner || category.image}
      categorySlug={category.slug}
      breadcrumbs={[
        { href: "/", label: "Home" },
        { href: "/products", label: "Shop" },
        { href: "/shop/categories", label: "Categories" },
        { href: `/shop/category/${category.slug}`, label: category.name },
      ]}
    />
  )
}

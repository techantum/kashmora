import { ShopLandingIndex } from "@/components/shop/ShopLanding"
import { listPublishedCategories } from "@/src/server/modules/catalog/catalog.service"

export default async function ShopCategoriesPage() {
  const categories = await listPublishedCategories()
  return (
    <ShopLandingIndex
      title="Shop by Category"
      intro="Only active categories with published products are shown."
      cards={categories.map((category) => ({
        href: `/shop/category/${category.slug}`,
        title: category.name,
        description: category.description,
        image: category.image || category.icon,
        count: category.productCount,
      }))}
    />
  )
}

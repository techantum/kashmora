import Link from "next/link"
import { ShopHome } from "@/components/shop/ShopHome"
import { getShopCategories, getShopReviews, getShopSections } from "@/src/server/modules/site/shop-content"
import { listProducts, applyPromotionToProduct } from "@/src/server/modules/products/products.service"
import { toStorefrontProduct } from "@/lib/storefront-products"

export default async function HomePage() {
  const sections = await getShopSections("home")
  if (!Object.keys(sections).length) {
    return <div className="py-24 text-center"><Link className="underline" href="/products">Browse the catalog</Link></div>
  }

  const [categories, reviews, catalog] = await Promise.all([
    getShopCategories(),
    sections.testimonials ? getShopReviews() : [],
    listProducts(1, 100, "public"),
  ])
  const products = catalog.items
    .filter(product => product.isActive !== false)
    .map(product => toStorefrontProduct(applyPromotionToProduct(product)))
  return <ShopHome sections={sections} categories={categories} reviews={reviews} products={products} />
}

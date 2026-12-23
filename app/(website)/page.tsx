import Link from "next/link"
import { ShopHome } from "@/components/shop/ShopHome"
import {
  getNewArrivalIds,
  getShopCategories,
  getShopCombos,
  getShopConcerns,
  getShopIngredients,
  getShopPage,
  getShopReviews,
  getShopSkinTypes,
} from "@/src/server/modules/site/shop-content"
import { listProducts, applyPromotionToProduct } from "@/src/server/modules/products/products.service"
import { toStorefrontProduct } from "@/lib/storefront-products"
import { resolveHomepage } from "@/lib/homepage"

export default async function HomePage() {
  const home = await getShopPage("home")
  if (!Object.keys(home.sections).length) {
    return <div className="ui-section text-center"><Link className="shop-cta shop-cta-now" href="/products">Shop Now</Link></div>
  }

  const [categories, reviews, catalog, concerns, skinTypes, ingredients, combos, newArrivalIds] = await Promise.all([
    getShopCategories(),
    getShopReviews(),
    listProducts(1, 100, "public"),
    getShopConcerns(),
    getShopSkinTypes(),
    getShopIngredients(),
    getShopCombos(),
    getNewArrivalIds(),
  ])
  const products = catalog.items
    .filter(product => product.isActive !== false)
    .map(product => {
      const mapped = toStorefrontProduct(applyPromotionToProduct(product))
      return { ...mapped, isNewArrival: newArrivalIds.has(mapped.id) }
    })
  const blocks = resolveHomepage(home.sections, home.order, {
    products,
    categories,
    concerns,
    skinTypes,
    ingredients,
    combos,
    reviews,
  })
  return <ShopHome blocks={blocks} products={products} socials={home.sections.socials} />
}

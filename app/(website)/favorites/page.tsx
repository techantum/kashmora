"use client"

import Link from "next/link"
import { useStorefrontProducts } from "@/hooks/useStorefrontProducts"
import { ProductGrid, useShopping } from "../products/product-shopping"

export default function FavoritesPage() {
  const { products, loading, error } = useStorefrontProducts(200)
  const shopping = useShopping()
  const favoriteProducts = products.filter(p => shopping.favorites.includes(p.slug))

  return (
    <section className="w-full py-12">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <h1 className="mb-8 text-center text-3xl uppercase">Wishlist</h1>

        {loading || error ? <p className="text-center" role="status">{error || "Loading wishlist…"}</p>
        : favoriteProducts.length === 0 ? (
          <div className="mt-8 bg-blush p-8 text-center">
            <p className="text-lg font-semibold">No favourite products added yet.</p>
            <Link href="/products" className="shop-cta mt-4">
              Browse Products
            </Link>
          </div>
        ) : (
          <ProductGrid products={favoriteProducts} shopping={shopping} />
        )}
      </div>
    </section>
  )
}

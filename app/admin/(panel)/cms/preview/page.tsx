"use client"

import { useEffect, useState } from "react"
import { ShopHome } from "@/components/shop/ShopHome"
import { authedFetch } from "@/lib/dashboard-fetch"
import { shopSectionOrder, shopSections, type ShopSections } from "@/lib/shop-content"
import { resolveHomepage, type ResolvedHomeSection } from "@/lib/homepage"
import { toStorefrontProduct } from "@/lib/storefront-products"
import "@/app/(website)/shop.css"

export default function HomepagePreviewPage() {
  const [blocks, setBlocks] = useState<ResolvedHomeSection[]>([])
  const [products, setProducts] = useState<ReturnType<typeof toStorefrontProduct>[]>([])
  const [socials, setSocials] = useState<ShopSections["socials"]>()
  const [error, setError] = useState("")

  useEffect(() => {
    Promise.all([
      authedFetch<any>("/api/v1/cms/pages?edit=1&slug=home-draft"),
      authedFetch<any>("/api/v1/cms/pages?edit=1&slug=home"),
      fetch("/api/v1/products?page=1&limit=100").then((r) => r.json()),
      fetch("/api/v1/catalog?facet=category").then((r) => r.json()),
      fetch("/api/v1/catalog?facet=concern").then((r) => r.json()).catch(() => null),
      fetch("/api/v1/catalog?facet=skin-type").then((r) => r.json()).catch(() => null),
      fetch("/api/v1/catalog?facet=ingredient").then((r) => r.json()).catch(() => null),
      fetch("/api/v1/bundles?limit=50").then((r) => r.json()).catch(() => null),
    ]).then(([draftPage, publishedPage, productPayload, categoryPayload, concernPayload, skinPayload, ingredientPayload, bundlePayload]) => {
      const page = draftPage?.sections?.length ? draftPage : publishedPage
      const sections = shopSections(page, "Kashmora", { preview: true })
      const order = shopSectionOrder(page, { preview: true })
      const items = (productPayload?.data?.items || []).map((item: any) => toStorefrontProduct(item))
      const categories = (categoryPayload?.data || []).map((item: any) => ({
        name: item.name,
        slug: item.slug,
        count: Number(item.productCount || item.count || 0),
        image: item.image,
        icon: item.icon,
        parentSlug: item.parentSlug || item.parent?.slug || null,
      })).filter((item: { count: number }) => item.count > 0)
      const concernRows = concernPayload?.data || concernPayload || []
      const skinRows = skinPayload?.data || skinPayload || []
      const ingredientRows = ingredientPayload?.data || ingredientPayload || []
      const comboRows = bundlePayload?.data?.items || bundlePayload?.data || bundlePayload?.items || []
      setProducts(items)
      setSocials(sections.socials)
      setBlocks(resolveHomepage(sections, order, {
        products: items,
        categories,
        concerns: (Array.isArray(concernRows) ? concernRows : []).map((item: any) => ({
          name: item.label || item.name,
          slug: item.value || item.slug,
          count: Number(item.productCount || item.count || 0),
        })).filter((item: { count: number }) => item.count > 0),
        skinTypes: (Array.isArray(skinRows) ? skinRows : []).map((item: any) => ({
          name: item.label || item.name,
          slug: item.value || item.slug,
          count: Number(item.productCount || item.count || 0),
        })).filter((item: { count: number }) => item.count > 0),
        ingredients: (Array.isArray(ingredientRows) ? ingredientRows : []).map((item: any) => ({
          name: item.name,
          slug: item.slug,
          count: Number(item.productCount || item.count || 0),
          image: item.image,
        })).filter((item: { count: number }) => item.count > 0),
        combos: (Array.isArray(comboRows) ? comboRows : []).map((item: any) => ({
          id: item.id,
          name: item.name,
          slug: item.slug,
          image: item.image || item.thumbnail,
          price: item.price,
        })),
        reviews: [],
      }))
    }).catch(() => setError("Could not load the draft homepage."))
  }, [])

  return (
    <div className="space-y-4">
      <div className="rounded-md border bg-blush px-4 py-3 text-sm">Draft preview. Customers still see the published homepage until you publish.</div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <ShopHome blocks={blocks} products={products} socials={socials} />
    </div>
  )
}

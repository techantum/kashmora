"use client"

import { Suspense, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { ChevronLeft, ChevronRight, X } from "lucide-react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useStorefrontProducts } from "@/hooks/useStorefrontProducts"
import { toStorefrontProduct } from "@/lib/storefront-products"
import { categoriesOf, offerFor, ProductGrid, useShopping, type CatalogProduct } from "./product-shopping"

const PAGE_SIZE = 12
const API_PAGE_SIZE = 100
type ApiProduct = Parameters<typeof toStorefrontProduct>[0]
type Option = { slug: string; name: string; isActive?: boolean; image?: string | null; icon?: string | null }
const sorts = [
  { slug: "popular", name: "Most popular" },
  { slug: "newest", name: "Newest first" },
  { slug: "price-low-high", name: "Price: Low to high" },
  { slug: "price-high-low", name: "Price: High to low" },
  { slug: "name-asc", name: "Name: A to Z" },
  { slug: "name-desc", name: "Name: Z to A" },
]

function useCatalog() {
  const { products, loading, error } = useStorefrontProducts(200)
  const [extra, setExtra] = useState<CatalogProduct[] | null>(null)
  const [warning, setWarning] = useState("")
  // The shared hook includes bundles, but the products endpoint caps each page at 100.
  const needsMore = products.filter((p: CatalogProduct) => !p.isCombo).length === API_PAGE_SIZE
  useEffect(() => {
    if (!needsMore) return
    const controller = new AbortController()
    async function loadRemaining() {
      const rows: CatalogProduct[] = []
      try {
        let pages = 2
        for (let page = 2; page <= pages; page++) {
          const response = await fetch(`/api/v1/products?page=${page}&limit=${API_PAGE_SIZE}`, { signal: controller.signal })
          const result: { data?: { items: ApiProduct[]; total: number } } = await response.json()
          if (!response.ok || !Array.isArray(result.data?.items)) throw new Error()
          const { items, total } = result.data
          rows.push(...items.filter((item) => item.status === "published").map(toStorefrontProduct))
          if (items.length < API_PAGE_SIZE) break
          pages = Math.ceil(total / API_PAGE_SIZE)
        }
      } catch {
        if (!controller.signal.aborted) setWarning("Some products could not be loaded. Refresh to try again.")
      }
      if (!controller.signal.aborted) setExtra(rows)
    }
    loadRemaining()
    return () => controller.abort()
  }, [needsMore])
  const catalog = useMemo<CatalogProduct[]>(() => needsMore && extra ? [...products, ...extra] : products, [products, needsMore, extra])
  return { catalog, loading: loading || (needsMore && !extra), error, warning }
}

function useOptions(endpoint: string) {
  const [options, setOptions] = useState<Option[]>([])
  useEffect(() => {
    const controller = new AbortController()
    fetch(endpoint, { signal: controller.signal })
      .then((response) => response.json())
      .then((result: { data?: Option[] }) => {
        if (!controller.signal.aborted && Array.isArray(result.data)) {
          setOptions(result.data.filter((option) => option.name && option.slug))
        }
      })
      .catch(() => { /* Product relations still provide filter labels. */ })
    return () => controller.abort()
  }, [endpoint])
  return options
}

function FilterSelect({ label, value, options, onChange }: {
  label: string
  value: string
  options: Option[]
  onChange: (value: string) => void
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label} className="min-w-0 flex-1 cursor-pointer rounded-none border-neutral-200 text-xs shadow-none data-[size=default]:h-11 sm:w-48 sm:flex-none">
        <SelectValue placeholder={label} />
      </SelectTrigger>
      <SelectContent className="rounded-none">
        {options.map((option) => (
          <SelectItem className="cursor-pointer rounded-none text-sm" key={option.slug} value={option.slug}>{option.name}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

const normalize = (value: string) => value.trim().toLowerCase()
const rank = (product: CatalogProduct) => Number(!!product.isBestSeller) * 2 + Number(!!product.isFeatured)
const onSale = (product: CatalogProduct) => {
  const { price, comparePrice } = offerFor(product)
  return comparePrice > price
}

function ProductsPageContent() {
  const params = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const { catalog, loading, error, warning } = useCatalog()
  const categoryOptions = useOptions("/api/v1/categories")
  const tagOptions = useOptions("/api/v1/tags")
  const shopping = useShopping()

  const search = params.get("search")?.trim() ?? ""
  const category = normalize(params.get("category") || "all")
  const sort = sorts.find(({ slug }) => slug === params.get("sort"))?.slug ?? "popular"
  const bestSeller = params.get("bestSeller") === "true"
  const featured = params.get("featured") === "true"
  const combo = params.get("pack") === "combo-pack" || params.get("type") === "combo" ||
    params.get("combo") === "true" || params.get("productType") === "combo"
  const sale = params.get("pack") === "limited-offers" || params.get("sale") === "true"
  const selectedTags = params.getAll("tag").map(normalize).filter(Boolean)
  const filtered = !!search || category !== "all" || bestSeller || featured || combo || sale || selectedTags.length > 0

  const categories = useMemo(() => {
    const slugs = new Set(catalog.flatMap(categoriesOf))
    const options = [...slugs].map((slug) => {
      const option = categoryOptions.find((item) => item.slug === slug)
      return option ?? { slug, name: slug.replace(/-/g, " "), isActive: true }
    })
    return options.filter((option) => option.isActive !== false).sort((a, b) => a.name.localeCompare(b.name))
  }, [catalog, categoryOptions])
  const tags = useMemo(() => {
    const names = new Set(catalog.flatMap((product) => product.tags?.map(({ tag }) => tag.name) ?? []))
    return [...names].filter(Boolean).map((name) => {
      const option = tagOptions.find((tag) => normalize(tag.name) === normalize(name))
      return option ?? { slug: normalize(name).replace(/\s+/g, "-"), name, isActive: true }
    }).filter((tag) => tag.isActive !== false)
  }, [catalog, tagOptions])
  const tagMatches = (tag: Option) => selectedTags.includes(normalize(tag.slug)) || selectedTags.includes(normalize(tag.name))
  const activeTags = tags.filter(tagMatches)
  function toggleTag(tag: Option) {
    const next = tagMatches(tag) ? activeTags.filter((item) => item.slug !== tag.slug) : [...activeTags, tag]
    update("tag", next.map((item) => item.slug))
  }

  const results = catalog.filter((product) => {
    if (category !== "all" && !categoriesOf(product).some((slug) => normalize(slug) === category)) return false
    if (bestSeller && !product.isBestSeller) return false
    if (featured && !product.isFeatured) return false
    if (combo && !product.isCombo) return false
    if (sale && !onSale(product)) return false
    if (selectedTags.length && !product.tags?.some(({ tag }) => activeTags.some((item) => normalize(item.name) === normalize(tag.name)))) return false
    return !search || [product.name, product.sku, product.slug].some((field) => normalize(field).includes(normalize(search)))
  })
  switch (sort) {
    case "name-asc": results.sort((a, b) => a.name.localeCompare(b.name)); break
    case "name-desc": results.sort((a, b) => b.name.localeCompare(a.name)); break
    case "price-low-high": results.sort((a, b) => offerFor(a).price - offerFor(b).price); break
    case "price-high-low": results.sort((a, b) => offerFor(b).price - offerFor(a).price); break
    // The product API is newest first; bundles lack creation dates in the hook.
    case "newest": results.sort((a, b) => Number(!!a.isCombo) - Number(!!b.isCombo)); break
    default: results.sort((a, b) => rank(b) - rank(a))
  }

  const totalPages = Math.max(1, Math.ceil(results.length / PAGE_SIZE))
  const page = Math.min(totalPages, Math.max(1, parseInt(params.get("page") ?? "", 10) || 1))
  const start = (page - 1) * PAGE_SIZE
  const currentCategory = categories.find((item) => normalize(item.slug) === category)
  const heading = search ? `Results for “${search}”` : currentCategory?.name ?? (bestSeller ? "Best sellers" : combo ? "Combos" : "Shop all")

  function update(key: string, value?: string | string[]) {
    const next = new URLSearchParams(params)
    next.delete("page")
    next.delete(key)
    if (key === "combo") {
      if (next.get("pack") === "combo-pack") next.delete("pack")
      if (next.get("type") === "combo") next.delete("type")
      if (next.get("productType") === "combo") next.delete("productType")
    }
    if (key === "sale" && next.get("pack") === "limited-offers") next.delete("pack")
    if (Array.isArray(value)) value.forEach((item) => next.append(key, item))
    else if (value) next.set(key, value)
    router.push(next.size ? `${pathname}?${next}` : pathname, { scroll: false })
    if (key === "page") window.scrollTo({ top: 0 })
  }

  const filters = [
    { key: "bestSeller", label: "Best sellers", active: bestSeller, available: catalog.some((p) => p.isBestSeller) },
    { key: "featured", label: "Featured", active: featured, available: catalog.some((p) => p.isFeatured) },
    { key: "combo", label: "Combos", active: combo, available: catalog.some((p) => p.isCombo) },
    { key: "sale", label: "Sale", active: sale, available: catalog.some(onSale) },
  ].filter((item) => item.available || item.active)
  const chip = "cursor-pointer border border-neutral-200 px-3 py-2 text-xs font-medium transition-colors hover:border-primary aria-pressed:border-secondary aria-pressed:bg-secondary aria-pressed:text-white"
  const arrow = "grid size-10 cursor-pointer place-items-center rounded-full border border-neutral-300 transition-colors hover:border-primary hover:text-primary disabled:pointer-events-none disabled:opacity-30"

  return (
    <section className="min-h-[60vh] bg-white text-foreground">
      <div className="bg-blush px-4 py-9 text-center sm:py-14">
        <nav aria-label="Breadcrumb" className="mb-3 flex justify-center gap-2 text-xs text-neutral-600">
          <Link href="/" className="hover:text-primary">Home</Link>
          <span aria-hidden>/</span>
          <Link href="/products" className="hover:text-primary">Shop</Link>
        </nav>
        {(currentCategory?.image || currentCategory?.icon) && (
          <img src={currentCategory.image || currentCategory.icon || ""} alt="" className="mx-auto mb-4 h-20 w-20 object-contain" />
        )}
        <h1 className="break-words font-heading text-2xl font-bold uppercase tracking-tight sm:text-4xl">{heading}</h1>
      </div>
      <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-10 lg:px-8">
        {error && <p role="alert" className="mb-6 text-center text-sm text-red-800">{error}</p>}
        {warning && <p role="status" className="mb-6 text-center text-sm text-red-800">{warning}</p>}
        {loading ? <CatalogLoading /> : (
          <>
            <div className="mb-7 flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-5">
              <div className="flex w-full min-w-0 gap-2 sm:order-2 sm:w-auto">
                {categories.length > 0 && (
                  <FilterSelect
                    label="Category"
                    value={currentCategory?.slug ?? "all"}
                    options={[{ slug: "all", name: "All categories" }, ...categories]}
                    onChange={(value) => update("category", value === "all" ? undefined : value)}
                  />
                )}
                {catalog.length > 1 && <FilterSelect label="Sort by" options={sorts} value={sort} onChange={(value) => update("sort", value)} />}
              </div>
              <div className="flex items-center gap-4 text-xs text-neutral-600 sm:order-1 sm:text-sm">
                <p aria-live="polite">{results.length} {results.length === 1 ? "product" : "products"}</p>
                {filtered && <Link href={pathname} className="inline-flex items-center gap-1 text-foreground underline underline-offset-4 hover:text-primary"><X size={14} /> Clear filters</Link>}
              </div>
              {(filters.length > 0 || tags.length > 0) && (
                <div className="flex w-full flex-wrap gap-2 sm:order-3">
                  {filters.map(({ key, label, active }) => (
                    <button type="button" key={key} className={chip} aria-pressed={active} onClick={() => update(key, active ? undefined : "true")}>
                      {label}
                    </button>
                  ))}
                  {tags.map((tag) => (
                    <button type="button" key={tag.slug} className={chip} aria-pressed={tagMatches(tag)} onClick={() => toggleTag(tag)}>
                      {tag.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {results.length > 0 ? (
              <ProductGrid products={results.slice(start, start + PAGE_SIZE)} shopping={shopping} />
            ) : !error && (
              <div className="py-16 text-center">
                <h2 className="font-heading text-xl font-semibold">{filtered ? "No matching products" : "No products available"}</h2>
                {filtered && <Link className="mt-6 inline-block bg-secondary px-6 py-3 text-xs font-semibold uppercase tracking-wider text-white hover:bg-primary" href={pathname}>Shop all</Link>}
              </div>
            )}
            {totalPages > 1 && (
              <nav aria-label="Product pages" className="mt-12 flex items-center justify-center gap-5 text-sm">
                <button type="button" className={arrow} aria-label="Previous page" disabled={page === 1} onClick={() => update("page", page === 2 ? undefined : String(page - 1))}><ChevronLeft size={16} /></button>
                <span>Page {page} of {totalPages}</span>
                <button type="button" className={arrow} aria-label="Next page" disabled={page === totalPages} onClick={() => update("page", String(page + 1))}><ChevronRight size={16} /></button>
              </nav>
            )}
          </>
        )}
      </div>
    </section>
  )
}

function CatalogLoading() {
  return (
    <div role="status" className="mx-auto grid max-w-7xl grid-cols-2 gap-4 py-8 sm:grid-cols-3 lg:grid-cols-4">
      <span className="sr-only">Loading products…</span>
      {Array.from({ length: 4 }, (_, index) => <div key={index} className="aspect-[6/7] animate-pulse bg-[#f7f7f7]" />)}
    </div>
  )
}

export default function ProductsPage() {
  return <Suspense fallback={<CatalogLoading />}><ProductsPageContent /></Suspense>
}

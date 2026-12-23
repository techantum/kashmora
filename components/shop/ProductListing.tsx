"use client"

import { Suspense, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { ChevronLeft, ChevronRight, SlidersHorizontal, X } from "lucide-react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ProductGrid, useShopping, type CardVisibility, type CatalogProduct } from "@/app/(website)/products/product-shopping"
import { FILTER_PARAM, listingSearchToParams, parseListingSearch, SORT_OPTIONS, type ListingSearchState } from "@/lib/discovery"
import type { DiscoveryFilter, FilterKey } from "@/src/server/modules/discovery/discovery.types"

type ListingProps = {
  heading: string
  description?: string | null
  banner?: string | null
  breadcrumbs?: Array<{ href: string; label: string }>
  locked?: Partial<Record<FilterKey, string[]>>
  categorySlug?: string
  concernSlug?: string
  collection?: string
  defaultSort?: string
  relatedProducts?: CatalogProduct[]
}

type DiscoveryResponse = {
  items: CatalogProduct[]
  total: number
  page: number
  pageSize: number
  totalPages: number
  sort: string
  filters: DiscoveryFilter[]
  settings: { card: CardVisibility }
}

function ProductListingContent(props: ListingProps) {
  const params = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const shopping = useShopping()
  const state = parseListingSearch(params, props.defaultSort || "recommended")
  const [data, setData] = useState<DiscoveryResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [drawer, setDrawer] = useState(false)
  const [draft, setDraft] = useState<ListingSearchState>(state)

  const queryString = useMemo(() => {
    const next = listingSearchToParams({ ...state, collection: props.collection || state.collection }, props.locked)
    if (props.categorySlug) next.set("categorySlug", props.categorySlug)
    if (props.concernSlug) next.set("concernSlug", props.concernSlug)
    if (props.collection) next.set("collection", props.collection)
    next.set("pageSize", "12")
    next.set("track", state.q ? "true" : "false")
    if (state.q) next.set("q", state.q)
    return next.toString()
  }, [state, props.categorySlug, props.concernSlug, props.collection, props.locked])

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    fetch(`/api/v1/discovery?${queryString}`, { signal: controller.signal })
      .then(async (response) => {
        const result = await response.json()
        if (!response.ok || !result.success) throw new Error(result.message || "Unable to load products")
        setData(result.data)
        setError("")
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Unable to load products")
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [queryString])

  useEffect(() => { setDraft(state) }, [params])

  const update = (patch: Partial<ListingSearchState>) => {
    const nextState = { ...state, ...patch, page: patch.page ?? 1 }
    const next = listingSearchToParams(nextState, props.locked)
    router.push(next.size ? `${pathname}?${next}` : pathname, { scroll: false })
  }

  const toggleFilter = (key: FilterKey, value: string) => {
    const current = state.filters[key] ?? []
    const next = current.includes(value) ? current.filter((item) => item !== value) : [...current, value]
    update({ filters: { ...state.filters, [key]: next } })
  }

  const chips = Object.entries(state.filters).flatMap(([key, values]) =>
    (values ?? [])
      .filter((value) => !(props.locked?.[key as FilterKey] ?? []).includes(value))
      .map((value) => ({ key: key as FilterKey, value })),
  )
  const appliedCount = chips.length + (state.priceMin != null || state.priceMax != null ? 1 : 0)
  const heading = state.q ? `Results for “${state.q}”` : props.heading
  const crumbs = props.breadcrumbs ?? [{ href: "/", label: "Home" }, { href: "/products", label: "Shop" }]

  return (
    <section className="min-h-[60vh] bg-white text-foreground">
      <div className="ui-page-hero bg-blush text-center">
        <nav aria-label="Breadcrumb" className="ui-crumb flex flex-wrap justify-center gap-2 text-xs text-neutral-600">
          {crumbs.map((crumb, index) => (
            <span key={crumb.href} className="inline-flex items-center gap-2">
              {index > 0 ? <span aria-hidden>/</span> : null}
              <Link href={crumb.href} className="hover:text-primary">{crumb.label}</Link>
            </span>
          ))}
        </nav>
        {props.banner ? <img src={props.banner} alt="" className="mx-auto mb-4 max-h-36 w-full max-w-3xl object-cover" /> : null}
        <h1 className="break-words font-heading text-2xl font-bold uppercase tracking-tight sm:text-4xl">{heading}</h1>
        {props.description ? <p className="mx-auto max-w-2xl text-sm text-neutral-600">{props.description}</p> : null}
      </div>

      <div className="sticky top-[92px] z-20 border-b border-neutral-200 bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-7xl items-center gap-2">
          <button type="button" className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 border border-neutral-300 px-3 text-xs font-semibold uppercase" onClick={() => { setDraft(state); setDrawer(true) }}>
            <SlidersHorizontal size={14} /> Filters{appliedCount ? ` (${appliedCount})` : ""}
          </button>
          <Select value={state.sort} onValueChange={(value) => update({ sort: value })}>
            <SelectTrigger aria-label="Sort by" className="min-h-11 flex-1 rounded-none text-xs">
              <SelectValue placeholder="Sort" />
            </SelectTrigger>
            <SelectContent>
              {SORT_OPTIONS.map((option) => <SelectItem key={option.slug} value={option.slug}>{option.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="ui-section mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-[240px_minmax(0,1fr)] lg:px-8">
        <aside className="hidden lg:block">
          <FilterPanel
            filters={data?.filters ?? []}
            state={state}
            onToggle={toggleFilter}
            onPrice={(priceMin, priceMax) => update({ priceMin, priceMax })}
            onClear={() => router.push(pathname)}
          />
        </aside>
        <div>
          {error ? <p role="alert" className="mb-6 text-center text-sm text-red-800">{error}</p> : null}
          <div className="mb-5 hidden items-center justify-between gap-4 border-b border-neutral-200 pb-4 lg:flex">
            <p aria-live="polite" className="text-sm text-neutral-600">{data ? `${data.total} ${data.total === 1 ? "product" : "products"}` : "Loading products"}</p>
            <Select value={state.sort} onValueChange={(value) => update({ sort: value })}>
              <SelectTrigger aria-label="Sort by" className="w-56 rounded-none text-xs">
                <SelectValue placeholder="Sort by" />
              </SelectTrigger>
              <SelectContent>
                {SORT_OPTIONS.map((option) => <SelectItem key={option.slug} value={option.slug}>{option.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <p className="mb-4 text-sm text-neutral-600 lg:hidden">{data ? `${data.total} ${data.total === 1 ? "product" : "products"}` : "Loading products"}</p>
          {appliedCount > 0 ? (
            <div className="mb-5 flex flex-wrap items-center gap-2">
              {chips.map((chip) => (
                <button key={`${chip.key}-${chip.value}`} type="button" className="inline-flex min-h-9 items-center gap-1 border border-neutral-300 px-3 text-xs" onClick={() => toggleFilter(chip.key, chip.value)}>
                  {chip.value.replace(/-/g, " ")} <X size={12} />
                </button>
              ))}
              {state.priceMin != null || state.priceMax != null ? (
                <button type="button" className="inline-flex min-h-9 items-center gap-1 border border-neutral-300 px-3 text-xs" onClick={() => update({ priceMin: undefined, priceMax: undefined })}>
                  Price {state.priceMin ?? 0}–{state.priceMax ?? "max"} <X size={12} />
                </button>
              ) : null}
              <button type="button" className="text-xs underline underline-offset-4" onClick={() => router.push(pathname)}>Clear all filters</button>
            </div>
          ) : null}

          {loading && !data ? <CatalogLoading /> : data && data.items.length > 0 ? (
            <ProductGrid products={data.items} shopping={shopping} card={data.settings.card} />
          ) : !error ? (
            <div className="py-16 text-center">
              <h2 className="font-heading text-xl font-semibold">{state.q || appliedCount ? "No matching products" : "No products available"}</h2>
              <p className="mt-2 text-sm text-neutral-600">Try clearing filters or browsing another category.</p>
              <Link className="mt-6 inline-block bg-secondary px-6 py-3 text-xs font-semibold uppercase tracking-wider text-white hover:bg-primary" href="/products">Shop all</Link>
            </div>
          ) : null}

          {data && data.totalPages > 1 ? (
            <nav aria-label="Product pages" className="mt-12 flex items-center justify-center gap-5 text-sm">
              <button type="button" className="grid size-11 place-items-center rounded-full border border-neutral-300 disabled:opacity-30" aria-label="Previous page" disabled={data.page === 1} onClick={() => update({ page: data.page - 1 })}><ChevronLeft size={16} /></button>
              <span>Page {data.page} of {data.totalPages}</span>
              <button type="button" className="grid size-11 place-items-center rounded-full border border-neutral-300 disabled:opacity-30" aria-label="Next page" disabled={data.page === data.totalPages} onClick={() => update({ page: data.page + 1 })}><ChevronRight size={16} /></button>
            </nav>
          ) : null}

          {props.relatedProducts?.length ? (
            <div className="mt-14">
              <h2 className="mb-6 font-heading text-xl font-semibold">Related products</h2>
              <ProductGrid products={props.relatedProducts} shopping={shopping} card={data?.settings.card} />
            </div>
          ) : null}
        </div>
      </div>

      {drawer ? (
        <div className="fixed inset-0 z-[160] bg-black/40 lg:hidden" onClick={() => setDrawer(false)}>
          <div className="absolute inset-y-0 right-0 flex w-[min(100%,360px)] flex-col bg-white p-4" onClick={(event) => event.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-heading text-lg font-semibold">Filters</h2>
              <button type="button" aria-label="Close filters" onClick={() => setDrawer(false)}><X /></button>
            </div>
            <div className="flex-1 overflow-y-auto">
              <FilterPanel
                filters={data?.filters ?? []}
                state={draft}
                onToggle={(key, value) => {
                  const current = draft.filters[key] ?? []
                  const next = current.includes(value) ? current.filter((item) => item !== value) : [...current, value]
                  setDraft({ ...draft, filters: { ...draft.filters, [key]: next } })
                }}
                onPrice={(priceMin, priceMax) => setDraft({ ...draft, priceMin, priceMax })}
                onClear={() => setDraft({ ...draft, filters: {}, priceMin: undefined, priceMax: undefined })}
              />
            </div>
            <button type="button" className="mt-4 min-h-12 bg-secondary text-xs font-semibold uppercase tracking-wider text-white" onClick={() => { update(draft); setDrawer(false) }}>
              Show results
            </button>
          </div>
        </div>
      ) : null}
    </section>
  )
}

function FilterPanel({
  filters,
  state,
  onToggle,
  onPrice,
  onClear,
}: {
  filters: DiscoveryFilter[]
  state: ListingSearchState
  onToggle: (key: FilterKey, value: string) => void
  onPrice: (min?: number, max?: number) => void
  onClear: () => void
}) {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="font-heading text-sm font-semibold uppercase tracking-wide">Filters</h2>
        <button type="button" className="text-xs underline" onClick={onClear}>Clear all</button>
      </div>
      {filters.map((filter) => (
        <fieldset key={filter.key} className="border-t border-neutral-200 pt-4">
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wide">{filter.label}</legend>
          {filter.type === "range" ? (
            <div className="flex items-center gap-2">
              <input aria-label="Minimum price" type="number" className="min-h-10 w-full border border-neutral-300 px-2 text-sm" placeholder={String(filter.min ?? 0)} defaultValue={state.priceMin ?? ""} onBlur={(event) => onPrice(event.target.value ? Number(event.target.value) : undefined, state.priceMax)} />
              <span>-</span>
              <input aria-label="Maximum price" type="number" className="min-h-10 w-full border border-neutral-300 px-2 text-sm" placeholder={String(filter.max ?? 0)} defaultValue={state.priceMax ?? ""} onBlur={(event) => onPrice(state.priceMin, event.target.value ? Number(event.target.value) : undefined)} />
            </div>
          ) : (
            <div className="max-h-48 space-y-2 overflow-y-auto">
              {filter.options.map((option) => {
                const checked = (state.filters[filter.key] ?? []).includes(option.value)
                return (
                  <label key={option.value} className="flex min-h-9 cursor-pointer items-center justify-between gap-2 text-sm">
                    <span className="inline-flex items-center gap-2">
                      <input type={filter.type === "single" ? "radio" : "checkbox"} name={filter.key} checked={checked} onChange={() => onToggle(filter.key, option.value)} />
                      {option.label}
                    </span>
                    <span className="text-xs text-neutral-500">{option.count}</span>
                  </label>
                )
              })}
            </div>
          )}
        </fieldset>
      ))}
    </div>
  )
}

function CatalogLoading() {
  return (
    <div role="status" className="grid grid-cols-2 gap-4 py-8 sm:grid-cols-3 lg:grid-cols-4">
      <span className="sr-only">Loading products…</span>
      {Array.from({ length: 4 }, (_, index) => <div key={index} className="aspect-[6/7] animate-pulse bg-[#f7f7f7]" />)}
    </div>
  )
}

export function ProductListing(props: ListingProps) {
  return <Suspense fallback={<CatalogLoading />}><ProductListingContent {...props} /></Suspense>
}

export { FILTER_PARAM }

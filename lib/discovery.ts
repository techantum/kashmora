import {
  DISCOVERY_SORTS,
  FILTER_KEYS,
  type DiscoverySort,
  type FilterKey,
} from "@/src/server/modules/discovery/discovery.types"

export const SORT_OPTIONS: Array<{ slug: DiscoverySort; name: string }> = [
  { slug: "recommended", name: "Recommended" },
  { slug: "popular", name: "Most Popular" },
  { slug: "best-sellers", name: "Best Sellers" },
  { slug: "new-arrivals", name: "New Arrivals" },
  { slug: "price-low-high", name: "Price Low to High" },
  { slug: "price-high-low", name: "Price High to Low" },
  { slug: "highest-rated", name: "Highest Rated" },
  { slug: "highest-discount", name: "Highest Discount" },
]

export const FILTER_PARAM: Record<FilterKey, string> = {
  category: "category",
  subcategory: "subcategory",
  brand: "brand",
  price: "price",
  discount: "discount",
  skinType: "skinType",
  hairType: "hairType",
  skinConcern: "skinConcern",
  hairConcern: "hairConcern",
  bodyConcern: "bodyConcern",
  ingredient: "ingredient",
  benefit: "benefit",
  formulation: "formulation",
  texture: "texture",
  finish: "finish",
  shade: "shade",
  colour: "colour",
  undertone: "undertone",
  spf: "spf",
  fragrance: "fragrance",
  gender: "gender",
  certification: "certification",
  size: "size",
  volume: "volume",
  weight: "weight",
  packSize: "packSize",
  rating: "rating",
  availability: "availability",
}

const PARAM_TO_FILTER = Object.fromEntries(
  Object.entries(FILTER_PARAM).map(([key, param]) => [param, key]),
) as Record<string, FilterKey>

export type ListingSearchState = {
  q: string
  sort: string
  page: number
  priceMin?: number
  priceMax?: number
  collection?: string
  filters: Partial<Record<FilterKey, string[]>>
}

const splitParam = (value: string | null) =>
  (value ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)

export const parseListingSearch = (params: URLSearchParams, fallbackSort = "recommended"): ListingSearchState => {
  const filters: Partial<Record<FilterKey, string[]>> = {}
  for (const key of FILTER_KEYS) {
    if (key === "price") continue
    const values = [
      ...params.getAll(FILTER_PARAM[key]),
      ...splitParam(params.get(FILTER_PARAM[key])),
    ].flatMap((item) => item.split(",")).map((item) => item.trim()).filter(Boolean)
    if (values.length) filters[key] = [...new Set(values)]
  }

  if (params.get("sale") === "true" || params.get("pack") === "limited-offers") {
    filters.discount = [...new Set([...(filters.discount ?? []), "10"])]
  }
  if (params.get("bestSeller") === "true") {
    /* collection handled separately */
  }

  const priceMin = Number(params.get("priceMin") ?? "")
  const priceMax = Number(params.get("priceMax") ?? "")
  const sort = params.get("sort") || fallbackSort
  return {
    q: (params.get("search") || params.get("q") || "").trim(),
    sort: DISCOVERY_SORTS.includes(sort as DiscoverySort) ? sort : fallbackSort,
    page: Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1),
    priceMin: Number.isFinite(priceMin) && params.get("priceMin") ? priceMin : undefined,
    priceMax: Number.isFinite(priceMax) && params.get("priceMax") ? priceMax : undefined,
    collection: params.get("combo") === "true" || params.get("type") === "combo" || params.get("pack") === "combo-pack"
      ? "combos"
      : params.get("bestSeller") === "true"
        ? "best-sellers"
        : params.get("sale") === "true" || params.get("pack") === "limited-offers"
          ? "offers"
          : params.get("featured") === "true"
            ? "featured"
            : params.get("collection") || undefined,
    filters,
  }
}

export const listingSearchToParams = (state: ListingSearchState, locked: Partial<Record<FilterKey, string[]>> = {}) => {
  const params = new URLSearchParams()
  if (state.q) params.set("search", state.q)
  if (state.sort && state.sort !== "recommended") params.set("sort", state.sort)
  if (state.page > 1) params.set("page", String(state.page))
  if (state.priceMin != null) params.set("priceMin", String(state.priceMin))
  if (state.priceMax != null) params.set("priceMax", String(state.priceMax))
  if (state.collection) params.set("collection", state.collection)
  for (const key of FILTER_KEYS) {
    if (key === "price") continue
    const values = (state.filters[key] ?? []).filter((value) => !(locked[key] ?? []).includes(value))
    if (values.length) params.set(FILTER_PARAM[key], values.join(","))
  }
  return params
}

export const filterKeyFromParam = (param: string) => PARAM_TO_FILTER[param]

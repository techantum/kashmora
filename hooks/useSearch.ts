import { useRouter } from "next/navigation"
import { FormEvent, useEffect, useMemo, useState } from "react"

export type SearchSuggestion = {
  type: string
  label: string
  href: string
  image?: string | null
  meta?: string | null
}

const RECENT_KEY = "storefront_recent_searches"

export const readRecentSearches = () => {
  if (typeof window === "undefined") return [] as string[]
  try {
    const parsed = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]")
    return Array.isArray(parsed) ? parsed.map(String).filter(Boolean).slice(0, 6) : []
  } catch {
    return []
  }
}

export const rememberSearch = (query: string) => {
  const value = query.trim()
  if (!value) return
  const next = [value, ...readRecentSearches().filter((item) => item.toLowerCase() !== value.toLowerCase())].slice(0, 6)
  localStorage.setItem(RECENT_KEY, JSON.stringify(next))
}

export function useSearch() {
  const router = useRouter()
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([])
  const [products, setProducts] = useState<Array<{ id: string; name: string; slug: string; image: string; price: number; finalPrice?: number; brand?: string | null }>>([])
  const [popular, setPopular] = useState<string[]>([])
  const [recent, setRecent] = useState<string[]>([])
  const [recommendations, setRecommendations] = useState<SearchSuggestion[]>([])
  const [resultCount, setResultCount] = useState(0)

  useEffect(() => {
    if (!searchOpen) return
    setRecent(readRecentSearches())
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      fetch(`/api/v1/discovery/search?q=${encodeURIComponent(searchQuery.trim())}`, { signal: controller.signal })
        .then((response) => response.json())
        .then((result) => {
          if (!result?.success) return
          setSuggestions(result.data.suggestions ?? [])
          setProducts(result.data.products ?? [])
          setPopular(result.data.popular ?? [])
          setRecommendations(result.data.recommendations ?? [])
          setResultCount(Number(result.data.resultCount ?? 0))
        })
        .catch(() => { /* Keep the last suggestions if the request fails. */ })
    }, 180)
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [searchOpen, searchQuery])

  const handleSearch = (e: FormEvent) => {
    e.preventDefault()
    const query = searchQuery.trim()
    if (query) rememberSearch(query)
    const params = new URLSearchParams()
    if (query) params.set("search", query)
    router.push(params.size ? `/products?${params}` : "/products")
    setSearchOpen(false)
    if (query) {
      fetch("/api/v1/discovery/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, resultCount, source: "search" }),
      }).catch(() => { /* Tracking is optional. */ })
    }
  }

  const grouped = useMemo(() => ({
    categories: suggestions.filter((item) => item.type === "category"),
    ingredients: suggestions.filter((item) => item.type === "ingredient"),
    concerns: suggestions.filter((item) => item.type === "concern"),
  }), [suggestions])

  return {
    searchOpen,
    setSearchOpen,
    searchQuery,
    setSearchQuery,
    searchResults: products,
    suggestions,
    grouped,
    popular,
    recent,
    recommendations,
    resultCount,
    handleSearch,
    rememberSearch,
  }
}

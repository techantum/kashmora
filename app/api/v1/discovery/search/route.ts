import { NextRequest } from "next/server"
import { fail, ok } from "@/src/server/core/http/response"
import { logSearch, listPopularSearches } from "@/src/server/modules/discovery/discovery.config"
import { suggestSearch } from "@/src/server/modules/discovery/discovery.service"

export async function GET(request: NextRequest) {
  try {
    const q = request.nextUrl.searchParams.get("q") ?? ""
    if (!q.trim()) {
      return ok({ query: "", products: [], suggestions: [], popular: await listPopularSearches(), recommendations: [], resultCount: 0 }, "Search suggestions")
    }
    return ok(await suggestSearch(q), "Search suggestions")
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Search failed", 500)
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}))
    const query = String(body.query ?? "").trim()
    const resultCount = Number(body.resultCount ?? 0)
    if (query) await logSearch(query, resultCount, String(body.source ?? "search"))
    return ok({ tracked: Boolean(query) }, "Search tracked")
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not track search", 400)
  }
}

import { NextRequest } from "next/server"
import { fail, ok } from "@/src/server/core/http/response"
import { discoverProducts, parseDiscoveryQuery } from "@/src/server/modules/discovery/discovery.service"

export async function GET(request: NextRequest) {
  try {
    const query = parseDiscoveryQuery(request.nextUrl.searchParams)
    const data = await discoverProducts(query)
    return ok(data, "Discovery results")
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Discovery lookup failed", 500)
  }
}

import { NextRequest } from "next/server"
import { fail, ok } from "@/src/server/core/http/response"
import { getAvailabilitySnapshot } from "@/src/server/modules/inventory/inventory.service"

export async function GET(request: NextRequest) {
  const productId = request.nextUrl.searchParams.get("productId")
  const variantId = request.nextUrl.searchParams.get("variantId")
  if (!productId) return fail("productId is required", 422)
  try {
    return ok(await getAvailabilitySnapshot(productId, variantId), "Availability")
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not load availability", 400)
  }
}

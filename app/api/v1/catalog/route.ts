import { NextRequest } from "next/server"
import { fail, ok } from "@/src/server/core/http/response"
import {
  getPublishedCategoryBySlug,
  getPublishedFacetValue,
  getPublishedIngredient,
  listPublishedCategories,
  listPublishedFacet,
  listPublishedIngredients,
  FACET_GROUPS,
} from "@/src/server/modules/catalog/catalog.service"

export async function GET(request: NextRequest) {
  const facet = request.nextUrl.searchParams.get("facet") || "category"
  const slug = request.nextUrl.searchParams.get("slug")

  try {
    if (facet === "category") {
      if (slug) {
        const row = await getPublishedCategoryBySlug(slug)
        if (!row) return fail("Category not found", 404)
        return ok(row, "Category")
      }
      return ok(await listPublishedCategories(), "Categories")
    }

    if (facet === "ingredient") {
      if (slug) {
        const row = await getPublishedIngredient(slug)
        if (!row) return fail("Ingredient not found", 404)
        return ok(row, "Ingredient")
      }
      return ok(await listPublishedIngredients(), "Ingredients")
    }

    if (facet in FACET_GROUPS) {
      const key = facet as keyof typeof FACET_GROUPS
      if (slug) {
        const row = await getPublishedFacetValue(key, slug)
        if (!row) return fail("Landing page not found", 404)
        return ok(row, "Facet")
      }
      return ok(await listPublishedFacet(key), "Facet values")
    }

    return fail("Unknown catalog facet", 400)
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Catalog lookup failed", 400)
  }
}

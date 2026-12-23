import { NextRequest } from "next/server"
import { fail, ok } from "@/src/server/core/http/response"
import { requireAuth } from "@/src/server/middleware/auth"
import { requirePermission } from "@/src/server/middleware/rbac"
import { ingredientSchema } from "@/src/server/modules/ingredients/ingredients.validator"
import { createIngredient, listIngredients } from "@/src/server/modules/ingredients/ingredients.service"

export async function GET(request: NextRequest) {
  const publishedOnly = request.nextUrl.searchParams.get("publishedOnly") === "true"
  const rows = await listIngredients({ publishedOnly })
  return ok(rows, "Ingredients")
}

export async function POST(request: NextRequest) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const denied = requirePermission(auth.user.role, "categories.create")
  if (denied) return denied
  const body = await request.json()
  const parsed = ingredientSchema.safeParse(body)
  if (!parsed.success) return fail("Validation failed", 422, parsed.error.flatten())
  try {
    const row = await createIngredient(parsed.data)
    return ok(row, "Ingredient created", 201)
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Error", 400)
  }
}

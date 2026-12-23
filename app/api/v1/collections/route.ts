import { NextRequest } from "next/server"
import { fail, ok } from "@/src/server/core/http/response"
import { requireAuth } from "@/src/server/middleware/auth"
import { requirePermission } from "@/src/server/middleware/rbac"
import { pgQuery } from "@/src/server/db/pg"
import { randomUUID } from "crypto"

export async function GET() {
  try {
    const rows = await pgQuery(`SELECT id, name, slug, "isActive" FROM product_collection WHERE "isActive" = true ORDER BY name ASC`)
    return ok(rows, "Collections")
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not load collections", 400)
  }
}

export async function POST(request: NextRequest) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const denied = requirePermission(auth.user.role, "products.update")
  if (denied) return denied
  const body = await request.json()
  const name = String(body.name ?? "").trim()
  if (!name) return fail("Collection name is required", 422)
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")
  try {
    const existing = await pgQuery<Array<{ id: string; name: string; slug: string }>>(
      `SELECT id, name, slug FROM product_collection WHERE slug = $1`,
      [slug],
    )
    if (existing[0]) return ok(existing[0], "Collection")
    const id = randomUUID()
    await pgQuery(
      `INSERT INTO product_collection (id, name, slug, "isActive", "createdAt", "updatedAt") VALUES ($1,$2,$3,true,now(),now())`,
      [id, name, slug],
    )
    return ok({ id, name, slug }, "Collection created", 201)
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not create collection", 400)
  }
}

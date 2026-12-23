import { randomUUID } from "crypto"
import { pgQuery } from "@/src/server/db/pg"

export type IngredientRecord = {
  id: string
  name: string
  alternativeNames: string[]
  image: string | null
  description: string | null
  benefits: string | null
  precautions: string | null
  slug: string
  seoTitle: string | null
  metaDescription: string | null
  displayOrder: number
  isPublished: boolean
  masterValueIds: string[]
  productIds: string[]
}

type IngredientInput = Partial<Omit<IngredientRecord, "id" | "masterValueIds" | "productIds">> & {
  name?: string
  slug?: string
  masterValueIds?: string[]
  productIds?: string[]
}

const slugify = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")

const mapIngredient = (row: any, masterValueIds: string[] = [], productIds: string[] = []): IngredientRecord => ({
  id: row.id,
  name: row.name,
  alternativeNames: Array.isArray(row.alternativeNames) ? row.alternativeNames : [],
  image: row.image ?? null,
  description: row.description ?? null,
  benefits: row.benefits ?? null,
  precautions: row.precautions ?? null,
  slug: row.slug,
  seoTitle: row.seoTitle ?? null,
  metaDescription: row.metaDescription ?? null,
  displayOrder: Number(row.displayOrder ?? 0),
  isPublished: Boolean(row.isPublished),
  masterValueIds,
  productIds,
})

const loadLinks = async (ingredientId: string) => {
  const [masters, products] = await Promise.all([
    pgQuery<Array<{ masterValueId: string }>>(
      `SELECT "masterValueId" FROM ingredient_master_link WHERE "ingredientId" = $1`,
      [ingredientId],
    ),
    pgQuery<Array<{ productId: string }>>(`SELECT "productId" FROM product_ingredient WHERE "ingredientId" = $1`, [
      ingredientId,
    ]),
  ])
  return {
    masterValueIds: masters.map((row) => row.masterValueId),
    productIds: products.map((row) => row.productId),
  }
}

const assertUnique = async (name: string, slug: string, excludeId?: string) => {
  const rows = await pgQuery<Array<{ id: string }>>(
    `
      SELECT id FROM ingredient
      WHERE (lower(name) = lower($1) OR slug = $2)
        AND ($3::text IS NULL OR id <> $3)
      LIMIT 1
    `,
    [name, slug, excludeId ?? null],
  )
  if (rows[0]) throw new Error("An ingredient with this name or slug already exists")
}

const replaceLinks = async (ingredientId: string, masterValueIds?: string[], productIds?: string[]) => {
  if (masterValueIds) {
    await pgQuery(`DELETE FROM ingredient_master_link WHERE "ingredientId" = $1`, [ingredientId])
    for (const masterValueId of masterValueIds) {
      const exists = await pgQuery<Array<{ id: string }>>(`SELECT id FROM master_values WHERE id = $1`, [masterValueId])
      if (!exists[0]) throw new Error("One or more selected concerns or types are invalid")
      await pgQuery(
        `INSERT INTO ingredient_master_link ("ingredientId", "masterValueId") VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [ingredientId, masterValueId],
      )
    }
  }
  if (productIds) {
    await pgQuery(`DELETE FROM product_ingredient WHERE "ingredientId" = $1`, [ingredientId])
    for (const productId of productIds) {
      const exists = await pgQuery<Array<{ id: string }>>(`SELECT id FROM "Product" WHERE id = $1`, [productId])
      if (!exists[0]) throw new Error("One or more selected products are invalid")
      await pgQuery(
        `INSERT INTO product_ingredient ("productId", "ingredientId") VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [productId, ingredientId],
      )
    }
  }
}

export const listIngredients = async (opts?: { publishedOnly?: boolean }) => {
  const rows = await pgQuery<any[]>(
    `
      SELECT * FROM ingredient
      ${opts?.publishedOnly ? `WHERE "isPublished" = true` : ""}
      ORDER BY "displayOrder" ASC, name ASC
    `,
  )
  const result: IngredientRecord[] = []
  for (const row of rows) {
    const links = await loadLinks(row.id)
    result.push(mapIngredient(row, links.masterValueIds, links.productIds))
  }
  return result
}

export const getIngredientBySlug = async (slug: string, publishedOnly = false) => {
  const rows = await pgQuery<any[]>(
    `SELECT * FROM ingredient WHERE slug = $1 ${publishedOnly ? `AND "isPublished" = true` : ""} LIMIT 1`,
    [slug],
  )
  if (!rows[0]) return null
  const links = await loadLinks(rows[0].id)
  return mapIngredient(rows[0], links.masterValueIds, links.productIds)
}

export const createIngredient = async (input: IngredientInput & { name: string }) => {
  const slug = slugify(input.slug || input.name)
  await assertUnique(input.name.trim(), slug)
  const id = randomUUID()
  await pgQuery(
    `
      INSERT INTO ingredient (
        id, name, "alternativeNames", image, description, benefits, precautions, slug,
        "seoTitle", "metaDescription", "displayOrder", "isPublished", "createdAt", "updatedAt"
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12, now(), now())
    `,
    [
      id,
      input.name.trim(),
      input.alternativeNames ?? [],
      input.image ?? null,
      input.description ?? null,
      input.benefits ?? null,
      input.precautions ?? null,
      slug,
      input.seoTitle ?? null,
      input.metaDescription ?? null,
      input.displayOrder ?? 0,
      input.isPublished ?? false,
    ],
  )
  await replaceLinks(id, input.masterValueIds, input.productIds)
  const created = await getIngredientBySlug(slug)
  if (!created) throw new Error("Failed to create ingredient")
  return created
}

export const updateIngredient = async (id: string, input: IngredientInput) => {
  const rows = await pgQuery<any[]>(`SELECT * FROM ingredient WHERE id = $1`, [id])
  if (!rows[0]) throw new Error("Ingredient not found")
  const current = mapIngredient(rows[0])
  const name = input.name?.trim() || current.name
  const slug = input.slug !== undefined ? slugify(input.slug) : current.slug
  await assertUnique(name, slug, id)
  await pgQuery(
    `
      UPDATE ingredient SET
        name = $2, "alternativeNames" = $3, image = $4, description = $5, benefits = $6, precautions = $7,
        slug = $8, "seoTitle" = $9, "metaDescription" = $10, "displayOrder" = $11, "isPublished" = $12,
        "updatedAt" = now()
      WHERE id = $1
    `,
    [
      id,
      name,
      input.alternativeNames ?? current.alternativeNames,
      input.image !== undefined ? input.image : current.image,
      input.description !== undefined ? input.description : current.description,
      input.benefits !== undefined ? input.benefits : current.benefits,
      input.precautions !== undefined ? input.precautions : current.precautions,
      slug,
      input.seoTitle !== undefined ? input.seoTitle : current.seoTitle,
      input.metaDescription !== undefined ? input.metaDescription : current.metaDescription,
      input.displayOrder ?? current.displayOrder,
      input.isPublished ?? current.isPublished,
    ],
  )
  await replaceLinks(id, input.masterValueIds, input.productIds)
  const updated = await getIngredientBySlug(slug)
  if (!updated) throw new Error("Ingredient not found")
  return updated
}

export const deleteIngredient = async (id: string) => {
  const usage = await pgQuery<Array<{ n: string }>>(
    `SELECT count(*) AS n FROM product_ingredient WHERE "ingredientId" = $1`,
    [id],
  )
  if (Number(usage[0]?.n ?? 0) > 0) {
    throw new Error("This ingredient is associated with products. Unpublish it or remove those associations first.")
  }
  await pgQuery(`DELETE FROM ingredient WHERE id = $1`, [id])
  return { id }
}

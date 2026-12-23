import { pgQuery } from "@/src/server/db/pg"
import { listApplicableAttributes } from "@/src/server/modules/attributes/attributes.service"
import { getIngredientBySlug, listIngredients } from "@/src/server/modules/ingredients/ingredients.service"

export const FACET_GROUPS = {
  "skin-type": "SKIN_TYPE",
  "hair-type": "HAIR_TYPE",
  concern: ["SKIN_CONCERN", "HAIR_CONCERN", "BODY_CONCERN"],
  brand: "BRAND",
} as const

type ProductCard = {
  id: string
  name: string
  slug: string
  thumbnail: string | null
  price: number
}

const publishedProductFilter = `p.status = 'published' AND p."isActive" = true`

export const listPublishedCategories = async () => {
  return pgQuery<
    Array<{
      id: string
      name: string
      slug: string
      parentId: string | null
      description: string | null
      image: string | null
      banner: string | null
      icon: string | null
      displayOrder: number
      seoTitle: string | null
      metaDescription: string | null
      productCount: number
    }>
  >(
    `
      SELECT c.id, c.name, c.slug, c."parentId", c.description, c.image, c.banner, c.icon,
             c."displayOrder", c."seoTitle", c."metaDescription",
             count(p.id)::int AS "productCount"
      FROM "Category" c
      LEFT JOIN "ProductCategory" pc ON pc."categoryId" = c.id
      LEFT JOIN "Product" p ON p.id = pc."productId" AND ${publishedProductFilter}
      WHERE c."isActive" = true
      GROUP BY c.id
      HAVING count(p.id) > 0
         OR EXISTS (
           SELECT 1
           FROM "Category" child
           JOIN "ProductCategory" cpc ON cpc."categoryId" = child.id
           JOIN "Product" cp ON cp.id = cpc."productId" AND cp.status = 'published' AND cp."isActive" = true
           WHERE child."parentId" = c.id AND child."isActive" = true
         )
      ORDER BY c."displayOrder" ASC, c.name ASC
    `,
  )
}

export const getPublishedCategoryBySlug = async (slug: string) => {
  const categories = await listPublishedCategories()
  const category = categories.find((item) => item.slug === slug)
  if (!category) return null
  const children = categories.filter((item) => item.parentId === category.id)
  const products = await pgQuery<ProductCard[]>(
    `
      SELECT DISTINCT p.id, p.name, p.slug, p.thumbnail, p.price
      FROM "Product" p
      JOIN "ProductCategory" pc ON pc."productId" = p.id
      JOIN "Category" c ON c.id = pc."categoryId"
      WHERE ${publishedProductFilter}
        AND (c.slug = $1 OR c."parentId" = $2)
      ORDER BY p.name ASC
    `,
    [slug, category.id],
  )
  const attributes = await listApplicableAttributes([category.id])
  return { ...category, children, products, attributes }
}

const listMasterFacetValues = async (groupKeys: string[]) => {
  return pgQuery<
    Array<{
      id: string
      label: string
      value: string
      groupKey: string
      productCount: number
    }>
  >(
    `
      SELECT mv.id, mv.label, mv.value, mg.key AS "groupKey", count(p.id)::int AS "productCount"
      FROM master_values mv
      INNER JOIN master_groups mg ON mg.id = mv.group_id
      LEFT JOIN product_master_assignment pma ON pma."masterValueId" = mv.id
      LEFT JOIN "Product" p ON p.id = pma."productId" AND ${publishedProductFilter}
      WHERE mg.key = ANY($1::text[])
        AND mg.is_active = true
        AND mv.is_active = true
      GROUP BY mv.id, mv.label, mv.value, mg.key, mv.sort_order
      ORDER BY mv.sort_order ASC, mv.label ASC
    `,
    [groupKeys],
  )
}

export const listPublishedFacet = async (facet: keyof typeof FACET_GROUPS) => {
  if (facet === "brand") {
    return pgQuery<Array<{ id: string; name: string; slug: string; image: string | null; productCount: number }>>(
      `
        SELECT b.id, b.name, b.slug, b.image, count(p.id)::int AS "productCount"
        FROM "Brand" b
        LEFT JOIN "Product" p ON p."brandId" = b.id AND ${publishedProductFilter}
        WHERE COALESCE(b."isActive", true) = true
        GROUP BY b.id
        HAVING count(p.id) > 0
        ORDER BY b."displayOrder" ASC, b.name ASC
      `,
    )
  }
  const group = FACET_GROUPS[facet]
  const keys = Array.isArray(group) ? [...group] : [group]
  const values = await listMasterFacetValues(keys)
  return values.filter((item) => item.productCount > 0)
}

export const getPublishedFacetValue = async (facet: keyof typeof FACET_GROUPS, slug: string) => {
  if (facet === "brand") {
    const brands = await pgQuery<Array<{ id: string; name: string; slug: string; description: string | null; image: string | null; banner: string | null; seoTitle: string | null; metaDescription: string | null }>>(
      `SELECT id, name, slug, description, image, banner, "seoTitle", "metaDescription" FROM "Brand" WHERE slug = $1 AND COALESCE("isActive", true) = true`,
      [slug],
    )
    const brand = brands[0]
    if (!brand) return null
    const products = await pgQuery<ProductCard[]>(
      `SELECT p.id, p.name, p.slug, p.thumbnail, p.price FROM "Product" p WHERE p."brandId" = $1 AND ${publishedProductFilter} ORDER BY p.name ASC`,
      [brand.id],
    )
    return { ...brand, products }
  }

  const group = FACET_GROUPS[facet]
  const keys = Array.isArray(group) ? [...group] : [group]
  const values = await listMasterFacetValues(keys)
  const match = values.find((item) => item.value === slug)
  if (!match) return null
  const products = await pgQuery<ProductCard[]>(
    `
      SELECT p.id, p.name, p.slug, p.thumbnail, p.price
      FROM product_master_assignment pma
      JOIN "Product" p ON p.id = pma."productId"
      WHERE pma."masterValueId" = $1 AND ${publishedProductFilter}
      ORDER BY p.name ASC
    `,
    [match.id],
  )
  return { ...match, products }
}

export const listPublishedIngredients = async () => {
  const ingredients = await listIngredients({ publishedOnly: true })
  const counts = await pgQuery<Array<{ ingredientId: string; n: number }>>(
    `
      SELECT pi."ingredientId", count(p.id)::int AS n
      FROM product_ingredient pi
      JOIN "Product" p ON p.id = pi."productId" AND ${publishedProductFilter}
      GROUP BY pi."ingredientId"
    `,
  )
  const countById = new Map(counts.map((row) => [row.ingredientId, Number(row.n)]))
  return ingredients
    .map((ingredient) => ({ ...ingredient, productCount: countById.get(ingredient.id) ?? 0 }))
    .filter((ingredient) => ingredient.productCount > 0)
}

export const getPublishedIngredient = async (slug: string) => {
  const ingredient = await getIngredientBySlug(slug, true)
  if (!ingredient) return null
  const products = await pgQuery<ProductCard[]>(
    `
      SELECT p.id, p.name, p.slug, p.thumbnail, p.price
      FROM product_ingredient pi
      JOIN "Product" p ON p.id = pi."productId"
      WHERE pi."ingredientId" = $1 AND ${publishedProductFilter}
      ORDER BY p.name ASC
    `,
    [ingredient.id],
  )
  return { ...ingredient, products }
}

export const saveProductMasterAssignments = async (productId: string, masterValueIds: string[]) => {
  const product = await pgQuery<Array<{ id: string }>>(`SELECT id FROM "Product" WHERE id = $1`, [productId])
  if (!product[0]) throw new Error("Product not found")
  await pgQuery(`DELETE FROM product_master_assignment WHERE "productId" = $1`, [productId])
  for (const masterValueId of masterValueIds) {
    const exists = await pgQuery<Array<{ id: string }>>(
      `SELECT id FROM master_values WHERE id = $1 AND is_active = true`,
      [masterValueId],
    )
    if (!exists[0]) throw new Error("One or more selected master values are invalid")
    await pgQuery(
      `INSERT INTO product_master_assignment (id, "productId", "masterValueId") VALUES (gen_random_uuid()::text, $1, $2)`,
      [productId, masterValueId],
    )
  }
  return listProductMasterAssignments(productId)
}

export const listProductMasterAssignments = async (productId: string) => {
  return pgQuery<Array<{ id: string; label: string; value: string; groupKey: string }>>(
    `
      SELECT mv.id, mv.label, mv.value, mg.key AS "groupKey"
      FROM product_master_assignment pma
      JOIN master_values mv ON mv.id = pma."masterValueId"
      JOIN master_groups mg ON mg.id = mv.group_id
      WHERE pma."productId" = $1
      ORDER BY mg.key, mv.sort_order
    `,
    [productId],
  )
}

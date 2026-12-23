import { randomUUID } from "crypto"
import { pgQuery } from "@/src/server/db/pg"

export type CategoryRecord = {
  id: string
  name: string
  slug: string
  parentId: string | null
  description: string | null
  image: string | null
  banner: string | null
  icon: string | null
  displayOrder: number
  showInMenu: boolean
  showOnHomepage: boolean
  isActive: boolean
  seoTitle: string | null
  metaDescription: string | null
  parent?: { id: string; name: string; slug: string } | null
  attributeIds?: string[]
  productCount?: number
  childCount?: number
}

type CategoryInput = {
  name?: string
  slug?: string
  parentId?: string | null
  description?: string | null
  image?: string | null
  banner?: string | null
  icon?: string | null
  displayOrder?: number
  showInMenu?: boolean
  showOnHomepage?: boolean
  isActive?: boolean
  seoTitle?: string | null
  metaDescription?: string | null
  attributeIds?: string[]
  reassignParentId?: string | null
}

const CATEGORY_SELECT = `
  c.id, c.name, c.slug, c."parentId", c.description, c.image, c.banner, c.icon,
  c."displayOrder", c."showInMenu", c."showOnHomepage", c."isActive",
  c."seoTitle", c."metaDescription",
  CASE WHEN p.id IS NULL THEN NULL ELSE json_build_object('id', p.id, 'name', p.name, 'slug', p.slug) END AS parent
`

const slugify = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")

const mapCategory = (row: any): CategoryRecord => ({
  id: row.id,
  name: row.name,
  slug: row.slug,
  parentId: row.parentId ?? null,
  description: row.description ?? null,
  image: row.image ?? null,
  banner: row.banner ?? null,
  icon: row.icon ?? null,
  displayOrder: Number(row.displayOrder ?? 0),
  showInMenu: row.showInMenu !== false,
  showOnHomepage: row.showOnHomepage !== false,
  isActive: row.isActive !== false,
  seoTitle: row.seoTitle ?? null,
  metaDescription: row.metaDescription ?? null,
  parent: row.parent ?? null,
  attributeIds: row.attributeIds ?? undefined,
  productCount: row.productCount != null ? Number(row.productCount) : undefined,
  childCount: row.childCount != null ? Number(row.childCount) : undefined,
})

const getCategoryById = async (id: string) => {
  const rows = await pgQuery<any[]>(
    `SELECT ${CATEGORY_SELECT} FROM "Category" c LEFT JOIN "Category" p ON p.id = c."parentId" WHERE c.id = $1`,
    [id],
  )
  return rows[0] ? mapCategory(rows[0]) : null
}

const assertUniqueSlug = async (slug: string, excludeId?: string) => {
  const rows = await pgQuery<Array<{ id: string }>>(
    `SELECT id FROM "Category" WHERE slug = $1 AND ($2::text IS NULL OR id <> $2) LIMIT 1`,
    [slug, excludeId ?? null],
  )
  if (rows[0]) throw new Error("A category with this slug already exists")
}

const assertUniqueName = async (name: string, parentId: string | null, excludeId?: string) => {
  const rows = await pgQuery<Array<{ id: string }>>(
    `
      SELECT id FROM "Category"
      WHERE lower(name) = lower($1)
        AND COALESCE("parentId", '') = COALESCE($2, '')
        AND ($3::text IS NULL OR id <> $3)
      LIMIT 1
    `,
    [name, parentId, excludeId ?? null],
  )
  if (rows[0]) throw new Error("A category with this name already exists under the selected parent")
}

export const wouldCreateCategoryCycle = async (categoryId: string, parentId: string | null) => {
  if (!parentId) return false
  if (parentId === categoryId) return true
  const rows = await pgQuery<Array<{ id: string; parentId: string | null }>>(
    `SELECT id, "parentId" FROM "Category"`,
  )
  const parentById = new Map(rows.map((row) => [row.id, row.parentId]))
  let current: string | null = parentId
  const seen = new Set<string>()
  while (current) {
    if (current === categoryId) return true
    if (seen.has(current)) return true
    seen.add(current)
    current = parentById.get(current) ?? null
  }
  return false
}

const assertParent = async (categoryId: string | null, parentId: string | null | undefined) => {
  if (!parentId) return
  const parent = await getCategoryById(parentId)
  if (!parent) throw new Error("Parent category was not found")
  if (categoryId && (await wouldCreateCategoryCycle(categoryId, parentId))) {
    throw new Error("A category cannot be nested under itself or one of its children")
  }
}

const replaceCategoryAttributes = async (categoryId: string, attributeIds: string[]) => {
  await pgQuery(`DELETE FROM category_attribute WHERE "categoryId" = $1`, [categoryId])
  for (const [index, attributeId] of attributeIds.entries()) {
    const exists = await pgQuery<Array<{ id: string }>>(`SELECT id FROM "AttributeDef" WHERE id = $1`, [attributeId])
    if (!exists[0]) throw new Error("One or more selected attributes are invalid")
    await pgQuery(
      `INSERT INTO category_attribute ("categoryId", "attributeId", "displayOrder") VALUES ($1, $2, $3)`,
      [categoryId, attributeId, index],
    )
  }
}

const loadAttributeIds = async (categoryId: string) => {
  const rows = await pgQuery<Array<{ attributeId: string }>>(
    `SELECT "attributeId" FROM category_attribute WHERE "categoryId" = $1 ORDER BY "displayOrder" ASC`,
    [categoryId],
  )
  return rows.map((row) => row.attributeId)
}

export const listCategories = async () => {
  const rows = await pgQuery<any[]>(
    `
      SELECT ${CATEGORY_SELECT},
        (SELECT count(*) FROM "ProductCategory" pc WHERE pc."categoryId" = c.id) AS "productCount",
        (SELECT count(*) FROM "Category" child WHERE child."parentId" = c.id) AS "childCount"
      FROM "Category" c
      LEFT JOIN "Category" p ON p.id = c."parentId"
      ORDER BY c."displayOrder" ASC, c.name ASC
    `,
  )
  const mapped = rows.map(mapCategory)
  const attributeRows = await pgQuery<Array<{ categoryId: string; attributeId: string }>>(
    `SELECT "categoryId", "attributeId" FROM category_attribute ORDER BY "displayOrder" ASC`,
  )
  const byCategory = attributeRows.reduce<Record<string, string[]>>((acc, row) => {
    acc[row.categoryId] = acc[row.categoryId] ?? []
    acc[row.categoryId].push(row.attributeId)
    return acc
  }, {})
  return mapped.map((category) => ({ ...category, attributeIds: byCategory[category.id] ?? [] }))
}

export const createCategory = async (input: CategoryInput & { name: string; slug: string }) => {
  const slug = slugify(input.slug || input.name)
  if (!slug) throw new Error("Slug is required")
  await assertUniqueSlug(slug)
  await assertUniqueName(input.name.trim(), input.parentId ?? null)
  await assertParent(null, input.parentId ?? null)

  const id = randomUUID()
  await pgQuery(
    `
      INSERT INTO "Category" (
        id, name, slug, "parentId", description, image, banner, icon, "displayOrder",
        "showInMenu", "showOnHomepage", "isActive", "seoTitle", "metaDescription", "createdAt", "updatedAt"
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14, now(), now())
    `,
    [
      id,
      input.name.trim(),
      slug,
      input.parentId ?? null,
      input.description ?? null,
      input.image || null,
      input.banner || null,
      input.icon || null,
      input.displayOrder ?? 0,
      input.showInMenu ?? true,
      input.showOnHomepage ?? true,
      input.isActive ?? false,
      input.seoTitle ?? null,
      input.metaDescription ?? null,
    ],
  )
  if (input.attributeIds) await replaceCategoryAttributes(id, input.attributeIds)
  const created = await getCategoryById(id)
  if (!created) throw new Error("Failed to create category")
  return { ...created, attributeIds: await loadAttributeIds(id) }
}

export const updateCategory = async (id: string, input: CategoryInput) => {
  const current = await getCategoryById(id)
  if (!current) throw new Error("Category not found")

  const nextParentId = input.parentId !== undefined ? input.parentId : current.parentId
  const nextName = input.name?.trim() || current.name
  const nextSlug = input.slug !== undefined ? slugify(input.slug) : current.slug
  if (!nextSlug) throw new Error("Slug is required")

  await assertUniqueSlug(nextSlug, id)
  await assertUniqueName(nextName, nextParentId ?? null, id)
  await assertParent(id, nextParentId ?? null)

  await pgQuery(
    `
      UPDATE "Category" SET
        name = $2,
        slug = $3,
        "parentId" = $4,
        description = $5,
        image = $6,
        banner = $7,
        icon = $8,
        "displayOrder" = $9,
        "showInMenu" = $10,
        "showOnHomepage" = $11,
        "isActive" = $12,
        "seoTitle" = $13,
        "metaDescription" = $14,
        "updatedAt" = now()
      WHERE id = $1
    `,
    [
      id,
      nextName,
      nextSlug,
      nextParentId ?? null,
      input.description !== undefined ? input.description : current.description,
      input.image !== undefined ? input.image || null : current.image,
      input.banner !== undefined ? input.banner || null : current.banner,
      input.icon !== undefined ? input.icon || null : current.icon,
      input.displayOrder ?? current.displayOrder,
      input.showInMenu ?? current.showInMenu,
      input.showOnHomepage ?? current.showOnHomepage,
      input.isActive ?? current.isActive,
      input.seoTitle !== undefined ? input.seoTitle : current.seoTitle,
      input.metaDescription !== undefined ? input.metaDescription : current.metaDescription,
    ],
  )
  if (input.attributeIds) await replaceCategoryAttributes(id, input.attributeIds)
  const updated = await getCategoryById(id)
  if (!updated) throw new Error("Category not found")
  return { ...updated, attributeIds: await loadAttributeIds(id) }
}

export const deleteCategory = async (id: string, reassignParentId?: string | null) => {
  const current = await getCategoryById(id)
  if (!current) throw new Error("Category not found")

  const usage = await pgQuery<Array<{ products: string; children: string }>>(
    `
      SELECT
        (SELECT count(*) FROM "ProductCategory" WHERE "categoryId" = $1) AS products,
        (SELECT count(*) FROM "Category" WHERE "parentId" = $1) AS children
    `,
    [id],
  )
  const productCount = Number(usage[0]?.products ?? 0)
  const childCount = Number(usage[0]?.children ?? 0)

  if (productCount > 0) {
    throw new Error("This category is assigned to products. Deactivate it or reassign those products first.")
  }

  if (childCount > 0) {
    if (reassignParentId === undefined) {
      throw new Error("This category has child categories. Reassign the children or deactivate the category.")
    }
    if (reassignParentId === id) throw new Error("Child categories cannot be reassigned to the category being deleted")
    if (reassignParentId) await assertParent(null, reassignParentId)
    await pgQuery(`UPDATE "Category" SET "parentId" = $2, "updatedAt" = now() WHERE "parentId" = $1`, [
      id,
      reassignParentId,
    ])
  }

  await pgQuery(`DELETE FROM category_attribute WHERE "categoryId" = $1`, [id])
  await pgQuery(`DELETE FROM "Category" WHERE id = $1`, [id])
  return { id }
}

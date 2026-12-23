import { randomUUID } from "crypto"
import { pgQuery } from "@/src/server/db/pg"
import { ATTRIBUTE_FIELD_TYPES } from "./attributes.validator"

export type AttributeRecord = {
  id: string
  name: string
  slug: string
  code: string
  groupName: string | null
  fieldType: string
  measurementUnit: string | null
  isRequired: boolean
  isMultiple: boolean
  defaultValue: string | null
  validationRules: Record<string, unknown>
  isSearchable: boolean
  isFilterable: boolean
  isSortable: boolean
  showOnCard: boolean
  showOnDetails: boolean
  isVariantEligible: boolean
  displayOrder: number
  masterGroupKey: string | null
  options: string[]
  isActive: boolean
  categoryIds: string[]
  inherited?: boolean
}

type AttributeInput = Partial<Omit<AttributeRecord, "id" | "categoryIds" | "inherited">> & {
  name?: string
  code?: string
  categoryIds?: string[]
}

const slugify = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")

const codeify = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")

const mapAttribute = (row: any, categoryIds: string[] = []): AttributeRecord => ({
  id: row.id,
  name: row.name,
  slug: row.slug,
  code: row.code || row.slug,
  groupName: row.groupName ?? null,
  fieldType: row.fieldType || "text",
  measurementUnit: row.measurementUnit ?? null,
  isRequired: Boolean(row.isRequired),
  isMultiple: Boolean(row.isMultiple),
  defaultValue: row.defaultValue ?? null,
  validationRules: row.validationRules && typeof row.validationRules === "object" ? row.validationRules : {},
  isSearchable: Boolean(row.isSearchable),
  isFilterable: Boolean(row.isFilterable),
  isSortable: Boolean(row.isSortable),
  showOnCard: Boolean(row.showOnCard),
  showOnDetails: row.showOnDetails !== false,
  isVariantEligible: Boolean(row.isVariantEligible),
  displayOrder: Number(row.displayOrder ?? 0),
  masterGroupKey: row.masterGroupKey ?? null,
  options: Array.isArray(row.options) ? row.options.map(String) : [],
  isActive: row.isActive !== false,
  categoryIds,
})

const loadCategoryMap = async () => {
  const rows = await pgQuery<Array<{ categoryId: string; attributeId: string }>>(
    `SELECT "categoryId", "attributeId" FROM category_attribute`,
  )
  return rows.reduce<Record<string, string[]>>((acc, row) => {
    acc[row.attributeId] = acc[row.attributeId] ?? []
    acc[row.attributeId].push(row.categoryId)
    return acc
  }, {})
}

const assertUnique = async (code: string, slug: string, excludeId?: string) => {
  const rows = await pgQuery<Array<{ id: string; code: string; slug: string }>>(
    `SELECT id, code, slug FROM "AttributeDef" WHERE (code = $1 OR slug = $2) AND ($3::text IS NULL OR id <> $3)`,
    [code, slug, excludeId ?? null],
  )
  if (rows[0]) throw new Error("An attribute with this code or slug already exists")
}

const replaceCategories = async (attributeId: string, categoryIds: string[]) => {
  await pgQuery(`DELETE FROM category_attribute WHERE "attributeId" = $1`, [attributeId])
  for (const [index, categoryId] of categoryIds.entries()) {
    const exists = await pgQuery<Array<{ id: string }>>(`SELECT id FROM "Category" WHERE id = $1`, [categoryId])
    if (!exists[0]) throw new Error("One or more selected categories are invalid")
    await pgQuery(
      `INSERT INTO category_attribute ("categoryId", "attributeId", "displayOrder") VALUES ($1, $2, $3)
       ON CONFLICT DO NOTHING`,
      [categoryId, attributeId, index],
    )
  }
}

export const listAttributes = async () => {
  const rows = await pgQuery<any[]>(`SELECT * FROM "AttributeDef" ORDER BY "displayOrder" ASC, name ASC`)
  const categoryMap = await loadCategoryMap()
  return rows.map((row) => mapAttribute(row, categoryMap[row.id] ?? []))
}

export const getAttribute = async (id: string) => {
  const rows = await pgQuery<any[]>(`SELECT * FROM "AttributeDef" WHERE id = $1`, [id])
  if (!rows[0]) return null
  const categoryMap = await loadCategoryMap()
  return mapAttribute(rows[0], categoryMap[id] ?? [])
}

export const createAttribute = async (input: AttributeInput & { name: string; code: string; fieldType: string }) => {
  if (!ATTRIBUTE_FIELD_TYPES.includes(input.fieldType as (typeof ATTRIBUTE_FIELD_TYPES)[number])) {
    throw new Error("Unsupported field type")
  }
  const code = codeify(input.code)
  const slug = slugify(input.slug || input.name)
  if (!code || !slug) throw new Error("Attribute code is required")
  await assertUnique(code, slug)
  if (input.fieldType === "master_ref" && !input.masterGroupKey) {
    throw new Error("Master data reference attributes need a master group")
  }

  const id = randomUUID()
  await pgQuery(
    `
      INSERT INTO "AttributeDef" (
        id, name, slug, code, "groupName", "fieldType", "measurementUnit", "isRequired", "isMultiple",
        "defaultValue", "validationRules", "isSearchable", "isFilterable", "isSortable", "showOnCard",
        "showOnDetails", "isVariantEligible", "displayOrder", "masterGroupKey", options, "isActive",
        "createdAt", "updatedAt"
      ) VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12,$13,$14,$15,$16,$17,$18,$19,$20::jsonb,$21, now(), now()
      )
    `,
    [
      id,
      input.name.trim(),
      slug,
      code,
      input.groupName ?? null,
      input.fieldType,
      input.measurementUnit ?? null,
      input.isRequired ?? false,
      input.isMultiple ?? false,
      input.defaultValue ?? null,
      JSON.stringify(input.validationRules ?? {}),
      input.isSearchable ?? false,
      input.isFilterable ?? false,
      input.isSortable ?? false,
      input.showOnCard ?? false,
      input.showOnDetails ?? true,
      input.isVariantEligible ?? false,
      input.displayOrder ?? 0,
      input.masterGroupKey ?? null,
      JSON.stringify(input.options ?? []),
      input.isActive ?? true,
    ],
  )
  if (input.categoryIds) await replaceCategories(id, input.categoryIds)
  const created = await getAttribute(id)
  if (!created) throw new Error("Failed to create attribute")
  return created
}

export const updateAttribute = async (id: string, input: AttributeInput) => {
  const current = await getAttribute(id)
  if (!current) throw new Error("Attribute not found")
  const code = input.code !== undefined ? codeify(input.code) : current.code
  const slug = input.slug !== undefined ? slugify(input.slug) : current.slug
  await assertUnique(code, slug, id)
  const fieldType = input.fieldType ?? current.fieldType
  const masterGroupKey = input.masterGroupKey !== undefined ? input.masterGroupKey : current.masterGroupKey
  if (fieldType === "master_ref" && !masterGroupKey) {
    throw new Error("Master data reference attributes need a master group")
  }

  await pgQuery(
    `
      UPDATE "AttributeDef" SET
        name = $2, slug = $3, code = $4, "groupName" = $5, "fieldType" = $6, "measurementUnit" = $7,
        "isRequired" = $8, "isMultiple" = $9, "defaultValue" = $10, "validationRules" = $11::jsonb,
        "isSearchable" = $12, "isFilterable" = $13, "isSortable" = $14, "showOnCard" = $15,
        "showOnDetails" = $16, "isVariantEligible" = $17, "displayOrder" = $18, "masterGroupKey" = $19,
        options = $20::jsonb, "isActive" = $21, "updatedAt" = now()
      WHERE id = $1
    `,
    [
      id,
      input.name?.trim() || current.name,
      slug,
      code,
      input.groupName !== undefined ? input.groupName : current.groupName,
      fieldType,
      input.measurementUnit !== undefined ? input.measurementUnit : current.measurementUnit,
      input.isRequired ?? current.isRequired,
      input.isMultiple ?? current.isMultiple,
      input.defaultValue !== undefined ? input.defaultValue : current.defaultValue,
      JSON.stringify(input.validationRules ?? current.validationRules),
      input.isSearchable ?? current.isSearchable,
      input.isFilterable ?? current.isFilterable,
      input.isSortable ?? current.isSortable,
      input.showOnCard ?? current.showOnCard,
      input.showOnDetails ?? current.showOnDetails,
      input.isVariantEligible ?? current.isVariantEligible,
      input.displayOrder ?? current.displayOrder,
      masterGroupKey,
      JSON.stringify(input.options ?? current.options),
      input.isActive ?? current.isActive,
    ],
  )
  if (input.categoryIds) await replaceCategories(id, input.categoryIds)
  const updated = await getAttribute(id)
  if (!updated) throw new Error("Attribute not found")
  return updated
}

export const deleteAttribute = async (id: string) => {
  const usage = await pgQuery<Array<{ n: string }>>(
    `SELECT count(*) AS n FROM "ProductAttributeValue" WHERE "attributeId" = $1`,
    [id],
  )
  if (Number(usage[0]?.n ?? 0) > 0) {
    throw new Error("This attribute is used by products. Deactivate it instead of deleting.")
  }
  await pgQuery(`DELETE FROM category_attribute WHERE "attributeId" = $1`, [id])
  await pgQuery(`DELETE FROM "AttributeDef" WHERE id = $1`, [id])
  return { id }
}

const ancestorIds = async (categoryId: string) => {
  const rows = await pgQuery<Array<{ id: string; parentId: string | null }>>(`SELECT id, "parentId" FROM "Category"`)
  const parentById = new Map(rows.map((row) => [row.id, row.parentId]))
  const ids: string[] = []
  let current: string | null = categoryId
  const seen = new Set<string>()
  while (current && !seen.has(current)) {
    ids.push(current)
    seen.add(current)
    current = parentById.get(current) ?? null
  }
  return ids
}

export const listApplicableAttributes = async (categoryIds: string[], opts?: { activeOnly?: boolean }) => {
  const uniqueCategoryIds = [...new Set(categoryIds.filter(Boolean))]
  if (!uniqueCategoryIds.length) return [] as AttributeRecord[]

  const resolvedIds = new Set<string>()
  const inheritedIds = new Set<string>()
  for (const categoryId of uniqueCategoryIds) {
    const chain = await ancestorIds(categoryId)
    chain.forEach((id, index) => {
      resolvedIds.add(id)
      if (index > 0) inheritedIds.add(id)
    })
  }

  const rows = await pgQuery<any[]>(
    `
      SELECT a.*, ca."categoryId" AS "mappedCategoryId"
      FROM category_attribute ca
      INNER JOIN "AttributeDef" a ON a.id = ca."attributeId"
      WHERE ca."categoryId" = ANY($1::text[])
        ${opts?.activeOnly === false ? "" : `AND a."isActive" = true`}
      ORDER BY a."displayOrder" ASC, a.name ASC
    `,
    [[...resolvedIds]],
  )

  const byId = new Map<string, AttributeRecord>()
  for (const row of rows) {
    const existing = byId.get(row.id)
    const inherited = !uniqueCategoryIds.includes(row.mappedCategoryId)
    if (!existing) {
      byId.set(row.id, { ...mapAttribute(row, [row.mappedCategoryId]), inherited })
    } else {
      existing.categoryIds = [...new Set([...existing.categoryIds, row.mappedCategoryId])]
      existing.inherited = Boolean(existing.inherited && inherited)
    }
  }
  return [...byId.values()].sort((a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name))
}

export const listProductAttributeValues = async (productId: string) => {
  return pgQuery<Array<{ attributeId: string; value: string; code: string; name: string }>>(
    `
      SELECT pav."attributeId", pav.value, a.code, a.name
      FROM "ProductAttributeValue" pav
      INNER JOIN "AttributeDef" a ON a.id = pav."attributeId"
      WHERE pav."productId" = $1
    `,
    [productId],
  )
}

export const saveProductAttributeValues = async (
  productId: string,
  values: Array<{ attributeId: string; value: string | null }>,
) => {
  const product = await pgQuery<Array<{ id: string }>>(`SELECT id FROM "Product" WHERE id = $1`, [productId])
  if (!product[0]) throw new Error("Product not found")

  for (const entry of values) {
    const attribute = await getAttribute(entry.attributeId)
    if (!attribute) throw new Error("Invalid attribute reference")
    const value = (entry.value ?? "").trim()
    if (!value) {
      await pgQuery(`DELETE FROM "ProductAttributeValue" WHERE "productId" = $1 AND "attributeId" = $2`, [
        productId,
        entry.attributeId,
      ])
      continue
    }
    await pgQuery(
      `
        INSERT INTO "ProductAttributeValue" (id, "productId", "attributeId", value)
        VALUES ($1, $2, $3, $4)
        ON CONFLICT ("productId", "attributeId") DO UPDATE SET value = EXCLUDED.value
      `,
      [randomUUID(), productId, entry.attributeId, value],
    )
  }
  return listProductAttributeValues(productId)
}

import { randomUUID } from "crypto"
import { pgQuery } from "@/src/server/db/pg"

export type BeforeAfterRecord = {
  id: string
  productId: string
  beforeImage: string
  afterImage: string
  usageDuration?: string | null
  description?: string | null
  supportingInfo?: string | null
  consentRecord?: string | null
  consentConfirmed: boolean
  status: string
  sortOrder: number
  createdAt: string
  updatedAt: string
  productName?: string | null
  productSlug?: string | null
}

const text = (value: unknown) => String(value ?? "").trim()

const mapRow = (row: Record<string, unknown>): BeforeAfterRecord => ({
  id: text(row.id),
  productId: text(row.productId),
  beforeImage: text(row.beforeImage),
  afterImage: text(row.afterImage),
  usageDuration: text(row.usageDuration) || null,
  description: text(row.description) || null,
  supportingInfo: text(row.supportingInfo) || null,
  consentRecord: text(row.consentRecord) || null,
  consentConfirmed: Boolean(row.consentConfirmed),
  status: text(row.status) || "draft",
  sortOrder: Number(row.sortOrder ?? 0),
  createdAt: String(row.createdAt ?? ""),
  updatedAt: String(row.updatedAt ?? ""),
  productName: text(row.productName) || null,
  productSlug: text(row.productSlug) || null,
})

export const listPublishedBeforeAfter = async (productId: string) => {
  try {
    const rows = await pgQuery<Array<Record<string, unknown>>>(
      `
        SELECT *
        FROM product_before_after
        WHERE "productId" = $1
          AND status = 'published'
          AND "consentConfirmed" = true
          AND COALESCE("beforeImage", '') <> ''
          AND COALESCE("afterImage", '') <> ''
        ORDER BY "sortOrder" ASC, "createdAt" DESC
      `,
      [productId],
    )
    return rows.map(mapRow)
  } catch {
    return []
  }
}

export const listAdminBeforeAfter = async (productId?: string) => {
  const params: unknown[] = []
  const where = productId ? `WHERE b."productId" = $1` : ""
  if (productId) params.push(productId)
  const rows = await pgQuery<Array<Record<string, unknown>>>(
    `
      SELECT b.*, p.name AS "productName", p.slug AS "productSlug"
      FROM product_before_after b
      JOIN "Product" p ON p.id = b."productId"
      ${where}
      ORDER BY b."updatedAt" DESC
    `,
    params,
  )
  return rows.map(mapRow)
}

export const saveBeforeAfter = async (input: {
  id?: string
  productId: string
  beforeImage: string
  afterImage: string
  usageDuration?: string | null
  description?: string | null
  supportingInfo?: string | null
  consentRecord?: string | null
  consentConfirmed?: boolean
  status?: string
  sortOrder?: number
}) => {
  const productId = text(input.productId)
  const beforeImage = text(input.beforeImage)
  const afterImage = text(input.afterImage)
  if (!productId) throw new Error("Product is required")
  if (!beforeImage || !afterImage) throw new Error("Before and after images are required")
  const status = text(input.status) || "draft"
  if (status === "published" && !input.consentConfirmed) {
    throw new Error("Customer consent is required before publishing a before-and-after result")
  }
  if (status === "published" && !text(input.description)) {
    throw new Error("An approved description is required before publishing")
  }

  if (input.id) {
    const rows = await pgQuery<Array<Record<string, unknown>>>(
      `
        UPDATE product_before_after
        SET
          "productId" = $2,
          "beforeImage" = $3,
          "afterImage" = $4,
          "usageDuration" = $5,
          description = $6,
          "supportingInfo" = $7,
          "consentRecord" = $8,
          "consentConfirmed" = $9,
          status = $10,
          "sortOrder" = $11,
          "updatedAt" = now()
        WHERE id = $1
        RETURNING *
      `,
      [
        input.id,
        productId,
        beforeImage,
        afterImage,
        text(input.usageDuration) || null,
        text(input.description) || null,
        text(input.supportingInfo) || null,
        text(input.consentRecord) || null,
        Boolean(input.consentConfirmed),
        status,
        Number(input.sortOrder ?? 0),
      ],
    )
    if (!rows[0]) throw new Error("Before-and-after record not found")
    return mapRow(rows[0])
  }

  const rows = await pgQuery<Array<Record<string, unknown>>>(
    `
      INSERT INTO product_before_after (
        id, "productId", "beforeImage", "afterImage", "usageDuration", description,
        "supportingInfo", "consentRecord", "consentConfirmed", status, "sortOrder", "createdAt", "updatedAt"
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11, now(), now())
      RETURNING *
    `,
    [
      randomUUID(),
      productId,
      beforeImage,
      afterImage,
      text(input.usageDuration) || null,
      text(input.description) || null,
      text(input.supportingInfo) || null,
      text(input.consentRecord) || null,
      Boolean(input.consentConfirmed),
      status,
      Number(input.sortOrder ?? 0),
    ],
  )
  return mapRow(rows[0])
}

export const deleteBeforeAfter = async (id: string) => {
  const rows = await pgQuery<Array<{ id: string }>>(
    `DELETE FROM product_before_after WHERE id = $1 RETURNING id`,
    [id],
  )
  if (!rows[0]) throw new Error("Before-and-after record not found")
  return rows[0]
}

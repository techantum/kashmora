import { cache } from "react"
import { pgQuery } from "@/src/server/db/pg"
import { getCmsPageSafe } from "../cms/cms.safe"
import { getCmsPageBySlug } from "../cms/cms.service"
import { getBrandName } from "./site-settings"
import {
  shopSectionOrder,
  shopSections,
  type ShopCategory,
  type ShopCombo,
  type ShopFacet,
  type ShopItem,
} from "@/lib/shop-content"
import { listPublishedFacet, listPublishedIngredients } from "../catalog/catalog.service"
import { listBundlesPublic } from "../bundles/bundles.service"

export const getShopSections = cache(async (slug: string) => {
  const [page, brand] = await Promise.all([getCmsPageSafe(slug), getBrandName()])
  return shopSections(page, brand)
})

export const getShopPage = cache(async (slug: string, preview = false) => {
  const [page, brand] = await Promise.all([
    preview ? getCmsPageBySlug(slug) : getCmsPageSafe(slug),
    getBrandName(),
  ])
  return {
    page,
    sections: shopSections(page, brand, { preview }),
    order: shopSectionOrder(page, { preview }),
  }
})

export const getShopCategories = cache(async () =>
  pgQuery<ShopCategory>(`
    SELECT c.name, c.slug, c.image, c.icon, c."parentId", parent.slug AS "parentSlug",
           count(p.id)::int AS count
    FROM "Category" c
    LEFT JOIN "Category" parent ON parent.id = c."parentId"
    LEFT JOIN "ProductCategory" pc ON pc."categoryId" = c.id
    LEFT JOIN "Product" p ON pc."productId" = p.id AND p.status = 'published' AND p."isActive"
    WHERE c."isActive" AND COALESCE(c."showInMenu", true) = true
    GROUP BY c.id, c.name, c.slug, c.image, c.icon, c."parentId", parent.slug, c."displayOrder"
    HAVING count(p.id) > 0
    ORDER BY c."displayOrder" ASC, c.name ASC
  `),
)

export async function getShopReviews() {
  return pgQuery<ShopItem>(`
    SELECT r.body AS description, COALESCE(NULLIF(r."guestName", ''), split_part(u.name, ' ', 1)) AS author,
           p.name AS title, p.thumbnail AS image, '/product/' || p.slug AS url
    FROM "ProductReview" r
    JOIN "Product" p ON p.id = r."productId"
    LEFT JOIN "User" u ON u.id = r."userId"
    WHERE r.status = 'published' AND p.status = 'published' AND p."isActive"
      AND length(trim(r.body)) > 0
    ORDER BY r."createdAt" DESC LIMIT 8
  `)
}

export const getShopConcerns = cache(async (): Promise<ShopFacet[]> => {
  const rows = await listPublishedFacet("concern")
  return rows.flatMap((item) => {
    if (!("label" in item) || !("value" in item)) return []
    return [{
      name: item.label,
      slug: item.value,
      count: item.productCount,
      group: item.groupKey,
    }]
  })
})

export const getShopSkinTypes = cache(async (): Promise<ShopFacet[]> => {
  const rows = await listPublishedFacet("skin-type")
  return rows.flatMap((item) => {
    if (!("label" in item) || !("value" in item)) return []
    return [{
      name: item.label,
      slug: item.value,
      count: item.productCount,
      group: item.groupKey,
    }]
  })
})

export const getShopIngredients = cache(async (): Promise<ShopFacet[]> => {
  const rows = await listPublishedIngredients()
  return rows.map((item) => ({
    name: item.name,
    slug: item.slug,
    image: item.image,
    count: item.productCount,
  }))
})

export const getShopCombos = cache(async (): Promise<ShopCombo[]> => {
  try {
    const payload = await listBundlesPublic({ page: 1, limit: 24 })
    const items = Array.isArray((payload as { items?: unknown }).items)
      ? ((payload as { items: Array<Record<string, unknown>> }).items)
      : Array.isArray(payload)
        ? (payload as Array<Record<string, unknown>>)
        : []
    return items
      .filter((item) => item.isActive !== false && item.slug && item.name)
      .map((item) => ({
        id: String(item.id),
        name: String(item.name),
        slug: String(item.slug),
        image: typeof item.image === "string" ? item.image : null,
        price: item.comboPrice == null ? null : Number(item.comboPrice),
      }))
  } catch {
    return []
  }
})

export const getNewArrivalIds = cache(async () => {
  try {
    const rows = await pgQuery<Array<{ id: string }>>(
      `SELECT id FROM "Product" WHERE status = 'published' AND "isActive" AND COALESCE("isNewArrival", false) = true`,
    )
    return new Set(rows.map((row) => row.id))
  } catch {
    return new Set<string>()
  }
})

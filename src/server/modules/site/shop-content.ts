import { cache } from "react"
import { pgQuery } from "@/src/server/db/pg"
import { getCmsPageSafe } from "../cms/cms.safe"
import { getBrandName } from "./site-settings"
import { shopSections, type ShopCategory, type ShopItem } from "@/lib/shop-content"

export const getShopSections = cache(async (slug: string) => {
  const [page, brand] = await Promise.all([getCmsPageSafe(slug), getBrandName()])
  return shopSections(page, brand)
})

export const getShopCategories = cache(async () =>
  pgQuery<ShopCategory>(`
    SELECT c.name, c.slug, c.image, c.icon, count(p.id)::int AS count
    FROM "Category" c
    LEFT JOIN "ProductCategory" pc ON pc."categoryId" = c.id
    LEFT JOIN "Product" p ON pc."productId" = p.id AND p.status = 'published' AND p."isActive"
    WHERE c."isActive"
    GROUP BY c.id, c.name, c.slug, c.image, c.icon
    ORDER BY c.name
  `)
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
    ORDER BY r."createdAt" DESC LIMIT 5
  `)
}

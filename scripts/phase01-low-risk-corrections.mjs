// Local-only data corrections. Does not invent pack sizes or product claims.
import pg from "pg"

const db = new URL(process.env.DATABASE_URL)
if (!["localhost", "127.0.0.1", "[::1]"].includes(db.hostname) || db.searchParams.has("host")) {
  throw new Error("Phase 01 corrections are limited to local PostgreSQL.")
}

const client = new pg.Client({ connectionString: db.href })
await client.connect()

try {
  await client.query("BEGIN")

  await client.query(`UPDATE "Product" SET slug = 'velvet-matte-lipstick', "updatedAt" = now()
    WHERE slug = 'lip-gloss' AND name = 'Velvet Matte Lipstick'`)

  await client.query(`
    DELETE FROM "ProductCategory" pc
    USING "Product" p, "Category" c
    WHERE pc."productId" = p.id AND pc."categoryId" = c.id
      AND (
        (p.slug IN ('foundation-brush', 'brushes') AND c.slug = 'powder')
        OR (p.slug = 'deodorant' AND c.slug = 'lotion')
      )
  `)

  await client.query(`
    UPDATE "CmsSection" s
    SET "contentJson" = jsonb_set(s."contentJson"::jsonb, '{source}', '"featured"', true)
    FROM "CmsPage" p
    WHERE s."pageId" = p.id AND p.slug = 'home' AND s."sectionType" = 'featured'
      AND s."contentJson"->>'source' = 'new'
  `)

  await client.query(`
    UPDATE "CmsSection" s
    SET "contentJson" = jsonb_set(s."contentJson"::jsonb, '{title}', '"Featured products"', true)
    FROM "CmsPage" p
    WHERE s."pageId" = p.id AND p.slug = 'home' AND s."sectionType" = 'featured'
      AND s."contentJson"->>'title' IN ('Awesome &\nUnique Features', 'Awesome & Unique Features')
  `)

  await client.query(`
    UPDATE "CmsSection" s
    SET "contentJson" = jsonb_set(s."contentJson"::jsonb, '{title}', '"The beauty edit"', true)
    FROM "CmsPage" p
    WHERE s."pageId" = p.id AND p.slug = 'home' AND s."sectionType" = 'promotion'
      AND s."contentJson"->>'title' = 'Trend In Fashion'
  `)

  await client.query(`
    UPDATE "CmsSection" s
    SET "contentJson" = jsonb_set(s."contentJson"::jsonb, '{items}', '[]'::jsonb, true)
    FROM "CmsPage" p
    WHERE s."pageId" = p.id AND p.slug = 'home' AND s."sectionType" = 'partners'
      AND s."contentJson"::text ILIKE '%spa%'
  `)

  await client.query("COMMIT")
  console.log("Phase 01 local corrections applied.")
} catch (error) {
  await client.query("ROLLBACK")
  throw error
} finally {
  await client.end()
}

import pg from "pg"

const db = new URL(process.env.DATABASE_URL)
if (!["localhost", "127.0.0.1", "[::1]"].includes(db.hostname) || db.searchParams.has("host")) {
  throw new Error("Hero CMS updates are only intended for local PostgreSQL.")
}

const client = new pg.Client({ connectionString: db.href })
await client.connect()

const { rows } = await client.query(`
  SELECT s.id, s."contentJson"
  FROM "CmsSection" s
  JOIN "CmsPage" p ON p.id = s."pageId"
  WHERE p.slug = 'home' AND s."sectionType" = 'hero'
  LIMIT 1
`)

if (!rows[0]) {
  await client.end()
  throw new Error("Homepage hero section was not found.")
}

const current = rows[0].contentJson && typeof rows[0].contentJson === "object" ? rows[0].contentJson : {}
const next = {
  ...current,
  title: current.title || "Beauty collections",
  items: [
    {
      eyebrow: "Best",
      title: "Clean Fresh",
      description: "A fresh ritual of serum, cream and colour for an elite everyday glow.",
      image: "/beauty/hero-hang-serum.jpg",
      label: "Buy Now",
      url: "/products?category=skin-care",
    },
    {
      eyebrow: "Colour",
      title: "Soft Glam",
      description: "Silk, gold and pearl tones styled for a refined evening look.",
      image: "/beauty/hero-hang-makeup.jpg",
      label: "Buy Now",
      url: "/products?category=makeup",
    },
    {
      eyebrow: "Ritual",
      title: "Pure Glow",
      description: "Crystal, jade and cream textures for a calm luxury routine.",
      image: "/beauty/hero-hang-skin.jpg",
      label: "Buy Now",
      url: "/products?category=cosmetics",
    },
  ],
}

await client.query(`UPDATE "CmsSection" SET "contentJson" = $1::jsonb WHERE id = $2`, [
  JSON.stringify(next),
  rows[0].id,
])
await client.end()
console.log("Homepage hero slides updated.")

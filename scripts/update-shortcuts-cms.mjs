import pg from "pg"

const db = new URL(process.env.DATABASE_URL)
if (!["localhost", "127.0.0.1", "[::1]"].includes(db.hostname) || db.searchParams.has("host")) {
  throw new Error("Shortcut CMS updates are only intended for local PostgreSQL.")
}

const items = [
  { title: "Body Care", category: "body-care", image: "/beauty/shortcut-body-care.png", tone: "mint", label: "new" },
  { title: "Skin Care", category: "skin-care", image: "/beauty/shortcut-skin-care.png", tone: "lemon" },
  { title: "Lipstick", category: "lipstick", image: "/beauty/shortcut-lipstick.png", tone: "lilac" },
  { title: "Facial", category: "facial", image: "/beauty/shortcut-facial.png", tone: "peach", label: "sale" },
  { title: "Makeup", category: "makeup", image: "/beauty/shortcut-makeup.png", tone: "blush" },
  { title: "Lotion", category: "lotion", image: "/beauty/shortcut-lotion.png", tone: "cream" },
]

const client = new pg.Client({ connectionString: db.href })
await client.connect()

const { rows } = await client.query(`
  SELECT s.id, s."contentJson"
  FROM "CmsSection" s
  JOIN "CmsPage" p ON p.id = s."pageId"
  WHERE p.slug = 'home' AND s."sectionType" = 'shortcuts'
  LIMIT 1
`)

if (!rows[0]) {
  await client.end()
  throw new Error("Homepage shortcuts section was not found.")
}

const current = rows[0].contentJson && typeof rows[0].contentJson === "object" ? rows[0].contentJson : {}
await client.query(`UPDATE "CmsSection" SET "contentJson" = $1::jsonb WHERE id = $2`, [
  JSON.stringify({ ...current, items }),
  rows[0].id,
])

for (const item of items) {
  await client.query(`UPDATE "Category" SET icon = $1, "updatedAt" = now() WHERE slug = $2`, [item.image, item.category])
}

await client.end()
console.log("Homepage category cards updated.")

ALTER TABLE "Category" ADD COLUMN IF NOT EXISTS "image" TEXT;
ALTER TABLE "Category" ADD COLUMN IF NOT EXISTS "icon" TEXT;

UPDATE "Category" c
SET "icon" = item->>'image'
FROM "CmsPage" p
JOIN "CmsSection" s ON s."pageId" = p.id AND s."sectionType" = 'shortcuts',
LATERAL jsonb_array_elements(
  CASE
    WHEN jsonb_typeof(COALESCE(s."contentJson"::jsonb->'items', '[]'::jsonb)) = 'array'
      THEN s."contentJson"::jsonb->'items'
    ELSE '[]'::jsonb
  END
) item
WHERE p.slug = 'home'
  AND item->>'category' = c.slug
  AND COALESCE(NULLIF(item->>'image', ''), '') <> ''
  AND COALESCE(c."icon", '') = '';

UPDATE "Category" c
SET "image" = item->>'image'
FROM "CmsPage" p
JOIN "CmsSection" s ON s."pageId" = p.id AND s."sectionType" = 'spotlight',
LATERAL jsonb_array_elements(
  CASE
    WHEN jsonb_typeof(COALESCE(s."contentJson"::jsonb->'items', '[]'::jsonb)) = 'array'
      THEN s."contentJson"::jsonb->'items'
    ELSE '[]'::jsonb
  END
) item
WHERE p.slug = 'home'
  AND item->>'category' = c.slug
  AND COALESCE(NULLIF(item->>'image', ''), '') <> ''
  AND COALESCE(c."image", '') = '';

NOTIFY pgrst, 'reload schema';

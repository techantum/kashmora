import { getSupabaseAdmin } from "@/src/lib/supabase/admin"
import { insertIntoCandidateTables, readFromCandidateTables } from "@/src/lib/db/_shared"

type CategoryRow = {
  id: string
  name: string
  slug: string
  image?: string | null
  icon?: string | null
  parentId?: string | null
  isActive?: boolean
  parent?: { id: string; name: string; slug: string } | null
}

const CATEGORY_TABLES = ["Category"]
const CATEGORY_SELECT = "id,name,slug,image,icon,parentId,isActive,parent:parentId(id,name,slug)"

export const listCategoriesSupabase = async (): Promise<CategoryRow[]> => {
  const client = getSupabaseAdmin()
  return readFromCandidateTables<CategoryRow>(
    client,
    CATEGORY_TABLES,
    CATEGORY_SELECT,
    { orderBy: { column: "name", ascending: true } },
  )
}

export const createCategorySupabase = async (input: {
  name: string
  slug: string
  image?: string | null
  icon?: string | null
  parentId?: string | null
}): Promise<CategoryRow> => {
  const client = getSupabaseAdmin()
  return insertIntoCandidateTables<CategoryRow>(
    client,
    CATEGORY_TABLES,
    {
      name: input.name,
      slug: input.slug,
      image: input.image || null,
      icon: input.icon || null,
      parentId: input.parentId ?? null,
      isActive: true,
      updatedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    },
    CATEGORY_SELECT,
  )
}

export const updateCategorySupabase = async (
  id: string,
  input: {
    name?: string
    slug?: string
    image?: string | null
    icon?: string | null
    parentId?: string | null
    isActive?: boolean
  }
): Promise<CategoryRow> => {
  const client = getSupabaseAdmin()

  const updateData: Record<string, unknown> = {
    ...(input.name !== undefined && { name: input.name }),
    ...(input.slug !== undefined && { slug: input.slug }),
    ...(input.image !== undefined && { image: input.image || null }),
    ...(input.icon !== undefined && { icon: input.icon || null }),
    ...(input.parentId !== undefined && {
      parentId: input.parentId ?? null,
    }),
    ...(input.isActive !== undefined && {
      isActive: input.isActive,
    }),
    updatedAt: new Date().toISOString(),
  }

  const { data, error } = await client
    .from("Category")
    .update(updateData)
    .eq("id", id)
    .select(CATEGORY_SELECT)
    .single()

  if (error) {
    throw new Error(`Failed to update Category: ${error.message}`)
  }

  return data
}

import { createCategorySupabase, listCategoriesSupabase, updateCategorySupabase } from "@/src/lib/db/categories"

export const listCategories = async () => {
  return await listCategoriesSupabase()
}

export const createCategory = async (input: {
  name: string
  slug: string
  image?: string | null
  icon?: string | null
  parentId?: string | null
}) => {
  return await createCategorySupabase(input)
}

export const updateCategory = async (
  id: string,
  input: { name?: string; slug?: string; image?: string | null; icon?: string | null; isActive?: boolean }
) => {
  return updateCategorySupabase(id, input)
}

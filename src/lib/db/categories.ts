import { listCategories as listCategoriesFromService } from "@/src/server/modules/categories/categories.service"

export const listCategoriesSupabase = async () => listCategoriesFromService()

export const createCategorySupabase = async () => {
  throw new Error("Use categories.service createCategory")
}

export const updateCategorySupabase = async () => {
  throw new Error("Use categories.service updateCategory")
}

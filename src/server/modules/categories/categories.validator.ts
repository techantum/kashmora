import { z } from "zod"

const imageField = z.string().max(2000).nullable().optional()

export const createCategorySchema = z.object({
  name: z.string().min(1),
  slug: z.string().min(1),
  image: imageField,
  icon: imageField,
  parentId: z.string().nullable().optional(),
})

export const updateCategorySchema = z.object({
  name: z.string().min(1).optional(),
  slug: z.string().min(1).optional(),
  image: imageField,
  icon: imageField,
  isActive: z.boolean().optional(),
})

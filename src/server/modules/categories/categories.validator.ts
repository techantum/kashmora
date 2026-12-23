import { z } from "zod"

const imageField = z.string().max(2000).nullable().optional()
const textField = z.string().max(4000).nullable().optional()

export const createCategorySchema = z.object({
  name: z.string().min(1).max(160),
  slug: z.string().min(1).max(180),
  parentId: z.string().nullable().optional(),
  description: textField,
  image: imageField,
  banner: imageField,
  icon: imageField,
  displayOrder: z.number().int().min(0).optional(),
  showInMenu: z.boolean().optional(),
  showOnHomepage: z.boolean().optional(),
  isActive: z.boolean().optional(),
  seoTitle: z.string().max(180).nullable().optional(),
  metaDescription: z.string().max(320).nullable().optional(),
  attributeIds: z.array(z.string()).optional(),
})

export const updateCategorySchema = createCategorySchema.partial().extend({
  reassignParentId: z.string().nullable().optional(),
})

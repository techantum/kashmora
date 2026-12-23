import { z } from "zod"

export const ingredientSchema = z.object({
  name: z.string().trim().min(1).max(180),
  alternativeNames: z.array(z.string().trim().min(1)).optional(),
  image: z.string().max(2000).nullable().optional(),
  description: z.string().max(8000).nullable().optional(),
  benefits: z.string().max(4000).nullable().optional(),
  precautions: z.string().max(4000).nullable().optional(),
  slug: z.string().trim().min(1).max(180).optional(),
  seoTitle: z.string().max(180).nullable().optional(),
  metaDescription: z.string().max(320).nullable().optional(),
  displayOrder: z.number().int().min(0).optional(),
  isPublished: z.boolean().optional(),
  masterValueIds: z.array(z.string()).optional(),
  productIds: z.array(z.string()).optional(),
})

export const updateIngredientSchema = ingredientSchema.partial()

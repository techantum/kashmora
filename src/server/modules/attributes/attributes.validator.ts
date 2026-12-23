import { z } from "zod"

export const ATTRIBUTE_FIELD_TYPES = [
  "text",
  "number",
  "decimal",
  "dropdown",
  "multi_select",
  "checkbox",
  "radio",
  "colour_picker",
  "date",
  "rich_text",
  "image",
  "boolean",
  "measurement",
  "master_ref",
] as const

export const createAttributeSchema = z.object({
  name: z.string().trim().min(1).max(160),
  code: z.string().trim().min(1).max(80),
  slug: z.string().trim().min(1).max(180).optional(),
  groupName: z.string().trim().max(120).nullable().optional(),
  fieldType: z.enum(ATTRIBUTE_FIELD_TYPES),
  categoryIds: z.array(z.string()).optional(),
  measurementUnit: z.string().trim().max(40).nullable().optional(),
  isRequired: z.boolean().optional(),
  isMultiple: z.boolean().optional(),
  defaultValue: z.string().max(2000).nullable().optional(),
  validationRules: z.record(z.string(), z.unknown()).optional(),
  isSearchable: z.boolean().optional(),
  isFilterable: z.boolean().optional(),
  isSortable: z.boolean().optional(),
  showOnCard: z.boolean().optional(),
  showOnDetails: z.boolean().optional(),
  isVariantEligible: z.boolean().optional(),
  displayOrder: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
  masterGroupKey: z.string().trim().max(80).nullable().optional(),
  options: z.array(z.string()).optional(),
})

export const updateAttributeSchema = createAttributeSchema.partial()

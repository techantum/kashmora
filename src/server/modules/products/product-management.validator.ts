import { z } from "zod"
import { MEDIA_ROLES, RELATION_TYPES } from "./product-management.types"

const optionalText = z.string().nullable().optional()
const optionalNumber = z.number().nullable().optional()

const mediaSchema = z.object({
  id: z.string().optional(),
  url: z.string().min(1),
  alt: optionalText,
  caption: optionalText,
  role: z.string().nullable().optional(),
  position: z.number().int().min(0).optional(),
  isPrimary: z.boolean().optional(),
  variantId: optionalText,
  variantSku: optionalText,
  mediaType: z.enum(["image", "video"]).optional(),
  thumbnailUrl: optionalText,
})

const variantSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1),
  sku: z.string().min(1),
  barcode: optionalText,
  price: z.number().min(0),
  mrp: optionalNumber,
  discountPercent: z.number().min(0).max(100).nullable().optional(),
  costPrice: optionalNumber,
  taxConfig: z.record(z.string(), z.unknown()).optional(),
  stock: z.number().int().min(0).optional(),
  isDefault: z.boolean().optional(),
  status: z.string().optional(),
  netQuantity: optionalText,
  netQuantityUnit: optionalText,
  measurementUnit: optionalText,
  unitPrice: optionalNumber,
  shippingWeight: optionalText,
  shippingWeightUnit: optionalText,
  lengthCm: optionalNumber,
  widthCm: optionalNumber,
  heightCm: optionalNumber,
  weight: optionalText,
  attributes: z
    .object({
      size: z.string().optional(),
      volume: z.string().optional(),
      weight: z.string().optional(),
      shade: z.string().optional(),
      colour: z.string().optional(),
      undertone: z.string().optional(),
      fragrance: z.string().optional(),
      packSize: z.string().optional(),
      material: z.string().optional(),
      custom: z.array(z.object({ key: z.string(), value: z.string() })).optional(),
    })
    .optional(),
  lowStockThreshold: z.number().int().min(0).nullable().optional(),
  trackInventory: z.boolean().optional(),
  images: z.array(mediaSchema).optional(),
})

export const productManagementSchema = z.object({
  shortDescription: optionalText,
  productTypeLabel: optionalText,
  brandId: optionalText,
  categoryId: optionalText,
  subcategoryId: optionalText,
  additionalCategoryIds: z.array(z.string()).optional(),
  collectionIds: z.array(z.string()).optional(),
  collectionNames: z.array(z.string()).optional(),
  isNewArrival: z.boolean().optional(),
  isTrending: z.boolean().optional(),
  netQuantity: optionalText,
  netQuantityUnit: optionalText,
  shippingWeight: optionalText,
  shippingWeightUnit: optionalText,
  lengthCm: optionalNumber,
  widthCm: optionalNumber,
  heightCm: optionalNumber,
  lowStockThreshold: z.number().int().min(0).nullable().optional(),
  trackInventory: z.boolean().optional(),
  deliveryRestrictions: optionalText,
  manufacturerName: optionalText,
  manufacturerAddress: optionalText,
  marketerName: optionalText,
  marketerAddress: optionalText,
  importerName: optionalText,
  importerAddress: optionalText,
  countryOfOrigin: optionalText,
  customerCareEmail: optionalText,
  customerCarePhone: optionalText,
  periodAfterOpening: optionalText,
  licenceInfo: optionalText,
  authenticityDetails: optionalText,
  canonicalUrl: optionalText,
  socialImage: optionalText,
  scheduledPublishAt: optionalText,
  fullIngredientList: optionalText,
  keyBenefits: optionalText,
  approvedClaims: optionalText,
  costPrice: optionalNumber,
  attributes: z.array(z.object({ attributeId: z.string(), value: z.string().nullable() })).optional(),
  masterValueIds: z.array(z.string()).optional(),
  variants: z.array(variantSchema).optional(),
  media: z.array(mediaSchema).optional(),
  ingredients: z
    .array(
      z.object({
        id: z.string().optional(),
        variantId: optionalText,
        variantSku: optionalText,
        ingredientId: optionalText,
        name: z.string().min(1),
        percentage: optionalNumber,
        percentageVerified: z.boolean().optional(),
        benefits: optionalText,
        description: optionalText,
        precautions: optionalText,
        sortOrder: z.number().int().min(0).optional(),
        isKey: z.boolean().optional(),
      }),
    )
    .optional(),
  usage: z
    .object({
      steps: z
        .array(
          z.object({
            title: z.string(),
            instruction: z.string(),
            imageUrl: optionalText,
            videoUrl: optionalText,
          }),
        )
        .optional(),
      recommendedQuantity: optionalText,
      applicationArea: optionalText,
      usageTime: optionalText,
      usageFrequency: optionalText,
      routineStep: optionalText,
      precautions: optionalText,
      storageInstructions: optionalText,
      patchTestInstructions: optionalText,
      expectedResults: optionalText,
      expectedResultsSubstantiated: z.boolean().optional(),
      beforeAfterApproved: z.boolean().optional(),
    })
    .optional(),
  faqs: z
    .array(
      z.object({
        id: z.string().optional(),
        question: z.string().min(1),
        answer: z.string().min(1),
        sortOrder: z.number().int().min(0).optional(),
        isPublished: z.boolean().optional(),
      }),
    )
    .optional(),
  relations: z
    .array(
      z.object({
        relatedProductId: z.string().min(1),
        relationType: z.enum(RELATION_TYPES),
        sortOrder: z.number().int().min(0).optional(),
      }),
    )
    .optional(),
  claims: z
    .array(
      z.object({
        id: z.string().optional(),
        claimKey: z.string().min(1),
        label: z.string().min(1),
        supportingInfo: optionalText,
        documentUrl: optionalText,
        approved: z.boolean().optional(),
      }),
    )
    .optional(),
  certifications: z
    .array(
      z.object({
        id: z.string().optional(),
        name: z.string().min(1),
        documentUrl: optionalText,
        licenceNumber: optionalText,
        sortOrder: z.number().int().min(0).optional(),
      }),
    )
    .optional(),
})

export const bulkProductUpdateSchema = z.object({
  ids: z.array(z.string().min(1)).min(1),
  status: z.enum(["draft", "published", "archived"]).optional(),
  isActive: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  isBestSeller: z.boolean().optional(),
  isNewArrival: z.boolean().optional(),
  isTrending: z.boolean().optional(),
  categoryId: z.string().nullable().optional(),
  brandId: z.string().nullable().optional(),
})

export const mediaRoleSchema = z.enum(MEDIA_ROLES)

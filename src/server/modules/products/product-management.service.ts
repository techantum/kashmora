import { randomUUID } from "crypto"
import { pgQuery, pgTx } from "@/src/server/db/pg"
import { ensureOpeningBatchForCatalogStock, syncCatalogAvailability } from "@/src/server/modules/inventory/inventory.service"
import { saveProductAttributeValues, listProductAttributeValues } from "@/src/server/modules/attributes/attributes.service"
import { listProductMasterAssignments, saveProductMasterAssignments } from "@/src/server/modules/catalog/catalog.service"
import {
  CLAIM_BADGES,
  combinationKeyOf,
  type ProductManagementProfile,
  type ProductMediaItem,
  type ProductVariantManagement,
  type RelationType,
  type VariantAttributes,
} from "./product-management.types"
import type { z } from "zod"
import type { productManagementSchema } from "./product-management.validator"

type ManagementInput = z.infer<typeof productManagementSchema>

const text = (value: unknown) => {
  const next = String(value ?? "").trim()
  return next ? next : null
}

const num = (value: unknown) => {
  if (value == null || value === "") return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

const bool = (value: unknown, fallback = false) => (value == null ? fallback : Boolean(value))

const json = <T>(value: unknown, fallback: T): T => {
  if (value == null) return fallback
  if (typeof value === "object") return value as T
  if (typeof value === "string") {
    try {
      return JSON.parse(value) as T
    } catch {
      return fallback
    }
  }
  return fallback
}

const slugify = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")

const emptyUsage = () => ({
  steps: [] as ProductManagementProfile["usage"]["steps"],
  recommendedQuantity: null,
  applicationArea: null,
  usageTime: null,
  usageFrequency: null,
  routineStep: null,
  precautions: null,
  storageInstructions: null,
  patchTestInstructions: null,
  expectedResults: null,
  expectedResultsSubstantiated: false,
  beforeAfterApproved: false,
})

export const computeCompletion = (profile: {
  name?: string | null
  sku?: string | null
  slug?: string | null
  description?: string | null
  thumbnail?: string | null
  price?: number | null
  categoryId?: string | null
  brandId?: string | null
  shortDescription?: string | null
  shelfLife?: string | null
  manufacturerName?: string | null
  countryOfOrigin?: string | null
  netQuantity?: string | null
  mediaCount?: number
  variantCount?: number
}) => {
  const checks: Array<[string, boolean]> = [
    ["Product name", Boolean(text(profile.name))],
    ["SKU", Boolean(text(profile.sku))],
    ["Slug", Boolean(text(profile.slug))],
    ["Description", Boolean(text(profile.description))],
    ["Primary image", Boolean(text(profile.thumbnail)) || Number(profile.mediaCount ?? 0) > 0],
    ["Price", Number(profile.price ?? 0) > 0],
    ["Category", Boolean(text(profile.categoryId))],
    ["Brand", Boolean(text(profile.brandId))],
    ["Short description", Boolean(text(profile.shortDescription))],
    ["Shelf life", Boolean(text(profile.shelfLife))],
    ["Net quantity", Boolean(text(profile.netQuantity))],
    ["Manufacturer", Boolean(text(profile.manufacturerName))],
    ["Country of origin", Boolean(text(profile.countryOfOrigin))],
  ]
  const missingFields = checks.filter(([, ok]) => !ok).map(([label]) => label)
  const completionScore = Math.round(((checks.length - missingFields.length) / checks.length) * 100)
  return { completionScore, missingFields }
}

const loadProductRow = async (productId: string) => {
  const rows = await pgQuery<any[]>(`SELECT * FROM "Product" WHERE id = $1`, [productId])
  return rows[0] ?? null
}

export const getProductManagement = async (productId: string): Promise<ProductManagementProfile | null> => {
  const product = await loadProductRow(productId)
  if (!product) return null

  const [
    variants,
    images,
    categories,
    collections,
    ingredients,
    usageRows,
    faqs,
    relations,
    claims,
    certifications,
    attributes,
    masters,
  ] = await Promise.all([
    pgQuery<any[]>(`SELECT * FROM "ProductVariant" WHERE "productId" = $1 ORDER BY "isDefault" DESC, name ASC`, [productId]),
    pgQuery<any[]>(`SELECT * FROM "ProductImage" WHERE "productId" = $1 ORDER BY position ASC`, [productId]),
    pgQuery<Array<{ categoryId: string }>>(`SELECT "categoryId" FROM "ProductCategory" WHERE "productId" = $1`, [productId]),
    pgQuery<Array<{ collectionId: string }>>(
      `SELECT "collectionId" FROM product_collection_link WHERE "productId" = $1`,
      [productId],
    ).catch(() => []),
    pgQuery<any[]>(
      `SELECT * FROM product_ingredient_detail WHERE "productId" = $1 ORDER BY "sortOrder" ASC, name ASC`,
      [productId],
    ).catch(() => []),
    pgQuery<any[]>(`SELECT * FROM product_usage WHERE "productId" = $1`, [productId]).catch(() => []),
    pgQuery<any[]>(`SELECT * FROM product_faq WHERE "productId" = $1 ORDER BY "sortOrder" ASC`, [productId]).catch(() => []),
    pgQuery<any[]>(
      `
        SELECT r."relatedProductId", r."relationType", r."sortOrder", p.name, p.slug
        FROM product_relation r
        JOIN "Product" p ON p.id = r."relatedProductId"
        WHERE r."productId" = $1
        ORDER BY r."relationType", r."sortOrder"
      `,
      [productId],
    ).catch(() => []),
    pgQuery<any[]>(`SELECT * FROM product_claim WHERE "productId" = $1 ORDER BY label ASC`, [productId]).catch(() => []),
    pgQuery<any[]>(
      `SELECT * FROM product_certification WHERE "productId" = $1 ORDER BY "sortOrder" ASC`,
      [productId],
    ).catch(() => []),
    listProductAttributeValues(productId).catch(() => []),
    listProductMasterAssignments(productId).catch(() => []),
  ])

  const categoryIds = categories.map((row) => row.categoryId)
  const subcategoryId = text(product.subcategoryId)
  const primaryCategoryId = categoryIds.find((id) => id !== subcategoryId) ?? categoryIds[0] ?? null
  const additionalCategoryIds = categoryIds.filter((id) => id !== primaryCategoryId && id !== subcategoryId)

  const media: ProductMediaItem[] = images.map((image, index) => ({
    id: image.id,
    url: image.url,
    alt: image.alt ?? null,
    caption: image.caption ?? null,
    role: image.role ?? (image.url === product.thumbnail ? "front" : "gallery"),
    position: Number(image.position ?? index),
    isPrimary: Boolean(image.isPrimary) || image.url === product.thumbnail,
    variantId: image.variantId ?? null,
    mediaType: image.mediaType === "video" ? "video" : "image",
    thumbnailUrl: image.thumbnailUrl ?? null,
  }))

  if (!media.length && product.thumbnail) {
    media.push({
      url: product.thumbnail,
      role: "front",
      position: 0,
      isPrimary: true,
      mediaType: "image",
    })
  }

  const mappedVariants: ProductVariantManagement[] = variants.map((variant) => ({
    id: variant.id,
    name: variant.name,
    sku: variant.sku,
    barcode: variant.barcode ?? null,
    price: Number(variant.price ?? 0),
    mrp: num(variant.mrp),
    discountPercent: num(variant.discountPercent),
    costPrice: num(variant.costPrice),
    taxConfig: json(variant.taxConfig, {}),
    stock: Number(variant.stock ?? 0),
    isDefault: Boolean(variant.isDefault),
    status: variant.status ?? "active",
    netQuantity: variant.netQuantity ?? variant.weight ?? null,
    netQuantityUnit: variant.netQuantityUnit ?? variant.measurementUnit ?? null,
    measurementUnit: variant.measurementUnit ?? null,
    unitPrice: num(variant.unitPrice),
    shippingWeight: variant.shippingWeight ?? null,
    shippingWeightUnit: variant.shippingWeightUnit ?? null,
    lengthCm: num(variant.lengthCm),
    widthCm: num(variant.widthCm),
    heightCm: num(variant.heightCm),
    weight: variant.weight ?? null,
    attributes: json<VariantAttributes>(variant.attributes, {}),
    lowStockThreshold: variant.lowStockThreshold == null ? null : Number(variant.lowStockThreshold),
    trackInventory: variant.trackInventory !== false,
    images: media.filter((item) => item.variantId === variant.id),
  }))

  const usageRow = usageRows[0]
  const usage = usageRow
    ? {
        steps: json(usageRow.steps, []),
        recommendedQuantity: usageRow.recommendedQuantity ?? null,
        applicationArea: usageRow.applicationArea ?? null,
        usageTime: usageRow.usageTime ?? null,
        usageFrequency: usageRow.usageFrequency ?? null,
        routineStep: usageRow.routineStep ?? null,
        precautions: usageRow.precautions ?? null,
        storageInstructions: usageRow.storageInstructions ?? null,
        patchTestInstructions: usageRow.patchTestInstructions ?? null,
        expectedResults: usageRow.expectedResults ?? null,
        expectedResultsSubstantiated: Boolean(usageRow.expectedResultsSubstantiated),
        beforeAfterApproved: Boolean(usageRow.beforeAfterApproved),
      }
    : emptyUsage()

  const completion = computeCompletion({
    name: product.name,
    sku: product.sku,
    slug: product.slug,
    description: product.description,
    thumbnail: product.thumbnail,
    price: Number(product.price ?? 0),
    categoryId: primaryCategoryId,
    brandId: product.brandId,
    shortDescription: product.shortDescription,
    shelfLife: product.shelfLife,
    manufacturerName: product.manufacturerName,
    countryOfOrigin: product.countryOfOrigin,
    netQuantity: product.netQuantity ?? product.weight,
    mediaCount: media.length,
    variantCount: mappedVariants.length,
  })

  const existingClaims: Array<{
    id?: string
    claimKey: string
    label: string
    supportingInfo: string | null
    documentUrl: string | null
    approved: boolean
  }> = claims.map((claim) => ({
    id: claim.id,
    claimKey: claim.claimKey,
    label: claim.label,
    supportingInfo: claim.supportingInfo ?? null,
    documentUrl: claim.documentUrl ?? null,
    approved: Boolean(claim.approved),
  }))
  const claimKeys = new Set(existingClaims.map((claim) => claim.claimKey))
  for (const badge of CLAIM_BADGES) {
    if (!claimKeys.has(badge.key)) {
      existingClaims.push({
        claimKey: badge.key,
        label: badge.label,
        supportingInfo: null,
        documentUrl: null,
        approved: false,
      })
    }
  }

  return {
    productId,
    shortDescription: product.shortDescription ?? null,
    productTypeLabel: product.productTypeLabel ?? null,
    brandId: product.brandId ?? null,
    categoryId: primaryCategoryId,
    subcategoryId,
    additionalCategoryIds,
    collectionIds: collections.map((row) => row.collectionId),
    isNewArrival: Boolean(product.isNewArrival),
    isTrending: Boolean(product.isTrending),
    netQuantity: product.netQuantity ?? product.weight ?? null,
    netQuantityUnit: product.netQuantityUnit ?? null,
    shippingWeight: product.shippingWeight ?? null,
    shippingWeightUnit: product.shippingWeightUnit ?? null,
    lengthCm: num(product.lengthCm),
    widthCm: num(product.widthCm),
    heightCm: num(product.heightCm),
    lowStockThreshold: product.lowStockThreshold == null ? null : Number(product.lowStockThreshold),
    trackInventory: product.trackInventory !== false,
    deliveryRestrictions: product.deliveryRestrictions ?? null,
    manufacturerName: product.manufacturerName ?? null,
    manufacturerAddress: product.manufacturerAddress ?? null,
    marketerName: product.marketerName ?? null,
    marketerAddress: product.marketerAddress ?? null,
    importerName: product.importerName ?? null,
    importerAddress: product.importerAddress ?? null,
    countryOfOrigin: product.countryOfOrigin ?? null,
    customerCareEmail: product.customerCareEmail ?? null,
    customerCarePhone: product.customerCarePhone ?? null,
    periodAfterOpening: product.periodAfterOpening ?? null,
    licenceInfo: product.licenceInfo ?? null,
    authenticityDetails: product.authenticityDetails ?? null,
    canonicalUrl: product.canonicalUrl ?? null,
    socialImage: product.socialImage ?? null,
    scheduledPublishAt: product.scheduledPublishAt ? new Date(product.scheduledPublishAt).toISOString() : null,
    fullIngredientList: product.fullIngredientList ?? null,
    keyBenefits: product.keyBenefits ?? null,
    approvedClaims: product.approvedClaims ?? null,
    costPrice: num(product.costPrice),
    completionScore: completion.completionScore,
    missingFields: completion.missingFields,
    attributes: attributes.map((item) => ({ attributeId: item.attributeId, value: item.value })),
    masterValueIds: masters.map((item) => item.id),
    variants: mappedVariants,
    media,
    ingredients: ingredients.map((item) => ({
      id: item.id,
      variantId: item.variantId ?? null,
      ingredientId: item.ingredientId ?? null,
      name: item.name,
      percentage: num(item.percentage),
      percentageVerified: Boolean(item.percentageVerified),
      benefits: item.benefits ?? null,
      description: item.description ?? null,
      precautions: item.precautions ?? null,
      sortOrder: Number(item.sortOrder ?? 0),
      isKey: item.isKey !== false,
    })),
    usage,
    faqs: faqs.map((item) => ({
      id: item.id,
      question: item.question,
      answer: item.answer,
      sortOrder: Number(item.sortOrder ?? 0),
      isPublished: Boolean(item.isPublished),
    })),
    relations: relations.map((item) => ({
      relatedProductId: item.relatedProductId,
      relationType: item.relationType as RelationType,
      sortOrder: Number(item.sortOrder ?? 0),
      name: item.name,
      slug: item.slug,
    })),
    claims: existingClaims,
    certifications: certifications.map((item) => ({
      id: item.id,
      name: item.name,
      documentUrl: item.documentUrl ?? null,
      licenceNumber: item.licenceNumber ?? null,
      sortOrder: Number(item.sortOrder ?? 0),
    })),
  }
}

const assertUniqueVariantRules = async (productId: string, variants: ProductVariantManagement[]) => {
  const skuSet = new Set<string>()
  const comboSet = new Set<string>()
  const barcodeSet = new Set<string>()
  for (const variant of variants) {
    const sku = variant.sku.trim().toLowerCase()
    if (skuSet.has(sku)) throw new Error(`Duplicate variant SKU: ${variant.sku}`)
    skuSet.add(sku)
    const combo = combinationKeyOf(variant.attributes, variant.netQuantity || variant.weight || variant.name)
    if (comboSet.has(combo)) throw new Error(`Duplicate variant combination: ${variant.name}`)
    comboSet.add(combo)
    const barcode = text(variant.barcode)
    if (barcode) {
      if (barcodeSet.has(barcode.toLowerCase())) throw new Error(`Duplicate barcode: ${barcode}`)
      barcodeSet.add(barcode.toLowerCase())
    }
  }

  if (!variants.length) return
  const skuRows = await pgQuery<Array<{ id: string; sku: string; productId: string }>>(
    `SELECT id, sku, "productId" FROM "ProductVariant" WHERE lower(sku) = ANY($1::text[])`,
    [[...skuSet]],
  )
  for (const row of skuRows) {
    if (row.productId !== productId) throw new Error(`SKU ${row.sku} is already used by another product`)
  }
  const productSku = await pgQuery<Array<{ id: string }>>(
    `SELECT id FROM "Product" WHERE lower(sku) = ANY($1::text[]) AND id <> $2`,
    [[...skuSet], productId],
  )
  if (productSku[0]) throw new Error("A variant SKU conflicts with another product SKU")
}

const upsertCollections = async (names: string[]) => {
  const ids: string[] = []
  for (const name of names.map((item) => item.trim()).filter(Boolean)) {
    const slug = slugify(name)
    if (!slug) continue
    const existing = await pgQuery<Array<{ id: string }>>(`SELECT id FROM product_collection WHERE slug = $1`, [slug])
    if (existing[0]) {
      ids.push(existing[0].id)
      continue
    }
    const id = randomUUID()
    await pgQuery(
      `INSERT INTO product_collection (id, name, slug, "isActive", "createdAt", "updatedAt") VALUES ($1,$2,$3,true,now(),now())`,
      [id, name, slug],
    )
    ids.push(id)
  }
  return ids
}

export const saveProductManagement = async (
  productId: string,
  input: ManagementInput,
  actorId?: string | null,
) => {
  const product = await loadProductRow(productId)
  if (!product) throw new Error("Product not found")

  if (input.variants) await assertUniqueVariantRules(productId, input.variants as ProductVariantManagement[])

  if (input.claims) {
    for (const claim of input.claims) {
      if (claim.approved && !text(claim.supportingInfo) && !text(claim.documentUrl)) {
        throw new Error(`${claim.label} cannot be approved without supporting information`)
      }
    }
  }

  const collectionIds = [
    ...(input.collectionIds ?? []),
    ...(input.collectionNames?.length ? await upsertCollections(input.collectionNames) : []),
  ]

  await pgTx(async (client) => {
    const next = {
      shortDescription: input.shortDescription === undefined ? product.shortDescription : text(input.shortDescription),
      productTypeLabel: input.productTypeLabel === undefined ? product.productTypeLabel : text(input.productTypeLabel),
      brandId: input.brandId === undefined ? product.brandId : text(input.brandId),
      subcategoryId: input.subcategoryId === undefined ? product.subcategoryId : text(input.subcategoryId),
      isNewArrival: input.isNewArrival === undefined ? Boolean(product.isNewArrival) : Boolean(input.isNewArrival),
      isTrending: input.isTrending === undefined ? Boolean(product.isTrending) : Boolean(input.isTrending),
      netQuantity: input.netQuantity === undefined ? product.netQuantity : text(input.netQuantity),
      netQuantityUnit: input.netQuantityUnit === undefined ? product.netQuantityUnit : text(input.netQuantityUnit),
      shippingWeight: input.shippingWeight === undefined ? product.shippingWeight : text(input.shippingWeight),
      shippingWeightUnit: input.shippingWeightUnit === undefined ? product.shippingWeightUnit : text(input.shippingWeightUnit),
      lengthCm: input.lengthCm === undefined ? product.lengthCm : input.lengthCm,
      widthCm: input.widthCm === undefined ? product.widthCm : input.widthCm,
      heightCm: input.heightCm === undefined ? product.heightCm : input.heightCm,
      lowStockThreshold: input.lowStockThreshold === undefined ? product.lowStockThreshold : input.lowStockThreshold,
      trackInventory: input.trackInventory === undefined ? product.trackInventory !== false : Boolean(input.trackInventory),
      deliveryRestrictions: input.deliveryRestrictions === undefined ? product.deliveryRestrictions : text(input.deliveryRestrictions),
      manufacturerName: input.manufacturerName === undefined ? product.manufacturerName : text(input.manufacturerName),
      manufacturerAddress: input.manufacturerAddress === undefined ? product.manufacturerAddress : text(input.manufacturerAddress),
      marketerName: input.marketerName === undefined ? product.marketerName : text(input.marketerName),
      marketerAddress: input.marketerAddress === undefined ? product.marketerAddress : text(input.marketerAddress),
      importerName: input.importerName === undefined ? product.importerName : text(input.importerName),
      importerAddress: input.importerAddress === undefined ? product.importerAddress : text(input.importerAddress),
      countryOfOrigin: input.countryOfOrigin === undefined ? product.countryOfOrigin : text(input.countryOfOrigin),
      customerCareEmail: input.customerCareEmail === undefined ? product.customerCareEmail : text(input.customerCareEmail),
      customerCarePhone: input.customerCarePhone === undefined ? product.customerCarePhone : text(input.customerCarePhone),
      periodAfterOpening: input.periodAfterOpening === undefined ? product.periodAfterOpening : text(input.periodAfterOpening),
      licenceInfo: input.licenceInfo === undefined ? product.licenceInfo : text(input.licenceInfo),
      authenticityDetails: input.authenticityDetails === undefined ? product.authenticityDetails : text(input.authenticityDetails),
      canonicalUrl: input.canonicalUrl === undefined ? product.canonicalUrl : text(input.canonicalUrl),
      socialImage: input.socialImage === undefined ? product.socialImage : text(input.socialImage),
      scheduledPublishAt: input.scheduledPublishAt === undefined ? product.scheduledPublishAt : text(input.scheduledPublishAt),
      fullIngredientList: input.fullIngredientList === undefined ? product.fullIngredientList : text(input.fullIngredientList),
      keyBenefits: input.keyBenefits === undefined ? product.keyBenefits : text(input.keyBenefits),
      approvedClaims: input.approvedClaims === undefined ? product.approvedClaims : text(input.approvedClaims),
      costPrice: input.costPrice === undefined ? product.costPrice : input.costPrice,
    }

    await client.query(
      `
        UPDATE "Product" SET
          "shortDescription" = $2,
          "productTypeLabel" = $3,
          "brandId" = $4,
          "subcategoryId" = $5,
          "isNewArrival" = $6,
          "isTrending" = $7,
          "netQuantity" = $8,
          "netQuantityUnit" = $9,
          "shippingWeight" = $10,
          "shippingWeightUnit" = $11,
          "lengthCm" = $12,
          "widthCm" = $13,
          "heightCm" = $14,
          "lowStockThreshold" = $15,
          "trackInventory" = $16,
          "deliveryRestrictions" = $17,
          "manufacturerName" = $18,
          "manufacturerAddress" = $19,
          "marketerName" = $20,
          "marketerAddress" = $21,
          "importerName" = $22,
          "importerAddress" = $23,
          "countryOfOrigin" = $24,
          "customerCareEmail" = $25,
          "customerCarePhone" = $26,
          "periodAfterOpening" = $27,
          "licenceInfo" = $28,
          "authenticityDetails" = $29,
          "canonicalUrl" = $30,
          "socialImage" = $31,
          "scheduledPublishAt" = $32,
          "fullIngredientList" = $33,
          "keyBenefits" = $34,
          "approvedClaims" = $35,
          "costPrice" = $36,
          "updatedAt" = now()
        WHERE id = $1
      `,
      [
        productId,
        next.shortDescription,
        next.productTypeLabel,
        next.brandId,
        next.subcategoryId,
        next.isNewArrival,
        next.isTrending,
        next.netQuantity,
        next.netQuantityUnit,
        next.shippingWeight,
        next.shippingWeightUnit,
        next.lengthCm,
        next.widthCm,
        next.heightCm,
        next.lowStockThreshold,
        next.trackInventory,
        next.deliveryRestrictions,
        next.manufacturerName,
        next.manufacturerAddress,
        next.marketerName,
        next.marketerAddress,
        next.importerName,
        next.importerAddress,
        next.countryOfOrigin,
        next.customerCareEmail,
        next.customerCarePhone,
        next.periodAfterOpening,
        next.licenceInfo,
        next.authenticityDetails,
        next.canonicalUrl,
        next.socialImage,
        next.scheduledPublishAt,
        next.fullIngredientList,
        next.keyBenefits,
        next.approvedClaims,
        next.costPrice,
      ],
    )

    if (input.categoryId !== undefined || input.subcategoryId !== undefined || input.additionalCategoryIds) {
      const nextIds = [
        text(input.categoryId),
        text(input.subcategoryId),
        ...(input.additionalCategoryIds ?? []),
      ].filter((id): id is string => Boolean(id))
      await client.query(`DELETE FROM "ProductCategory" WHERE "productId" = $1`, [productId])
      for (const categoryId of [...new Set(nextIds)]) {
        await client.query(
          `INSERT INTO "ProductCategory" ("productId", "categoryId") VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [productId, categoryId],
        )
      }
    }

    if (input.collectionIds || input.collectionNames) {
      await client.query(`DELETE FROM product_collection_link WHERE "productId" = $1`, [productId])
      for (const collectionId of [...new Set(collectionIds)]) {
        await client.query(
          `INSERT INTO product_collection_link ("productId", "collectionId") VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [productId, collectionId],
        )
      }
    }
  })

  if (input.variants) {
    const existing = await pgQuery<Array<{ id: string; sku: string }>>(
      `SELECT id, sku FROM "ProductVariant" WHERE "productId" = $1`,
      [productId],
    )
    const byId = new Map(existing.map((row) => [row.id, row]))
    const bySku = new Map(existing.map((row) => [row.sku.toLowerCase(), row]))
    const keptIds = new Set<string>()
    const defaultCount = input.variants.filter((variant) => variant.isDefault).length
    if (input.variants.length && defaultCount > 1) throw new Error("Only one variant can be marked as default")

    for (const [index, variant] of input.variants.entries()) {
      const current = (variant.id && byId.get(variant.id)) || bySku.get(variant.sku.trim().toLowerCase())
      const id = current?.id ?? randomUUID()
      keptIds.add(id)
      const attributes = variant.attributes ?? {}
      const combinationKey = combinationKeyOf(attributes, variant.netQuantity || variant.weight || variant.name || variant.sku)
      const isDefault = Boolean(variant.isDefault) || (defaultCount === 0 && index === 0)
      const payload = [
        id,
        productId,
        variant.name,
        variant.sku,
        variant.price,
        variant.stock ?? 0,
        variant.mrp ?? null,
        variant.discountPercent ?? null,
        isDefault,
        variant.weight ?? variant.netQuantity ?? null,
        text(variant.barcode),
        variant.costPrice ?? null,
        JSON.stringify(variant.taxConfig ?? {}),
        text(variant.netQuantity),
        text(variant.netQuantityUnit),
        text(variant.measurementUnit),
        variant.unitPrice ?? null,
        text(variant.shippingWeight),
        text(variant.shippingWeightUnit),
        variant.lengthCm ?? null,
        variant.widthCm ?? null,
        variant.heightCm ?? null,
        variant.status ?? "active",
        JSON.stringify(attributes),
        combinationKey,
        variant.lowStockThreshold ?? null,
        variant.trackInventory !== false,
      ]
      if (current) {
        await pgQuery(
          `
            UPDATE "ProductVariant" SET
              name=$3, sku=$4, price=$5, stock=$6, mrp=$7, "discountPercent"=$8, "isDefault"=$9, weight=$10,
              barcode=$11, "costPrice"=$12, "taxConfig"=$13::jsonb, "netQuantity"=$14, "netQuantityUnit"=$15,
              "measurementUnit"=$16, "unitPrice"=$17, "shippingWeight"=$18, "shippingWeightUnit"=$19,
              "lengthCm"=$20, "widthCm"=$21, "heightCm"=$22, status=$23, attributes=$24::jsonb,
              "combinationKey"=$25, "lowStockThreshold"=$26, "trackInventory"=$27, "updatedAt"=now()
            WHERE id=$1 AND "productId"=$2
          `,
          payload,
        )
      } else {
        await pgQuery(
          `
            INSERT INTO "ProductVariant" (
              id, "productId", name, sku, price, stock, mrp, "discountPercent", "isDefault", weight,
              barcode, "costPrice", "taxConfig", "netQuantity", "netQuantityUnit", "measurementUnit", "unitPrice",
              "shippingWeight", "shippingWeightUnit", "lengthCm", "widthCm", "heightCm", status, attributes,
              "combinationKey", "lowStockThreshold", "trackInventory", "createdAt", "updatedAt"
            ) VALUES (
              $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24::jsonb,$25,$26,$27, now(), now()
            )
          `,
          payload,
        )
      }
    }

    for (const row of existing) {
      if (!keptIds.has(row.id)) {
        await pgQuery(`DELETE FROM "ProductVariant" WHERE id = $1`, [row.id])
      }
    }

    const defaultVariant = input.variants.find((variant) => variant.isDefault) ?? input.variants[0]
    if (defaultVariant) {
      const totalStock = input.variants.reduce((sum, variant) => sum + Number(variant.stock ?? 0), 0)
      await pgQuery(
        `UPDATE "Product" SET price=$2, sku=$3, "totalStock"=$4, "stockStatus"=$5, "basePrice"=COALESCE($6, "basePrice"), "discountPercent"=COALESCE($7, "discountPercent"), "updatedAt"=now() WHERE id=$1`,
        [
          productId,
          defaultVariant.price,
          defaultVariant.sku,
          totalStock,
          totalStock > 0 ? "in_stock" : "out_of_stock",
          defaultVariant.mrp ?? null,
          defaultVariant.discountPercent ?? null,
        ],
      )
    }
  }

  if (input.media) {
    const variants = await pgQuery<Array<{ id: string; sku: string }>>(
      `SELECT id, sku FROM "ProductVariant" WHERE "productId" = $1`,
      [productId],
    )
    const variantBySku = new Map(variants.map((row) => [row.sku.toLowerCase(), row.id]))
    await pgQuery(`DELETE FROM "ProductImage" WHERE "productId" = $1`, [productId])
    let primaryUrl: string | null = null
    for (const [index, item] of input.media.entries()) {
      const variantId = text(item.variantId) || (item.variantSku ? variantBySku.get(item.variantSku.toLowerCase()) ?? null : null)
      const isPrimary = Boolean(item.isPrimary) || (!primaryUrl && index === 0)
      if (isPrimary) primaryUrl = item.url
      await pgQuery(
        `
          INSERT INTO "ProductImage" (
            id, "productId", url, alt, position, caption, role, "isPrimary", "variantId", "mediaType", "thumbnailUrl"
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
        `,
        [
          item.id && item.id.length > 8 ? item.id : randomUUID(),
          productId,
          item.url,
          text(item.alt),
          item.position ?? index,
          text(item.caption),
          text(item.role) ?? "gallery",
          isPrimary,
          variantId,
          item.mediaType ?? (item.url.match(/\.(mp4|webm|mov)(\?|$)/i) ? "video" : "image"),
          text(item.thumbnailUrl),
        ],
      )
    }
    if (primaryUrl) {
      await pgQuery(`UPDATE "Product" SET thumbnail=$2, "updatedAt"=now() WHERE id=$1`, [productId, primaryUrl])
    }
  }

  if (input.ingredients) {
    const variants = await pgQuery<Array<{ id: string; sku: string }>>(
      `SELECT id, sku FROM "ProductVariant" WHERE "productId" = $1`,
      [productId],
    )
    const variantBySku = new Map(variants.map((row) => [row.sku.toLowerCase(), row.id]))
    await pgQuery(`DELETE FROM product_ingredient_detail WHERE "productId" = $1`, [productId])
    await pgQuery(`DELETE FROM product_ingredient WHERE "productId" = $1`, [productId])
    for (const [index, item] of input.ingredients.entries()) {
      const variantId = text(item.variantId) || (item.variantSku ? variantBySku.get(item.variantSku.toLowerCase()) ?? null : null)
      await pgQuery(
        `
          INSERT INTO product_ingredient_detail (
            id, "productId", "variantId", "ingredientId", name, percentage, "percentageVerified",
            benefits, description, precautions, "sortOrder", "isKey"
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
        `,
        [
          randomUUID(),
          productId,
          variantId,
          text(item.ingredientId),
          item.name.trim(),
          item.percentageVerified ? item.percentage ?? null : item.percentage ?? null,
          Boolean(item.percentageVerified),
          text(item.benefits),
          text(item.description),
          text(item.precautions),
          item.sortOrder ?? index,
          item.isKey !== false,
        ],
      )
      if (item.ingredientId) {
        await pgQuery(
          `INSERT INTO product_ingredient ("productId", "ingredientId") VALUES ($1,$2) ON CONFLICT DO NOTHING`,
          [productId, item.ingredientId],
        )
      }
    }
  }

  if (input.usage) {
    const usage = input.usage
    if (usage.expectedResults && !usage.expectedResultsSubstantiated) {
      throw new Error("Expected results can be saved only when marked as substantiated")
    }
    await pgQuery(
      `
        INSERT INTO product_usage (
          "productId", steps, "recommendedQuantity", "applicationArea", "usageTime", "usageFrequency",
          "routineStep", precautions, "storageInstructions", "patchTestInstructions", "expectedResults",
          "expectedResultsSubstantiated", "beforeAfterApproved", "updatedAt"
        ) VALUES ($1,$2::jsonb,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13, now())
        ON CONFLICT ("productId") DO UPDATE SET
          steps = EXCLUDED.steps,
          "recommendedQuantity" = EXCLUDED."recommendedQuantity",
          "applicationArea" = EXCLUDED."applicationArea",
          "usageTime" = EXCLUDED."usageTime",
          "usageFrequency" = EXCLUDED."usageFrequency",
          "routineStep" = EXCLUDED."routineStep",
          precautions = EXCLUDED.precautions,
          "storageInstructions" = EXCLUDED."storageInstructions",
          "patchTestInstructions" = EXCLUDED."patchTestInstructions",
          "expectedResults" = EXCLUDED."expectedResults",
          "expectedResultsSubstantiated" = EXCLUDED."expectedResultsSubstantiated",
          "beforeAfterApproved" = EXCLUDED."beforeAfterApproved",
          "updatedAt" = now()
      `,
      [
        productId,
        JSON.stringify(usage.steps ?? []),
        text(usage.recommendedQuantity),
        text(usage.applicationArea),
        text(usage.usageTime),
        text(usage.usageFrequency),
        text(usage.routineStep),
        text(usage.precautions),
        text(usage.storageInstructions),
        text(usage.patchTestInstructions),
        usage.expectedResultsSubstantiated ? text(usage.expectedResults) : null,
        Boolean(usage.expectedResultsSubstantiated),
        Boolean(usage.beforeAfterApproved),
      ],
    )
  }

  if (input.faqs) {
    await pgQuery(`DELETE FROM product_faq WHERE "productId" = $1`, [productId])
    for (const [index, faq] of input.faqs.entries()) {
      await pgQuery(
        `
          INSERT INTO product_faq (id, "productId", question, answer, "sortOrder", "isPublished", "createdAt", "updatedAt")
          VALUES ($1,$2,$3,$4,$5,$6, now(), now())
        `,
        [randomUUID(), productId, faq.question.trim(), faq.answer.trim(), faq.sortOrder ?? index, Boolean(faq.isPublished)],
      )
    }
  }

  if (input.relations) {
    await pgQuery(`DELETE FROM product_relation WHERE "productId" = $1`, [productId])
    for (const [index, relation] of input.relations.entries()) {
      if (relation.relatedProductId === productId) continue
      await pgQuery(
        `
          INSERT INTO product_relation ("productId", "relatedProductId", "relationType", "sortOrder")
          VALUES ($1,$2,$3,$4)
          ON CONFLICT DO NOTHING
        `,
        [productId, relation.relatedProductId, relation.relationType, relation.sortOrder ?? index],
      )
    }
  }

  if (input.claims) {
    await pgQuery(`DELETE FROM product_claim WHERE "productId" = $1`, [productId])
    for (const claim of input.claims) {
      const approved = Boolean(claim.approved) && Boolean(text(claim.supportingInfo) || text(claim.documentUrl))
      await pgQuery(
        `
          INSERT INTO product_claim (
            id, "productId", "claimKey", label, "supportingInfo", "documentUrl", approved, "approvedById", "approvedAt"
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
        `,
        [
          randomUUID(),
          productId,
          claim.claimKey,
          claim.label,
          text(claim.supportingInfo),
          text(claim.documentUrl),
          approved,
          approved ? actorId ?? null : null,
          approved ? new Date().toISOString() : null,
        ],
      )
    }
  }

  if (input.certifications) {
    await pgQuery(`DELETE FROM product_certification WHERE "productId" = $1`, [productId])
    for (const [index, item] of input.certifications.entries()) {
      await pgQuery(
        `
          INSERT INTO product_certification (id, "productId", name, "documentUrl", "licenceNumber", "sortOrder")
          VALUES ($1,$2,$3,$4,$5,$6)
        `,
        [randomUUID(), productId, item.name.trim(), text(item.documentUrl), text(item.licenceNumber), item.sortOrder ?? index],
      )
    }
  }

  if (input.attributes) await saveProductAttributeValues(productId, input.attributes)
  if (input.masterValueIds) await saveProductMasterAssignments(productId, input.masterValueIds)

  const profile = await getProductManagement(productId)
  if (profile) {
    const productRow = await loadProductRow(productId)
    const completion = computeCompletion({
      name: productRow?.name,
      sku: productRow?.sku,
      slug: productRow?.slug,
      description: productRow?.description,
      thumbnail: productRow?.thumbnail,
      price: Number(productRow?.price ?? 0),
      categoryId: profile.categoryId,
      brandId: profile.brandId,
      shortDescription: profile.shortDescription,
      shelfLife: productRow?.shelfLife,
      manufacturerName: profile.manufacturerName,
      countryOfOrigin: profile.countryOfOrigin,
      netQuantity: profile.netQuantity,
      mediaCount: profile.media.length,
    })
    await pgQuery(`UPDATE "Product" SET "completionScore"=$2 WHERE id=$1`, [productId, completion.completionScore])
    profile.completionScore = completion.completionScore
    profile.missingFields = completion.missingFields
  }
  await ensureOpeningBatchForCatalogStock(productId)
  await syncCatalogAvailability(productId)
  return (await getProductManagement(productId)) ?? profile
}

export const duplicateProduct = async (productId: string, actorId?: string | null) => {
  const product = await loadProductRow(productId)
  if (!product) throw new Error("Product not found")
  const profile = await getProductManagement(productId)
  const suffix = Date.now().toString().slice(-6)
  const newId = randomUUID()
  const newSku = `${product.sku}-COPY-${suffix}`
  const newSlug = `${product.slug}-copy-${suffix}`

  await pgQuery(
    `
      INSERT INTO "Product" (
        id, "sellerId", "brandId", name, slug, description, status, sku, price, "createdAt", "updatedAt",
        "basePrice", "discountPercent", "isActive", "isBestSeller", "isFeatured", "allowReturn",
        "metaDescription", "metaTitle", "salePrice", "shelfLife", "stockStatus", "taxIncluded", thumbnail,
        "totalStock", type, "createdById", "managedById", weight, "amazonLink",
        "shortDescription", "productTypeLabel", "subcategoryId", "isNewArrival", "isTrending",
        "netQuantity", "netQuantityUnit", "shippingWeight", "shippingWeightUnit",
        "manufacturerName", "manufacturerAddress", "countryOfOrigin", "fullIngredientList", "keyBenefits"
      )
      SELECT
        $2, "sellerId", "brandId", name || ' (Copy)', $3, description, 'draft', $4, price, now(), now(),
        "basePrice", "discountPercent", false, false, false, "allowReturn",
        "metaDescription", "metaTitle", "salePrice", "shelfLife", "stockStatus", "taxIncluded", thumbnail,
        "totalStock", type, $5, $5, weight, "amazonLink",
        "shortDescription", "productTypeLabel", "subcategoryId", "isNewArrival", "isTrending",
        "netQuantity", "netQuantityUnit", "shippingWeight", "shippingWeightUnit",
        "manufacturerName", "manufacturerAddress", "countryOfOrigin", "fullIngredientList", "keyBenefits"
      FROM "Product" WHERE id = $1
    `,
    [productId, newId, newSlug, newSku, actorId ?? null],
  )

  const categories = await pgQuery<Array<{ categoryId: string }>>(
    `SELECT "categoryId" FROM "ProductCategory" WHERE "productId" = $1`,
    [productId],
  )
  for (const row of categories) {
    await pgQuery(`INSERT INTO "ProductCategory" ("productId", "categoryId") VALUES ($1,$2) ON CONFLICT DO NOTHING`, [
      newId,
      row.categoryId,
    ])
  }

  if (profile) {
    await saveProductManagement(
      newId,
      {
        ...profile,
        variants: profile.variants.map((variant, index) => ({
          ...variant,
          id: undefined,
          sku: `${variant.sku}-COPY-${suffix}`,
          barcode: null,
          isDefault: index === 0 ? true : Boolean(variant.isDefault) && index === 0,
        })),
        media: profile.media.map((item) => ({ ...item, id: undefined, variantId: null })),
        faqs: profile.faqs,
        relations: profile.relations.map((item) => ({
          relatedProductId: item.relatedProductId,
          relationType: item.relationType,
          sortOrder: item.sortOrder,
        })),
        claims: profile.claims.map((claim) => ({ ...claim, approved: false })),
      },
      actorId,
    )
  }

  return { id: newId, sku: newSku, slug: newSlug }
}

export const bulkUpdateProducts = async (input: {
  ids: string[]
  status?: "draft" | "published" | "archived"
  isActive?: boolean
  isFeatured?: boolean
  isBestSeller?: boolean
  isNewArrival?: boolean
  isTrending?: boolean
  categoryId?: string | null
  brandId?: string | null
}) => {
  const updated: string[] = []
  for (const id of input.ids) {
    const sets: string[] = [`"updatedAt" = now()`]
    const values: unknown[] = [id]
    const add = (column: string, value: unknown) => {
      values.push(value)
      sets.push(`"${column}" = $${values.length}`)
    }
    if (input.status) add("status", input.status)
    if (input.isActive !== undefined) add("isActive", input.isActive)
    if (input.isFeatured !== undefined) add("isFeatured", input.isFeatured)
    if (input.isBestSeller !== undefined) add("isBestSeller", input.isBestSeller)
    if (input.isNewArrival !== undefined) add("isNewArrival", input.isNewArrival)
    if (input.isTrending !== undefined) add("isTrending", input.isTrending)
    if (input.brandId !== undefined) add("brandId", input.brandId)
    await pgQuery(`UPDATE "Product" SET ${sets.join(", ")} WHERE id = $1`, values)
    if (input.categoryId !== undefined) {
      await pgQuery(`DELETE FROM "ProductCategory" WHERE "productId" = $1`, [id])
      if (input.categoryId) {
        await pgQuery(`INSERT INTO "ProductCategory" ("productId", "categoryId") VALUES ($1,$2)`, [id, input.categoryId])
      }
    }
    updated.push(id)
  }
  return { updated }
}

export const exportProductsCsv = async () => {
  const rows = await pgQuery<any[]>(
    `
      SELECT p.id, p.name, p.slug, p.sku, p.status, p.type, p.price, p."basePrice", p."salePrice",
             p."discountPercent", p."totalStock", p."stockStatus", p."shelfLife", p.thumbnail,
             p."isActive", p."isFeatured", p."isBestSeller", p."shortDescription", p."productTypeLabel",
             p."netQuantity", p."shippingWeight", p."completionScore", b.name AS brand,
             (
               SELECT c.name FROM "ProductCategory" pc
               JOIN "Category" c ON c.id = pc."categoryId"
               WHERE pc."productId" = p.id
               LIMIT 1
             ) AS category
      FROM "Product" p
      LEFT JOIN "Brand" b ON b.id = p."brandId"
      ORDER BY p."updatedAt" DESC
    `,
  )
  const headers = [
    "id",
    "name",
    "slug",
    "sku",
    "status",
    "type",
    "price",
    "basePrice",
    "salePrice",
    "discountPercent",
    "totalStock",
    "stockStatus",
    "shelfLife",
    "thumbnail",
    "isActive",
    "isFeatured",
    "isBestSeller",
    "shortDescription",
    "productTypeLabel",
    "netQuantity",
    "shippingWeight",
    "completionScore",
    "brand",
    "category",
  ]
  const escape = (value: unknown) => {
    const raw = value == null ? "" : String(value)
    return /[",\n]/.test(raw) ? `"${raw.replace(/"/g, '""')}"` : raw
  }
  return [headers.join(","), ...rows.map((row) => headers.map((header) => escape(row[header])).join(","))].join("\n")
}

export const listProductCompletion = async (ids: string[]) => {
  if (!ids.length) return [] as Array<{ id: string; completionScore: number; missingFields: string[] }>
  const rows = await pgQuery<any[]>(
    `
      SELECT p.id, p.name, p.sku, p.slug, p.description, p.thumbnail, p.price, p."brandId", p."shortDescription",
             p."shelfLife", p."manufacturerName", p."countryOfOrigin", p."netQuantity", p.weight, p."completionScore",
             (SELECT pc."categoryId" FROM "ProductCategory" pc WHERE pc."productId" = p.id LIMIT 1) AS "categoryId"
      FROM "Product" p
      WHERE p.id = ANY($1::text[])
    `,
    [ids],
  )
  return rows.map((row) => {
    const completion = computeCompletion({
      name: row.name,
      sku: row.sku,
      slug: row.slug,
      description: row.description,
      thumbnail: row.thumbnail,
      price: Number(row.price ?? 0),
      categoryId: row.categoryId,
      brandId: row.brandId,
      shortDescription: row.shortDescription,
      shelfLife: row.shelfLife,
      manufacturerName: row.manufacturerName,
      countryOfOrigin: row.countryOfOrigin,
      netQuantity: row.netQuantity ?? row.weight,
    })
    return { id: row.id, ...completion }
  })
}

export const importProductsFromRows = async (
  rows: Array<Record<string, string>>,
  actorId?: string | null,
) => {
  const errors: Array<{ row: number; sku?: string; message: string }> = []
  const results: Array<{ row: number; sku?: string; success: boolean; productId?: string; message?: string }> = []

  for (const [index, row] of rows.entries()) {
    const rowNumber = index + 2
    const sku = text(row.sku)
    const name = text(row.name)
    const slug = text(row.slug) || (name ? slugify(name) : null)
    try {
      if (!sku || !name || !slug) throw new Error("sku, name and slug are required")
      const price = Number(row.price ?? row.salePrice ?? 0)
      if (!Number.isFinite(price) || price < 0) throw new Error("price must be a valid number")
      const existing = await pgQuery<Array<{ id: string }>>(`SELECT id FROM "Product" WHERE sku = $1 OR slug = $2`, [sku, slug])
      if (existing[0]) throw new Error("SKU or slug already exists")
      const id = randomUUID()
      await pgQuery(
        `
          INSERT INTO "Product" (
            id, name, slug, sku, price, description, status, type, "basePrice", "salePrice", "discountPercent",
            "totalStock", "stockStatus", "shelfLife", thumbnail, "isActive", "createdById", "managedById",
            "createdAt", "updatedAt", "shortDescription", "productTypeLabel", "netQuantity"
          ) VALUES (
            $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$17, now(), now(), $18, $19, $20
          )
        `,
        [
          id,
          name,
          slug,
          sku,
          price,
          text(row.description),
          row.status === "published" || row.status === "archived" ? row.status : "draft",
          row.type === "variant" ? "variant" : "simple",
          num(row.basePrice),
          num(row.salePrice) ?? price,
          num(row.discountPercent),
          Number(row.totalStock ?? 0) || 0,
          Number(row.totalStock ?? 0) > 0 ? "in_stock" : "out_of_stock",
          text(row.shelfLife),
          text(row.thumbnail),
          row.isActive === "false" ? false : true,
          actorId ?? null,
          text(row.shortDescription),
          text(row.productTypeLabel),
          text(row.netQuantity) ?? text(row.weight),
        ],
      )
      results.push({ row: rowNumber, sku, success: true, productId: id })
    } catch (error) {
      const message = error instanceof Error ? error.message : "Import failed"
      errors.push({ row: rowNumber, sku: sku ?? undefined, message })
      results.push({ row: rowNumber, sku: sku ?? undefined, success: false, message })
    }
  }

  return {
    summary: {
      totalRows: rows.length,
      validRows: results.filter((item) => item.success).length,
      invalidRows: errors.length,
    },
    errors,
    results,
  }
}

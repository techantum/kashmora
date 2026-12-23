import { pgQuery } from "@/src/server/db/pg"
import { normalizeMediaUrl } from "@/lib/storefront-products"
import { displayPackSize } from "@/lib/product-display"
import {
  emptyPdpData,
  parseVariantAttributes,
  text,
  type ProductPdpData,
} from "@/lib/product-pdp"
import { listPublishedBeforeAfter } from "@/src/server/modules/reviews/before-after.service"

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

const mediaUrl = (value: unknown) => normalizeMediaUrl(text(value)) ?? ""

export const attachStorefrontPdp = async <T extends Record<string, any>>(product: T): Promise<T & { pdp: ProductPdpData }> => {
  const productId = text(product.id)
  if (!productId) return { ...product, pdp: emptyPdpData() }

  const [
    extraRows,
    brandRows,
    categoryRows,
    attributeRows,
    masterRows,
    ingredientRows,
    usageRows,
    faqRows,
    relationRows,
    claimRows,
    certificationRows,
    imageRows,
    reviewRows,
    offerRows,
    beforeAfterRows,
  ] = await Promise.all([
    pgQuery<any[]>(`SELECT * FROM "Product" WHERE id = $1`, [productId]).catch(() => []),
    pgQuery<any[]>(
      `SELECT b.id, b.name, b.slug FROM "Product" p JOIN "Brand" b ON b.id = p."brandId" WHERE p.id = $1`,
      [productId],
    ).catch(() => []),
    pgQuery<any[]>(
      `
        SELECT c.name, c.slug
        FROM "ProductCategory" pc
        JOIN "Category" c ON c.id = pc."categoryId"
        WHERE pc."productId" = $1
        ORDER BY c.name
      `,
      [productId],
    ).catch(() => []),
    pgQuery<any[]>(
      `
        SELECT a.code, a.name, pav.value
        FROM "ProductAttributeValue" pav
        JOIN "AttributeDef" a ON a.id = pav."attributeId"
        WHERE pav."productId" = $1 AND COALESCE(a."showOnDetails", true) = true
      `,
      [productId],
    ).catch(() => []),
    pgQuery<any[]>(
      `
        SELECT mg.key AS "groupKey", mv.label, mv.value
        FROM product_master_assignment pma
        JOIN master_values mv ON mv.id = pma."masterValueId"
        JOIN master_groups mg ON mg.id = mv.group_id
        WHERE pma."productId" = $1
      `,
      [productId],
    ).catch(() => []),
    pgQuery<any[]>(
      `
        SELECT d.*, i.slug, i.image, i."isPublished"
        FROM product_ingredient_detail d
        LEFT JOIN ingredient i ON i.id = d."ingredientId"
        WHERE d."productId" = $1
        ORDER BY d."sortOrder" ASC, d.name ASC
      `,
      [productId],
    ).catch(() => []),
    pgQuery<any[]>(`SELECT * FROM product_usage WHERE "productId" = $1`, [productId]).catch(() => []),
    pgQuery<any[]>(
      `SELECT question, answer FROM product_faq WHERE "productId" = $1 AND "isPublished" = true ORDER BY "sortOrder" ASC`,
      [productId],
    ).catch(() => []),
    pgQuery<any[]>(
      `
        SELECT r."relationType", p.id, p.slug, p.name
        FROM product_relation r
        JOIN "Product" p ON p.id = r."relatedProductId"
        WHERE r."productId" = $1 AND p.status = 'published' AND p."isActive" = true
        ORDER BY r."relationType", r."sortOrder"
      `,
      [productId],
    ).catch(() => []),
    pgQuery<any[]>(
      `SELECT "claimKey", label FROM product_claim WHERE "productId" = $1 AND approved = true ORDER BY label`,
      [productId],
    ).catch(() => []),
    pgQuery<any[]>(
      `SELECT name, "licenceNumber", "documentUrl" FROM product_certification WHERE "productId" = $1 ORDER BY "sortOrder" ASC`,
      [productId],
    ).catch(() => []),
    pgQuery<any[]>(
      `SELECT * FROM "ProductImage" WHERE "productId" = $1 ORDER BY position ASC`,
      [productId],
    ).catch(() => []),
    pgQuery<any[]>(
      `SELECT AVG(rating)::float AS rating, COUNT(*)::int AS "reviewCount" FROM "ProductReview" WHERE "productId" = $1 AND status = 'published'`,
      [productId],
    ).catch(() => []),
    pgQuery<any[]>(
      `
        SELECT DISTINCT pr.name, pr.kind
        FROM "PromotionProduct" pp
        JOIN "Promotion" pr ON pr.id = pp."promotionId"
        WHERE pp."productId" = $1
          AND pr.active = true
          AND (pr."startsAt" IS NULL OR pr."startsAt" <= now())
          AND (pr."endsAt" IS NULL OR pr."endsAt" >= now())
      `,
      [productId],
    ).catch(() => []),
    listPublishedBeforeAfter(productId),
  ])

  const extra = extraRows[0] ?? {}
  const usageRow = usageRows[0]
  const media = (imageRows.length ? imageRows : product.images ?? []).map((image: any, index: number) => ({
    url: mediaUrl(image.url),
    alt: text(image.alt) || null,
    caption: text(image.caption) || null,
    role: text(image.role) || (index === 0 ? "front" : "gallery"),
    mediaType: image.mediaType === "video" ? "video" as const : "image" as const,
    thumbnailUrl: mediaUrl(image.thumbnailUrl) || null,
    variantId: text(image.variantId) || null,
  })).filter((item: { url: string }) => item.url)

  const variants = Array.isArray(product.variants)
    ? product.variants.map((variant: any) => {
      const attributes = parseVariantAttributes(variant.attributes)
      const netQuantity = text(variant.netQuantity) || text(variant.weight) || null
      const netQuantityUnit = text(variant.netQuantityUnit) || text(variant.measurementUnit) || null
      return {
        ...variant,
        attributes,
        netQuantity,
        netQuantityUnit,
        unitPrice: variant.unitPrice == null ? null : Number(variant.unitPrice),
        weight: displayPackSize([netQuantity, netQuantityUnit].filter(Boolean).join(" ")) || variant.weight,
        images: media.filter((item: { variantId: string | null }) => item.variantId === variant.id),
      }
    })
    : []

  const pdp: ProductPdpData = {
    brandName: text(brandRows[0]?.name) || text(product.brand?.name) || null,
    brandSlug: text(brandRows[0]?.slug) || null,
    shortDescription: text(extra.shortDescription) || null,
    productTypeLabel: text(extra.productTypeLabel) || null,
    netQuantity: text(extra.netQuantity) || text(extra.weight) || text(product.weight) || null,
    netQuantityUnit: text(extra.netQuantityUnit) || null,
    taxIncluded: extra.taxIncluded !== false && product.taxIncluded !== false,
    allowReturn: extra.allowReturn !== false && product.allowReturn !== false,
    deliveryRestrictions: text(extra.deliveryRestrictions) || null,
    manufacturerName: text(extra.manufacturerName) || null,
    manufacturerAddress: text(extra.manufacturerAddress) || null,
    marketerName: text(extra.marketerName) || null,
    marketerAddress: text(extra.marketerAddress) || null,
    importerName: text(extra.importerName) || null,
    importerAddress: text(extra.importerAddress) || null,
    countryOfOrigin: text(extra.countryOfOrigin) || null,
    customerCareEmail: text(extra.customerCareEmail) || null,
    customerCarePhone: text(extra.customerCarePhone) || null,
    periodAfterOpening: text(extra.periodAfterOpening) || null,
    licenceInfo: text(extra.licenceInfo) || null,
    authenticityDetails: text(extra.authenticityDetails) || null,
    fullIngredientList: text(extra.fullIngredientList) || null,
    keyBenefits: text(extra.keyBenefits) || null,
    categoryNames: categoryRows.map((row) => text(row.name)).filter(Boolean),
    attributes: attributeRows
      .map((row) => ({ code: text(row.code), name: text(row.name), value: text(row.value) }))
      .filter((row) => row.code && row.value),
    masters: masterRows
      .map((row) => ({ groupKey: text(row.groupKey), label: text(row.label), value: text(row.value) }))
      .filter((row) => row.label),
    media,
    ingredients: ingredientRows
      .map((row) => ({
        name: text(row.name),
        benefits: text(row.benefits) || null,
        image: mediaUrl(row.image) || null,
        slug: row.isPublished ? text(row.slug) || null : null,
        isKey: row.isKey !== false,
        variantId: text(row.variantId) || null,
        percentage: row.percentage == null ? null : Number(row.percentage),
        percentageVerified: Boolean(row.percentageVerified),
      }))
      .filter((row) => row.name),
    usage: usageRow
      ? {
        steps: json(usageRow.steps, []).filter((step: any) => text(step?.instruction) || text(step?.title)),
        recommendedQuantity: text(usageRow.recommendedQuantity) || null,
        applicationArea: text(usageRow.applicationArea) || null,
        usageTime: text(usageRow.usageTime) || null,
        usageFrequency: text(usageRow.usageFrequency) || null,
        routineStep: text(usageRow.routineStep) || null,
        precautions: text(usageRow.precautions) || null,
        storageInstructions: text(usageRow.storageInstructions) || null,
        patchTestInstructions: text(usageRow.patchTestInstructions) || null,
        expectedResults: usageRow.expectedResultsSubstantiated ? text(usageRow.expectedResults) || null : null,
        expectedResultsSubstantiated: Boolean(usageRow.expectedResultsSubstantiated),
        beforeAfterApproved: Boolean(usageRow.beforeAfterApproved),
      }
      : { steps: [] },
    faqs: faqRows
      .map((row) => ({ question: text(row.question), answer: text(row.answer) }))
      .filter((row) => row.question && row.answer),
    claims: claimRows
      .map((row) => ({ key: text(row.claimKey), label: text(row.label) }))
      .filter((row) => row.label),
    certifications: certificationRows
      .map((row) => ({
        name: text(row.name),
        licenceNumber: text(row.licenceNumber) || null,
        documentUrl: mediaUrl(row.documentUrl) || text(row.documentUrl) || null,
      }))
      .filter((row) => row.name),
    relations: relationRows
      .map((row) => ({
        id: text(row.id),
        slug: text(row.slug),
        name: text(row.name),
        relationType: text(row.relationType),
      }))
      .filter((row) => row.slug),
    offers: [
      ...(text(product.saleName) ? [{ name: text(product.saleName), kind: product.promotion?.kind ?? null }] : []),
      ...offerRows.map((row) => ({ name: text(row.name), kind: text(row.kind) || null })),
    ].filter((row, index, list) => row.name && list.findIndex((item) => item.name === row.name) === index),
    rating: reviewRows[0]?.reviewCount ? Number(reviewRows[0].rating) : null,
    reviewCount: Number(reviewRows[0]?.reviewCount ?? 0),
    beforeAfterResults: beforeAfterRows.map((row: { id: string; beforeImage: string; afterImage: string; usageDuration?: string | null; description?: string | null; supportingInfo?: string | null }) => ({
      id: row.id,
      beforeImage: mediaUrl(row.beforeImage) || row.beforeImage,
      afterImage: mediaUrl(row.afterImage) || row.afterImage,
      usageDuration: row.usageDuration,
      description: row.description,
      supportingInfo: row.supportingInfo,
    })),
  }

  return {
    ...product,
    shortDescription: pdp.shortDescription,
    brand: brandRows[0] ?? product.brand ?? null,
    netQuantity: pdp.netQuantity,
    netQuantityUnit: pdp.netQuantityUnit,
    taxIncluded: pdp.taxIncluded,
    allowReturn: pdp.allowReturn,
    variants,
    images: media.length ? media.map((item) => ({ url: item.url, role: item.role, variantId: item.variantId, mediaType: item.mediaType })) : product.images,
    pdp,
  }
}

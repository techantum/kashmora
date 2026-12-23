"use client"

import Link from "next/link"
import { useCallback, useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { authedFetch, authedPatch, authedPost, authedPut } from "@/lib/dashboard-fetch"
import { uploadAdminImages } from "@/lib/admin-upload"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsContent } from "@/components/ui/tabs"
import { AdminSecondaryLayout } from "@/components/dashboard/AdminSecondaryLayout"
import { RichTextEditor } from "@/components/dashboard/RichTextEditor"
import {
  CLAIM_BADGES,
  FORM_SECTIONS,
  MEDIA_ROLE_OPTIONS,
  RELATION_OPTIONS,
  categoryIsTool,
  categoryNeedsIngredients,
  combinationKey,
  emptyVariant,
  slugifyName,
  type AttributeField,
  type BrandOption,
  type CategoryOption,
  type CertificationDraft,
  type ClaimDraft,
  type CollectionOption,
  type FaqDraft,
  type IngredientDraft,
  type IngredientOption,
  type MasterGroup,
  type MediaDraft,
  type TagOption,
  type UsageStepDraft,
  type VariantDraft,
} from "./types"

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"]
const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"]
const MAX_IMAGE_BYTES = 8 * 1024 * 1024
const MAX_VIDEO_BYTES = 32 * 1024 * 1024

const Field = ({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) => (
  <div className="space-y-2">
    <Label className="text-xs font-semibold uppercase text-foreground">
      {label}
      {required ? <span className="ml-1 text-red-500">*</span> : null}
    </Label>
    {children}
  </div>
)

const toNum = (value: string) => {
  const trimmed = value.trim()
  if (!trimmed) return null
  const parsed = Number(trimmed)
  return Number.isFinite(parsed) ? parsed : null
}

export function ProductManagementForm({ mode, productId }: { mode: "add" | "edit"; productId?: string }) {
  const router = useRouter()
  const [section, setSection] = useState<(typeof FORM_SECTIONS)[number]["id"]>("basic")
  const [loading, setLoading] = useState(mode === "edit")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")

  const [categories, setCategories] = useState<CategoryOption[]>([])
  const [brands, setBrands] = useState<BrandOption[]>([])
  const [tags, setTags] = useState<TagOption[]>([])
  const [collections, setCollections] = useState<CollectionOption[]>([])
  const [ingredientsCatalog, setIngredientsCatalog] = useState<IngredientOption[]>([])
  const [masters, setMasters] = useState<MasterGroup[]>([])
  const [catalogProducts, setCatalogProducts] = useState<Array<{ id: string; name: string; sku: string }>>([])
  const [attributes, setAttributes] = useState<AttributeField[]>([])
  const [attributeValues, setAttributeValues] = useState<Record<string, string>>({})
  const [masterValueIds, setMasterValueIds] = useState<string[]>([])

  const [name, setName] = useState("")
  const [slug, setSlug] = useState("")
  const [sku, setSku] = useState("")
  const [brandId, setBrandId] = useState("")
  const [productTypeLabel, setProductTypeLabel] = useState("")
  const [categoryId, setCategoryId] = useState("")
  const [subcategoryId, setSubcategoryId] = useState("")
  const [additionalCategoryIds, setAdditionalCategoryIds] = useState<string[]>([])
  const [collectionIds, setCollectionIds] = useState<string[]>([])
  const [newCollection, setNewCollection] = useState("")
  const [shortDescription, setShortDescription] = useState("")
  const [description, setDescription] = useState("")
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([])
  const [isFeatured, setIsFeatured] = useState(false)
  const [isBestSeller, setIsBestSeller] = useState(false)
  const [isNewArrival, setIsNewArrival] = useState(false)
  const [isTrending, setIsTrending] = useState(false)
  const [status, setStatus] = useState<"draft" | "published" | "archived">("draft")
  const [isActive, setIsActive] = useState(true)
  const [allowReturn, setAllowReturn] = useState(true)
  const [hasVariants, setHasVariants] = useState(false)
  const [price, setPrice] = useState("")
  const [basePrice, setBasePrice] = useState("")
  const [discountPercent, setDiscountPercent] = useState("")
  const [costPrice, setCostPrice] = useState("")
  const [taxIncluded, setTaxIncluded] = useState(true)
  const [shelfLife, setShelfLife] = useState("")
  const [variants, setVariants] = useState<VariantDraft[]>([emptyVariant()])
  const [media, setMedia] = useState<MediaDraft[]>([])
  const [ingredients, setIngredients] = useState<IngredientDraft[]>([])
  const [fullIngredientList, setFullIngredientList] = useState("")
  const [keyBenefits, setKeyBenefits] = useState("")
  const [usageSteps, setUsageSteps] = useState<UsageStepDraft[]>([{ title: "", instruction: "", imageUrl: "", videoUrl: "" }])
  const [recommendedQuantity, setRecommendedQuantity] = useState("")
  const [applicationArea, setApplicationArea] = useState("")
  const [usageTime, setUsageTime] = useState("")
  const [usageFrequency, setUsageFrequency] = useState("")
  const [routineStep, setRoutineStep] = useState("")
  const [precautions, setPrecautions] = useState("")
  const [storageInstructions, setStorageInstructions] = useState("")
  const [patchTestInstructions, setPatchTestInstructions] = useState("")
  const [expectedResults, setExpectedResults] = useState("")
  const [expectedResultsSubstantiated, setExpectedResultsSubstantiated] = useState(false)
  const [beforeAfterApproved, setBeforeAfterApproved] = useState(false)
  const [netQuantity, setNetQuantity] = useState("")
  const [netQuantityUnit, setNetQuantityUnit] = useState("ml")
  const [shippingWeight, setShippingWeight] = useState("")
  const [shippingWeightUnit, setShippingWeightUnit] = useState("g")
  const [lengthCm, setLengthCm] = useState("")
  const [widthCm, setWidthCm] = useState("")
  const [heightCm, setHeightCm] = useState("")
  const [totalStock, setTotalStock] = useState("0")
  const [stockStatus, setStockStatus] = useState<"in_stock" | "out_of_stock">("in_stock")
  const [lowStockThreshold, setLowStockThreshold] = useState("")
  const [trackInventory, setTrackInventory] = useState(true)
  const [deliveryRestrictions, setDeliveryRestrictions] = useState("")
  const [manufacturerName, setManufacturerName] = useState("")
  const [manufacturerAddress, setManufacturerAddress] = useState("")
  const [marketerName, setMarketerName] = useState("")
  const [marketerAddress, setMarketerAddress] = useState("")
  const [importerName, setImporterName] = useState("")
  const [importerAddress, setImporterAddress] = useState("")
  const [countryOfOrigin, setCountryOfOrigin] = useState("")
  const [customerCareEmail, setCustomerCareEmail] = useState("")
  const [customerCarePhone, setCustomerCarePhone] = useState("")
  const [periodAfterOpening, setPeriodAfterOpening] = useState("")
  const [licenceInfo, setLicenceInfo] = useState("")
  const [authenticityDetails, setAuthenticityDetails] = useState("")
  const [approvedClaims, setApprovedClaims] = useState("")
  const [claims, setClaims] = useState<ClaimDraft[]>(CLAIM_BADGES.map((badge) => ({ claimKey: badge.key, label: badge.label, supportingInfo: "", documentUrl: "", approved: false })))
  const [certifications, setCertifications] = useState<CertificationDraft[]>([])
  const [faqs, setFaqs] = useState<FaqDraft[]>([])
  const [relations, setRelations] = useState<Record<string, string[]>>({
    related: [],
    frequently_bought_together: [],
    complementary: [],
    alternative: [],
    complete_routine: [],
  })
  const [metaTitle, setMetaTitle] = useState("")
  const [metaDescription, setMetaDescription] = useState("")
  const [canonicalUrl, setCanonicalUrl] = useState("")
  const [socialImage, setSocialImage] = useState("")
  const [scheduledPublishAt, setScheduledPublishAt] = useState("")
  const [amazonLink, setAmazonLink] = useState("")
  const [existingSections, setExistingSections] = useState<Array<{ id?: string; title: string; description: string; sortOrder: number; isActive: boolean }>>([])
  const [existingFeatures, setExistingFeatures] = useState<Array<{ title: string; icon?: string | null }>>([])
  const [completionScore, setCompletionScore] = useState(0)
  const [missingFields, setMissingFields] = useState<string[]>([])
  const [dragIndex, setDragIndex] = useState<number | null>(null)

  const parentCategories = categories.filter((item) => !item.parentId)
  const childCategories = categories.filter((item) => item.parentId && (!categoryId || item.parentId === categoryId))
  const attributeCodes = attributes.map((item) => item.code)
  const showIngredients = !categoryId || categoryNeedsIngredients(attributeCodes) || !categoryIsTool(attributeCodes)
  const selectedMasters = masters.flatMap((group) => group.values.map((value) => ({ ...value, groupKey: group.key })))

  const loadLookups = useCallback(async () => {
    const [cats, brandRows, tagRows, collectionRows, ingredientRows, masterRes, productRows] = await Promise.all([
      authedFetch<CategoryOption[]>("/api/v1/categories").catch(() => []),
      authedFetch<BrandOption[]>("/api/v1/brands").catch(() => []),
      authedFetch<TagOption[]>("/api/v1/tags").catch(() => []),
      authedFetch<CollectionOption[]>("/api/v1/collections").catch(() => []),
      authedFetch<IngredientOption[]>("/api/v1/ingredients").catch(() => []),
      fetch("/api/v1/master/all?activeOnly=true").then((res) => res.json()).catch(() => ({ data: [] })),
      authedFetch<{ items: Array<{ id: string; name: string; sku: string }> }>("/api/v1/products?page=1&limit=100").catch(() => ({ items: [] })),
    ])
    setCategories(cats.filter((item) => item.id))
    setBrands(brandRows)
    setTags(tagRows.filter((item) => item.isActive !== false))
    setCollections(collectionRows)
    setIngredientsCatalog(ingredientRows)
    setMasters(Array.isArray(masterRes.data) ? masterRes.data : [])
    setCatalogProducts((productRows.items ?? []).filter((item) => item.id !== productId))
  }, [productId])

  const loadProduct = useCallback(async () => {
    if (!productId) return
    setLoading(true)
    try {
      const [product, profile] = await Promise.all([
        authedFetch<any>(`/api/v1/products/${productId}`),
        authedFetch<any>(`/api/v1/products/${productId}/management`),
      ])
      const row = product.name ? product : product.product ?? product
      setName(row.name ?? "")
      setSlug(row.slug ?? "")
      setSku(row.sku ?? "")
      setDescription(row.description ?? "")
      setStatus(row.status ?? "draft")
      setIsActive(row.isActive !== false)
      setAllowReturn(row.allowReturn !== false)
      setIsFeatured(Boolean(row.isFeatured))
      setIsBestSeller(Boolean(row.isBestSeller))
      setHasVariants(row.type === "variant")
      setPrice(String(row.price ?? ""))
      setBasePrice(row.basePrice != null ? String(row.basePrice) : "")
      setDiscountPercent(row.discountPercent != null ? String(row.discountPercent) : "")
      setTaxIncluded(row.taxIncluded !== false)
      setShelfLife(row.shelfLife ?? "")
      setTotalStock(String(row.totalStock ?? 0))
      setStockStatus(row.stockStatus ?? "in_stock")
      setMetaTitle(row.metaTitle ?? "")
      setMetaDescription(row.metaDescription ?? "")
      setAmazonLink(row.amazonLink ?? "")
      setSelectedTagIds((row.tags ?? []).map((item: any) => item.tag?.id).filter(Boolean))
      setExistingSections(row.sections ?? [])
      setExistingFeatures(row.features ?? [])
      setBrandId(profile.brandId ?? row.brandId ?? "")
      setProductTypeLabel(profile.productTypeLabel ?? "")
      setCategoryId(profile.categoryId ?? row.categories?.[0]?.categoryId ?? "")
      setSubcategoryId(profile.subcategoryId ?? "")
      setAdditionalCategoryIds(profile.additionalCategoryIds ?? [])
      setCollectionIds(profile.collectionIds ?? [])
      setShortDescription(profile.shortDescription ?? "")
      setIsNewArrival(Boolean(profile.isNewArrival))
      setIsTrending(Boolean(profile.isTrending))
      setNetQuantity(profile.netQuantity ?? row.weight ?? "")
      setNetQuantityUnit(profile.netQuantityUnit ?? "ml")
      setShippingWeight(profile.shippingWeight ?? "")
      setShippingWeightUnit(profile.shippingWeightUnit ?? "g")
      setLengthCm(profile.lengthCm != null ? String(profile.lengthCm) : "")
      setWidthCm(profile.widthCm != null ? String(profile.widthCm) : "")
      setHeightCm(profile.heightCm != null ? String(profile.heightCm) : "")
      setLowStockThreshold(profile.lowStockThreshold != null ? String(profile.lowStockThreshold) : "")
      setTrackInventory(profile.trackInventory !== false)
      setDeliveryRestrictions(profile.deliveryRestrictions ?? "")
      setManufacturerName(profile.manufacturerName ?? "")
      setManufacturerAddress(profile.manufacturerAddress ?? "")
      setMarketerName(profile.marketerName ?? "")
      setMarketerAddress(profile.marketerAddress ?? "")
      setImporterName(profile.importerName ?? "")
      setImporterAddress(profile.importerAddress ?? "")
      setCountryOfOrigin(profile.countryOfOrigin ?? "")
      setCustomerCareEmail(profile.customerCareEmail ?? "")
      setCustomerCarePhone(profile.customerCarePhone ?? "")
      setPeriodAfterOpening(profile.periodAfterOpening ?? "")
      setLicenceInfo(profile.licenceInfo ?? "")
      setAuthenticityDetails(profile.authenticityDetails ?? "")
      setApprovedClaims(profile.approvedClaims ?? "")
      setCostPrice(profile.costPrice != null ? String(profile.costPrice) : "")
      setFullIngredientList(profile.fullIngredientList ?? "")
      setKeyBenefits(profile.keyBenefits ?? "")
      setCanonicalUrl(profile.canonicalUrl ?? "")
      setSocialImage(profile.socialImage ?? "")
      setScheduledPublishAt(profile.scheduledPublishAt ? String(profile.scheduledPublishAt).slice(0, 16) : "")
      setCompletionScore(profile.completionScore ?? 0)
      setMissingFields(profile.missingFields ?? [])
      setAttributeValues(Object.fromEntries((profile.attributes ?? []).map((item: any) => [item.attributeId, item.value ?? ""])))
      setMasterValueIds(profile.masterValueIds ?? [])
      setMedia(
        (profile.media ?? []).map((item: any, index: number) => ({
          id: item.id,
          url: item.url,
          alt: item.alt ?? "",
          caption: item.caption ?? "",
          role: item.role ?? "gallery",
          position: item.position ?? index,
          isPrimary: Boolean(item.isPrimary),
          variantSku: item.variantSku ?? "",
          mediaType: item.mediaType === "video" ? "video" : "image",
          thumbnailUrl: item.thumbnailUrl ?? "",
        })),
      )
      const loadedVariants = (profile.variants?.length ? profile.variants : row.variants ?? []).map((item: any, index: number) => ({
        ...emptyVariant(item.sku ?? ""),
        id: item.id,
        name: item.name ?? "",
        sku: item.sku ?? "",
        barcode: item.barcode ?? "",
        price: String(item.price ?? ""),
        mrp: item.mrp != null ? String(item.mrp) : "",
        discountPercent: item.discountPercent != null ? String(item.discountPercent) : "",
        costPrice: item.costPrice != null ? String(item.costPrice) : "",
        taxClass: item.taxConfig?.taxClass ?? "",
        stock: String(item.stock ?? 0),
        isDefault: Boolean(item.isDefault) || index === 0,
        status: item.status ?? "active",
        netQuantity: item.netQuantity ?? item.weight ?? "",
        netQuantityUnit: item.netQuantityUnit ?? "ml",
        measurementUnit: item.measurementUnit ?? "",
        shippingWeight: item.shippingWeight ?? "",
        shippingWeightUnit: item.shippingWeightUnit ?? "g",
        lengthCm: item.lengthCm != null ? String(item.lengthCm) : "",
        widthCm: item.widthCm != null ? String(item.widthCm) : "",
        heightCm: item.heightCm != null ? String(item.heightCm) : "",
        lowStockThreshold: item.lowStockThreshold != null ? String(item.lowStockThreshold) : "",
        trackInventory: item.trackInventory !== false,
        size: item.attributes?.size ?? "",
        volume: item.attributes?.volume ?? "",
        weight: item.attributes?.weight ?? item.weight ?? "",
        shade: item.attributes?.shade ?? "",
        colour: item.attributes?.colour ?? "",
        undertone: item.attributes?.undertone ?? "",
        fragrance: item.attributes?.fragrance ?? "",
        packSize: item.attributes?.packSize ?? "",
        material: item.attributes?.material ?? "",
        customAttributes: (item.attributes?.custom ?? []).map((entry: any) => `${entry.key}:${entry.value}`).join(", "),
      }))
      setVariants(loadedVariants.length ? loadedVariants : [emptyVariant(row.sku ?? "")])
      if (row.type === "variant") setHasVariants(true)
      setIngredients(
        (profile.ingredients ?? []).map((item: any) => ({
          ingredientId: item.ingredientId ?? "",
          name: item.name ?? "",
          percentage: item.percentage != null ? String(item.percentage) : "",
          percentageVerified: Boolean(item.percentageVerified),
          benefits: item.benefits ?? "",
          description: item.description ?? "",
          precautions: item.precautions ?? "",
          variantSku: item.variantSku ?? "",
          isKey: item.isKey !== false,
        })),
      )
      setUsageSteps(profile.usage?.steps?.length ? profile.usage.steps.map((step: any) => ({
        title: step.title ?? "",
        instruction: step.instruction ?? "",
        imageUrl: step.imageUrl ?? "",
        videoUrl: step.videoUrl ?? "",
      })) : [{ title: "", instruction: "", imageUrl: "", videoUrl: "" }])
      setRecommendedQuantity(profile.usage?.recommendedQuantity ?? "")
      setApplicationArea(profile.usage?.applicationArea ?? "")
      setUsageTime(profile.usage?.usageTime ?? "")
      setUsageFrequency(profile.usage?.usageFrequency ?? "")
      setRoutineStep(profile.usage?.routineStep ?? "")
      setPrecautions(profile.usage?.precautions ?? "")
      setStorageInstructions(profile.usage?.storageInstructions ?? "")
      setPatchTestInstructions(profile.usage?.patchTestInstructions ?? "")
      setExpectedResults(profile.usage?.expectedResults ?? "")
      setExpectedResultsSubstantiated(Boolean(profile.usage?.expectedResultsSubstantiated))
      setBeforeAfterApproved(Boolean(profile.usage?.beforeAfterApproved))
      setFaqs((profile.faqs ?? []).map((item: any) => ({ question: item.question, answer: item.answer, isPublished: Boolean(item.isPublished) })))
      setClaims(
        CLAIM_BADGES.map((badge) => {
          const existing = (profile.claims ?? []).find((item: any) => item.claimKey === badge.key)
          return {
            claimKey: badge.key,
            label: badge.label,
            supportingInfo: existing?.supportingInfo ?? "",
            documentUrl: existing?.documentUrl ?? "",
            approved: Boolean(existing?.approved),
          }
        }),
      )
      setCertifications((profile.certifications ?? []).map((item: any) => ({
        name: item.name ?? "",
        documentUrl: item.documentUrl ?? "",
        licenceNumber: item.licenceNumber ?? "",
      })))
      const nextRelations: Record<string, string[]> = {
        related: [],
        frequently_bought_together: [],
        complementary: [],
        alternative: [],
        complete_routine: [],
      }
      for (const item of profile.relations ?? []) {
        nextRelations[item.relationType] = [...(nextRelations[item.relationType] ?? []), item.relatedProductId]
      }
      setRelations(nextRelations)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load product")
    } finally {
      setLoading(false)
    }
  }, [productId])

  useEffect(() => {
    void loadLookups()
  }, [loadLookups])

  useEffect(() => {
    if (mode === "edit") void loadProduct()
  }, [loadProduct, mode])

  useEffect(() => {
    const ids = [categoryId, subcategoryId].filter(Boolean)
    if (!ids.length) {
      setAttributes([])
      return
    }
    fetch(`/api/v1/attributes?${ids.map((id) => `categoryId=${encodeURIComponent(id)}`).join("&")}`)
      .then((res) => res.json())
      .then((res) => setAttributes(Array.isArray(res.data) ? res.data : []))
      .catch(() => setAttributes([]))
  }, [categoryId, subcategoryId])

  const salePrice = useMemo(() => {
    const mrp = Number(basePrice || 0)
    const discount = Number(discountPercent || 0)
    if (!mrp) return price
    const next = mrp - (mrp * discount) / 100
    return next > 0 ? next.toFixed(2) : mrp.toFixed(2)
  }, [basePrice, discountPercent, price])

  const addMediaFiles = async (files: FileList | File[], role = "gallery") => {
    const list = Array.from(files)
    for (const file of list) {
      const isVideo = VIDEO_TYPES.includes(file.type) || file.type.startsWith("video/")
      const isImage = IMAGE_TYPES.includes(file.type)
      if (!isVideo && !isImage) throw new Error(`${file.name} is not a supported image or video`)
      if (isImage && file.size > MAX_IMAGE_BYTES) throw new Error(`${file.name} exceeds the 8 MB image limit`)
      if (isVideo && file.size > MAX_VIDEO_BYTES) throw new Error(`${file.name} exceeds the 32 MB video limit`)
    }
    const urls = await uploadAdminImages(list, "products/media")
    setMedia((current) => [
      ...current,
      ...urls.map((url, index) => ({
        url,
        alt: name || "",
        caption: "",
        role: list[index]?.type.startsWith("video/") ? "application_video" : role,
        position: current.length + index,
        isPrimary: current.length === 0 && index === 0,
        variantSku: "",
        mediaType: list[index]?.type.startsWith("video/") ? "video" as const : "image" as const,
        thumbnailUrl: "",
      })),
    ])
  }

  const validate = (publish: boolean) => {
    if (!name.trim() || !slug.trim() || !sku.trim()) return "Name, slug and SKU are required"
    if (hasVariants) {
      if (!variants.length) return "Add at least one variant"
      const skuSet = new Set<string>()
      const comboSet = new Set<string>()
      for (const variant of variants) {
        if (!variant.sku.trim() || !variant.name.trim()) return "Each variant needs a name and SKU"
        if (skuSet.has(variant.sku.trim().toLowerCase())) return "Variant SKUs must be unique"
        skuSet.add(variant.sku.trim().toLowerCase())
        const combo = combinationKey(variant)
        if (comboSet.has(combo)) return "Duplicate variant combinations are not allowed"
        comboSet.add(combo)
        if (publish && Number(variant.price) <= 0) return "Each variant needs a selling price greater than 0"
      }
      if (variants.filter((item) => item.isDefault).length !== 1) return "Select exactly one default variant"
    } else if (publish && Number(salePrice || price) <= 0) {
      return "Selling price must be greater than 0 to publish"
    }
    if (publish) {
      if (!description.trim()) return "Detailed description is required to publish"
      if (!shelfLife.trim()) return "Shelf life is required to publish"
      if (!media.some((item) => item.isPrimary) && !media[0]) return "A primary product image is required to publish"
      const unapproved = claims.filter((claim) => (claim.supportingInfo || claim.documentUrl) && !claim.approved)
      if (unapproved.length) return "Approve claims only after supporting information is reviewed, or leave them unpublished"
    }
    for (const claim of claims) {
      if (claim.approved && !claim.supportingInfo.trim() && !claim.documentUrl.trim()) {
        return `${claim.label} needs supporting information before approval`
      }
    }
    return null
  }

  const save = async (nextStatus = status) => {
    const publish = nextStatus === "published"
    const validationError = validate(publish)
    if (validationError) {
      setError(validationError)
      return
    }
    setSaving(true)
    setError("")
    setNotice("")
    try {
      const primary = media.find((item) => item.isPrimary) ?? media[0]
      const coreVariants = hasVariants
        ? variants.map((variant) => ({
            id: variant.id,
            name: variant.name.trim(),
            sku: variant.sku.trim(),
            price: Number(variant.price || 0),
            mrp: toNum(variant.mrp),
            discountPercent: toNum(variant.discountPercent),
            stock: Math.max(0, Number(variant.stock || 0)),
            isDefault: variant.isDefault,
            weight: variant.netQuantity || variant.weight || null,
          }))
        : []
      const defaultVariant = coreVariants.find((item) => item.isDefault) ?? coreVariants[0]
      const payload = {
        name: name.trim(),
        slug: slug.trim(),
        sku: hasVariants ? defaultVariant?.sku ?? sku.trim() : sku.trim(),
        description: description.trim() || undefined,
        status: nextStatus,
        type: hasVariants ? "variant" : "simple",
        price: hasVariants ? Number(defaultVariant?.price ?? 0) : Number(salePrice || price || 0),
        variants: coreVariants,
        basePrice: hasVariants ? defaultVariant?.mrp ?? toNum(basePrice) : toNum(basePrice),
        salePrice: hasVariants ? Number(defaultVariant?.price ?? 0) : Number(salePrice || price || 0),
        discountPercent: hasVariants ? defaultVariant?.discountPercent ?? toNum(discountPercent) : toNum(discountPercent),
        weight: netQuantity ? `${netQuantity}${netQuantityUnit}` : null,
        stockStatus: hasVariants
          ? variants.reduce((sum, item) => sum + Number(item.stock || 0), 0) > 0 ? "in_stock" : "out_of_stock"
          : stockStatus,
        totalStock: hasVariants ? variants.reduce((sum, item) => sum + Number(item.stock || 0), 0) : Number(totalStock || 0),
        shelfLife: shelfLife.trim() || null,
        taxIncluded,
        isActive,
        isFeatured,
        isBestSeller,
        allowReturn,
        amazonLink: amazonLink.trim() || null,
        thumbnail: primary?.url ?? null,
        metaTitle: metaTitle.trim() || null,
        metaDescription: metaDescription.trim() || null,
        categoryId: subcategoryId || categoryId || null,
        brandId: brandId || null,
        tagIds: selectedTagIds,
        images: media.map((item) => item.url),
        features: existingFeatures,
        sections: existingSections.length
          ? existingSections
          : description.trim()
            ? [
                { title: "Description", description, sortOrder: 0, isActive: true },
                { title: "Key benefits", description: keyBenefits || shortDescription || description, sortOrder: 1, isActive: true },
              ]
            : undefined,
      }

      const saved = mode === "edit" && productId
        ? await authedPatch<any>(`/api/v1/products/${productId}`, payload)
        : await authedPost<any>("/api/v1/products", payload)
      const id = saved.id ?? productId
      if (!id) throw new Error("Product save did not return an id")

      const management = await authedPut<any>(`/api/v1/products/${id}/management`, {
        shortDescription,
        productTypeLabel,
        brandId: brandId || null,
        categoryId: categoryId || null,
        subcategoryId: subcategoryId || null,
        additionalCategoryIds,
        collectionIds,
        isNewArrival,
        isTrending,
        netQuantity,
        netQuantityUnit,
        shippingWeight,
        shippingWeightUnit,
        lengthCm: toNum(lengthCm),
        widthCm: toNum(widthCm),
        heightCm: toNum(heightCm),
        lowStockThreshold: toNum(lowStockThreshold),
        trackInventory,
        deliveryRestrictions,
        manufacturerName,
        manufacturerAddress,
        marketerName,
        marketerAddress,
        importerName,
        importerAddress,
        countryOfOrigin,
        customerCareEmail,
        customerCarePhone,
        periodAfterOpening,
        licenceInfo,
        authenticityDetails,
        canonicalUrl,
        socialImage,
        scheduledPublishAt: scheduledPublishAt ? new Date(scheduledPublishAt).toISOString() : null,
        fullIngredientList,
        keyBenefits,
        approvedClaims,
        costPrice: toNum(costPrice),
        attributes: attributes.map((attribute) => ({ attributeId: attribute.id, value: attributeValues[attribute.id] ?? "" })),
        masterValueIds,
        variants: hasVariants
          ? variants.map((variant) => ({
              id: variant.id,
              name: variant.name.trim(),
              sku: variant.sku.trim(),
              barcode: variant.barcode || null,
              price: Number(variant.price || 0),
              mrp: toNum(variant.mrp),
              discountPercent: toNum(variant.discountPercent),
              costPrice: toNum(variant.costPrice),
              taxConfig: variant.taxClass ? { taxClass: variant.taxClass, taxIncluded } : { taxIncluded },
              stock: Math.max(0, Number(variant.stock || 0)),
              isDefault: variant.isDefault,
              status: variant.status,
              netQuantity: variant.netQuantity || null,
              netQuantityUnit: variant.netQuantityUnit || null,
              measurementUnit: variant.measurementUnit || variant.netQuantityUnit || null,
              shippingWeight: variant.shippingWeight || null,
              shippingWeightUnit: variant.shippingWeightUnit || null,
              lengthCm: toNum(variant.lengthCm),
              widthCm: toNum(variant.widthCm),
              heightCm: toNum(variant.heightCm),
              weight: variant.weight || variant.netQuantity || null,
              attributes: {
                size: variant.size,
                volume: variant.volume,
                weight: variant.weight,
                shade: variant.shade,
                colour: variant.colour,
                undertone: variant.undertone,
                fragrance: variant.fragrance,
                packSize: variant.packSize,
                material: variant.material,
                custom: variant.customAttributes
                  .split(",")
                  .map((part) => part.trim())
                  .filter(Boolean)
                  .map((part) => {
                    const [key, ...rest] = part.split(":")
                    return { key: key.trim(), value: rest.join(":").trim() }
                  })
                  .filter((item) => item.key && item.value),
              },
              lowStockThreshold: toNum(variant.lowStockThreshold),
              trackInventory: variant.trackInventory,
            }))
          : [],
        media: media.map((item, index) => ({ ...item, position: index })),
        ingredients: ingredients.filter((item) => item.name.trim()).map((item, index) => ({
          ingredientId: item.ingredientId || null,
          name: item.name,
          percentage: toNum(item.percentage),
          percentageVerified: item.percentageVerified,
          benefits: item.benefits,
          description: item.description,
          precautions: item.precautions,
          variantSku: item.variantSku || null,
          sortOrder: index,
          isKey: item.isKey,
        })),
        usage: {
          steps: usageSteps.filter((step) => step.title.trim() || step.instruction.trim()),
          recommendedQuantity,
          applicationArea,
          usageTime,
          usageFrequency,
          routineStep,
          precautions,
          storageInstructions,
          patchTestInstructions,
          expectedResults,
          expectedResultsSubstantiated,
          beforeAfterApproved,
        },
        faqs: faqs.filter((item) => item.question.trim() && item.answer.trim()).map((item, index) => ({ ...item, sortOrder: index })),
        relations: Object.entries(relations).flatMap(([relationType, ids]) =>
          ids.map((relatedProductId, index) => ({ relatedProductId, relationType, sortOrder: index })),
        ),
        claims,
        certifications: certifications.filter((item) => item.name.trim()),
      })
      setCompletionScore(management.completionScore ?? 0)
      setMissingFields(management.missingFields ?? [])
      setNotice(nextStatus === "published" ? "Product published." : "Product saved.")
      router.push(`/admin/products/${id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed")
    } finally {
      setSaving(false)
    }
  }

  const renderAttributeField = (attribute: AttributeField) => {
    const group = masters.find((item) => item.key === attribute.masterGroupKey)
    const value = attributeValues[attribute.id] ?? ""
    if (attribute.fieldType === "boolean") {
      return (
        <Select value={value || "unset"} onValueChange={(next) => setAttributeValues((current) => ({ ...current, [attribute.id]: next === "unset" ? "" : next }))}>
          <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="unset">Not set</SelectItem>
            <SelectItem value="true">Yes</SelectItem>
            <SelectItem value="false">No</SelectItem>
          </SelectContent>
        </Select>
      )
    }
    if (attribute.fieldType === "dropdown" && attribute.options?.length) {
      return (
        <Select value={value || "unset"} onValueChange={(next) => setAttributeValues((current) => ({ ...current, [attribute.id]: next === "unset" ? "" : next }))}>
          <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="unset">Not set</SelectItem>
            {attribute.options.map((option) => <SelectItem key={option} value={option}>{option}</SelectItem>)}
          </SelectContent>
        </Select>
      )
    }
    if ((attribute.fieldType === "master_ref" || attribute.masterGroupKey) && group) {
      const selected = value.split(",").map((item) => item.trim()).filter(Boolean)
      return (
        <div className="grid max-h-36 gap-2 overflow-y-auto rounded-lg border border-border p-2 sm:grid-cols-2">
          {group.values.map((option) => (
            <label key={option.id} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={selected.includes(option.value) || selected.includes(option.id)}
                onChange={() => {
                  const next = selected.includes(option.value)
                    ? selected.filter((item) => item !== option.value)
                    : attribute.isMultiple ? [...selected, option.value] : [option.value]
                  setAttributeValues((current) => ({ ...current, [attribute.id]: next.join(",") }))
                  setMasterValueIds((current) => current.includes(option.id) ? current.filter((id) => id !== option.id) : [...current, option.id])
                }}
              />
              {option.label}
            </label>
          ))}
        </div>
      )
    }
    return <Input value={value} onChange={(e) => setAttributeValues((current) => ({ ...current, [attribute.id]: e.target.value }))} />
  }

  if (loading) return <p className="text-sm text-muted-foreground">Loading product form...</p>

  return (
    <section className="mx-auto max-w-7xl space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="font-melon text-2xl font-bold text-foreground">{mode === "edit" ? "Edit product" : "Add product"}</h1>
          <p className="text-sm text-muted-foreground">Complete {completionScore}%{missingFields.length ? ` · Missing: ${missingFields.join(", ")}` : mode === "add" ? " · Save a draft to calculate completion." : " · Required catalog fields are in place."}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/products" className="rounded-full border border-border px-4 py-2 text-xs font-semibold uppercase">Back to list</Link>
          {productId ? <Link href={`/admin/products/${productId}/preview`} className="rounded-full border border-border px-4 py-2 text-xs font-semibold uppercase">Preview</Link> : null}
        </div>
      </div>

      {error ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p> : null}
      {notice ? <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">{notice}</p> : null}
      {missingFields.length ? <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">Missing information: {missingFields.join(", ")}</p> : null}

      <AdminSecondaryLayout
        menuLabel="Product sections"
        activeId={section}
        onChange={(value) => setSection(value as typeof section)}
        items={FORM_SECTIONS.filter((item) => item.id !== "ingredients" || showIngredients)}
      >
      <Tabs value={section} onValueChange={(value) => setSection(value as typeof section)}>
        <TabsContent value="basic" className="grid gap-4 rounded-2xl border border-border bg-white p-4 md:grid-cols-2">
          <Field label="Product name" required>
            <Input value={name} onChange={(e) => { setName(e.target.value); if (mode === "add") setSlug(slugifyName(e.target.value)) }} />
          </Field>
          <Field label="Brand">
            <Select value={brandId || "none"} onValueChange={(value) => setBrandId(value === "none" ? "" : value)}>
              <SelectTrigger><SelectValue placeholder="Select brand" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No brand</SelectItem>
                {brands.map((brand) => <SelectItem key={brand.id} value={brand.id}>{brand.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Product type">
            <Input value={productTypeLabel} onChange={(e) => setProductTypeLabel(e.target.value)} placeholder="Serum, lipstick, shampoo..." />
          </Field>
          <Field label="SKU" required>
            <Input value={sku} onChange={(e) => setSku(e.target.value)} />
          </Field>
          <Field label="Primary category">
            <Select value={categoryId || "none"} onValueChange={(value) => { setCategoryId(value === "none" ? "" : value); setSubcategoryId("") }}>
              <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No category</SelectItem>
                {parentCategories.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}
                {categories.filter((item) => item.parentId && !parentCategories.some((parent) => parent.id === item.id)).map((item) => (
                  <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Subcategory">
            <Select value={subcategoryId || "none"} onValueChange={(value) => setSubcategoryId(value === "none" ? "" : value)}>
              <SelectTrigger><SelectValue placeholder="Select subcategory" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No subcategory</SelectItem>
                {childCategories.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Additional collections">
            <div className="space-y-2">
              <div className="grid max-h-32 gap-2 overflow-y-auto rounded-lg border p-2">
                {collections.map((item) => (
                  <label key={item.id} className="flex items-center gap-2 text-sm">
                    <Checkbox checked={collectionIds.includes(item.id)} onCheckedChange={() => setCollectionIds((current) => current.includes(item.id) ? current.filter((id) => id !== item.id) : [...current, item.id])} />
                    {item.name}
                  </label>
                ))}
              </div>
              <div className="flex gap-2">
                <Input value={newCollection} onChange={(e) => setNewCollection(e.target.value)} placeholder="New collection name" />
                <Button type="button" variant="outline" onClick={async () => {
                  if (!newCollection.trim()) return
                  const created = await authedPost<CollectionOption>("/api/v1/collections", { name: newCollection.trim() })
                  setCollections((current) => [...current, created])
                  setCollectionIds((current) => [...current, created.id])
                  setNewCollection("")
                }}>Add</Button>
              </div>
            </div>
          </Field>
          <Field label="Product slug" required>
            <Input value={slug} onChange={(e) => setSlug(slugifyName(e.target.value))} />
          </Field>
          <div className="md:col-span-2">
            <Field label="Short description">
              <Textarea value={shortDescription} onChange={(e) => setShortDescription(e.target.value)} rows={3} />
            </Field>
          </div>
          <div className="md:col-span-2">
            <Field label="Detailed description">
              <RichTextEditor value={description} onChange={setDescription} />
            </Field>
          </div>
          <Field label="Product tags">
            <div className="grid max-h-32 gap-2 overflow-y-auto rounded-lg border p-2">
              {tags.map((tag) => (
                <label key={tag.id} className="flex items-center gap-2 text-sm">
                  <Checkbox checked={selectedTagIds.includes(tag.id)} onCheckedChange={() => setSelectedTagIds((current) => current.includes(tag.id) ? current.filter((id) => id !== tag.id) : [...current, tag.id])} />
                  {tag.name}
                </label>
              ))}
            </div>
          </Field>
          <div className="grid gap-2">
            <label className="flex items-center gap-2 text-sm"><Checkbox checked={isFeatured} onCheckedChange={(value) => setIsFeatured(Boolean(value))} /> Featured product</label>
            <label className="flex items-center gap-2 text-sm"><Checkbox checked={isBestSeller} onCheckedChange={(value) => setIsBestSeller(Boolean(value))} /> Bestseller</label>
            <label className="flex items-center gap-2 text-sm"><Checkbox checked={isNewArrival} onCheckedChange={(value) => setIsNewArrival(Boolean(value))} /> New arrival</label>
            <label className="flex items-center gap-2 text-sm"><Checkbox checked={isTrending} onCheckedChange={(value) => setIsTrending(Boolean(value))} /> Trending product</label>
            <label className="flex items-center gap-2 text-sm"><Checkbox checked={allowReturn} onCheckedChange={(value) => setAllowReturn(Boolean(value))} /> Allow returns</label>
          </div>
          <Field label="Publication status">
            <Select value={status} onValueChange={(value) => setStatus(value as typeof status)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="published">Published</SelectItem>
                <SelectItem value="archived">Unpublished / archived</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </TabsContent>

        <TabsContent value="beauty" className="space-y-4 rounded-2xl border border-border bg-white p-4">
          {!categoryId && !subcategoryId ? <p className="text-sm text-muted-foreground">Select a category to load applicable beauty attributes.</p> : null}
          {categoryId || subcategoryId ? (
            attributes.length ? (
              <div className="grid gap-4 md:grid-cols-2">
                {attributes.map((attribute) => (
                  <Field key={attribute.id} label={`${attribute.name}${attribute.inherited ? " (inherited)" : ""}`} required={attribute.isRequired}>
                    {renderAttributeField(attribute)}
                  </Field>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No category attributes are configured for this selection.</p>
            )
          ) : null}
        </TabsContent>

        {showIngredients ? (
          <TabsContent value="ingredients" className="space-y-4 rounded-2xl border border-border bg-white p-4">
            <div className="flex items-center justify-between">
              <p className="font-semibold">Key ingredients</p>
              <Button type="button" variant="outline" onClick={() => setIngredients((current) => [...current, { ingredientId: "", name: "", percentage: "", percentageVerified: false, benefits: "", description: "", precautions: "", variantSku: "", isKey: true }])}>Add ingredient</Button>
            </div>
            {ingredients.map((item, index) => (
              <div key={index} className="grid gap-3 rounded-xl border p-3 md:grid-cols-2">
                <Field label="Ingredient">
                  <Select value={item.ingredientId || "custom"} onValueChange={(value) => {
                    const selected = ingredientsCatalog.find((entry) => entry.id === value)
                    setIngredients((current) => current.map((row, rowIndex) => rowIndex === index ? {
                      ...row,
                      ingredientId: value === "custom" ? "" : value,
                      name: selected?.name ?? row.name,
                      benefits: selected?.benefits ?? row.benefits,
                      description: selected?.description ?? row.description,
                      precautions: selected?.precautions ?? row.precautions,
                    } : row))
                  }}>
                    <SelectTrigger><SelectValue placeholder="Select ingredient" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="custom">Custom ingredient</SelectItem>
                      {ingredientsCatalog.map((entry) => <SelectItem key={entry.id} value={entry.id}>{entry.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Display name"><Input value={item.name} onChange={(e) => setIngredients((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, name: e.target.value } : row))} /></Field>
                <Field label="Percentage"><Input value={item.percentage} onChange={(e) => setIngredients((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, percentage: e.target.value } : row))} /></Field>
                <label className="flex items-center gap-2 text-sm"><Checkbox checked={item.percentageVerified} onCheckedChange={(value) => setIngredients((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, percentageVerified: Boolean(value) } : row))} /> Percentage verified</label>
                <Field label="Ingredient benefits"><Input value={item.benefits} onChange={(e) => setIngredients((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, benefits: e.target.value } : row))} /></Field>
                <Field label="Variant override SKU"><Input value={item.variantSku} onChange={(e) => setIngredients((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, variantSku: e.target.value } : row))} placeholder="Leave blank for all variants" /></Field>
                <div className="md:col-span-2"><Field label="Product-specific description"><Textarea value={item.description} onChange={(e) => setIngredients((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, description: e.target.value } : row))} /></Field></div>
                <div className="md:col-span-2"><Field label="Approved precautions"><Textarea value={item.precautions} onChange={(e) => setIngredients((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, precautions: e.target.value } : row))} /></Field></div>
              </div>
            ))}
            <Field label="Key benefits"><Textarea value={keyBenefits} onChange={(e) => setKeyBenefits(e.target.value)} /></Field>
            <Field label="Full ingredient list in manufacturer order"><Textarea value={fullIngredientList} onChange={(e) => setFullIngredientList(e.target.value)} rows={5} /></Field>
          </TabsContent>
        ) : null}

        <TabsContent value="usage" className="space-y-4 rounded-2xl border border-border bg-white p-4">
          {usageSteps.map((step, index) => (
            <div key={index} className="grid gap-3 rounded-xl border p-3 md:grid-cols-2">
              <Field label={`Step ${index + 1} title`}><Input value={step.title} onChange={(e) => setUsageSteps((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, title: e.target.value } : row))} /></Field>
              <Field label="Usage image URL"><Input value={step.imageUrl} onChange={(e) => setUsageSteps((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, imageUrl: e.target.value } : row))} /></Field>
              <div className="md:col-span-2"><Field label="Instruction"><Textarea value={step.instruction} onChange={(e) => setUsageSteps((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, instruction: e.target.value } : row))} /></Field></div>
              <Field label="Usage video URL"><Input value={step.videoUrl} onChange={(e) => setUsageSteps((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, videoUrl: e.target.value } : row))} /></Field>
            </div>
          ))}
          <Button type="button" variant="outline" onClick={() => setUsageSteps((current) => [...current, { title: "", instruction: "", imageUrl: "", videoUrl: "" }])}>Add usage step</Button>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Recommended quantity"><Input value={recommendedQuantity} onChange={(e) => setRecommendedQuantity(e.target.value)} /></Field>
            <Field label="Application area"><Input value={applicationArea} onChange={(e) => setApplicationArea(e.target.value)} /></Field>
            <Field label="Morning / evening usage"><Input value={usageTime} onChange={(e) => setUsageTime(e.target.value)} /></Field>
            <Field label="Usage frequency"><Input value={usageFrequency} onChange={(e) => setUsageFrequency(e.target.value)} /></Field>
            <Field label="Routine step"><Input value={routineStep} onChange={(e) => setRoutineStep(e.target.value)} /></Field>
            <Field label="Shelf life" required={status === "published"}><Input value={shelfLife} onChange={(e) => setShelfLife(e.target.value)} placeholder="e.g. 24 months" /></Field>
          </div>
          <Field label="Precautions"><Textarea value={precautions} onChange={(e) => setPrecautions(e.target.value)} /></Field>
          <Field label="Storage instructions"><Textarea value={storageInstructions} onChange={(e) => setStorageInstructions(e.target.value)} /></Field>
          {showIngredients ? <Field label="Approved patch-test instructions"><Textarea value={patchTestInstructions} onChange={(e) => setPatchTestInstructions(e.target.value)} /></Field> : null}
          <Field label="Expected results"><Textarea value={expectedResults} onChange={(e) => setExpectedResults(e.target.value)} /></Field>
          <label className="flex items-center gap-2 text-sm"><Checkbox checked={expectedResultsSubstantiated} onCheckedChange={(value) => setExpectedResultsSubstantiated(Boolean(value))} /> Expected results are substantiated</label>
          <label className="flex items-center gap-2 text-sm"><Checkbox checked={beforeAfterApproved} onCheckedChange={(value) => setBeforeAfterApproved(Boolean(value))} /> Before-and-after content is approved</label>
        </TabsContent>

        <TabsContent value="pricing" className="space-y-4 rounded-2xl border border-border bg-white p-4">
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={hasVariants} onCheckedChange={(value) => setHasVariants(Boolean(value))} />
            This product has multiple variants
          </label>
          {!hasVariants ? (
            <div className="grid gap-4 md:grid-cols-3">
              <Field label="MRP"><Input value={basePrice} onChange={(e) => setBasePrice(e.target.value)} /></Field>
              <Field label="Discount %"><Input value={discountPercent} onChange={(e) => setDiscountPercent(e.target.value)} /></Field>
              <Field label="Selling price"><Input value={salePrice} onChange={(e) => setPrice(e.target.value)} /></Field>
              <Field label="Cost price"><Input value={costPrice} onChange={(e) => setCostPrice(e.target.value)} /></Field>
              <Field label="Net quantity"><Input value={netQuantity} onChange={(e) => setNetQuantity(e.target.value)} /></Field>
              <Field label="Measurement unit"><Input value={netQuantityUnit} onChange={(e) => setNetQuantityUnit(e.target.value)} /></Field>
            </div>
          ) : (
            <div className="space-y-4">
              {variants.map((variant, index) => (
                <div key={variant.id ?? index} className="space-y-3 rounded-xl border p-3">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold">Variant {index + 1}</p>
                    <label className="flex items-center gap-2 text-sm"><Checkbox checked={variant.isDefault} onCheckedChange={() => setVariants((current) => current.map((row, rowIndex) => ({ ...row, isDefault: rowIndex === index })))} /> Default variant</label>
                  </div>
                  <div className="grid gap-3 md:grid-cols-4">
                    <Field label="Variant name"><Input value={variant.name} onChange={(e) => setVariants((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, name: e.target.value } : row))} /></Field>
                    <Field label="SKU"><Input value={variant.sku} onChange={(e) => setVariants((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, sku: e.target.value } : row))} /></Field>
                    <Field label="Barcode"><Input value={variant.barcode} onChange={(e) => setVariants((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, barcode: e.target.value } : row))} /></Field>
                    <Field label="Status"><Input value={variant.status} onChange={(e) => setVariants((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, status: e.target.value } : row))} /></Field>
                    <Field label="MRP"><Input value={variant.mrp} onChange={(e) => setVariants((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, mrp: e.target.value } : row))} /></Field>
                    <Field label="Selling price"><Input value={variant.price} onChange={(e) => setVariants((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, price: e.target.value } : row))} /></Field>
                    <Field label="Discount %"><Input value={variant.discountPercent} onChange={(e) => setVariants((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, discountPercent: e.target.value } : row))} /></Field>
                    <Field label="Cost price"><Input value={variant.costPrice} onChange={(e) => setVariants((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, costPrice: e.target.value } : row))} /></Field>
                    <Field label="Tax class"><Input value={variant.taxClass} onChange={(e) => setVariants((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, taxClass: e.target.value } : row))} /></Field>
                    <Field label="Net quantity"><Input value={variant.netQuantity} onChange={(e) => setVariants((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, netQuantity: e.target.value } : row))} /></Field>
                    <Field label="Unit"><Input value={variant.netQuantityUnit} onChange={(e) => setVariants((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, netQuantityUnit: e.target.value } : row))} /></Field>
                    <Field label="Stock"><Input value={variant.stock} onChange={(e) => setVariants((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, stock: e.target.value } : row))} /></Field>
                    <Field label="Size"><Input value={variant.size} onChange={(e) => setVariants((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, size: e.target.value } : row))} /></Field>
                    <Field label="Volume"><Input value={variant.volume} onChange={(e) => setVariants((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, volume: e.target.value } : row))} /></Field>
                    <Field label="Shade"><Input value={variant.shade} onChange={(e) => setVariants((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, shade: e.target.value } : row))} /></Field>
                    <Field label="Colour"><Input value={variant.colour} onChange={(e) => setVariants((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, colour: e.target.value } : row))} /></Field>
                    <Field label="Undertone"><Input value={variant.undertone} onChange={(e) => setVariants((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, undertone: e.target.value } : row))} /></Field>
                    <Field label="Fragrance"><Input value={variant.fragrance} onChange={(e) => setVariants((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, fragrance: e.target.value } : row))} /></Field>
                    <Field label="Pack size"><Input value={variant.packSize} onChange={(e) => setVariants((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, packSize: e.target.value } : row))} /></Field>
                    <Field label="Material"><Input value={variant.material} onChange={(e) => setVariants((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, material: e.target.value } : row))} /></Field>
                    <Field label="Custom attributes"><Input value={variant.customAttributes} onChange={(e) => setVariants((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, customAttributes: e.target.value } : row))} placeholder="finish:matte, cap:gold" /></Field>
                    <Field label="Shipping weight"><Input value={variant.shippingWeight} onChange={(e) => setVariants((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, shippingWeight: e.target.value } : row))} /></Field>
                  </div>
                </div>
              ))}
              <Button type="button" variant="outline" onClick={() => setVariants((current) => [...current, { ...emptyVariant(), isDefault: current.length === 0 }])}>Add variant combination</Button>
            </div>
          )}
          <label className="flex items-center gap-2 text-sm"><Checkbox checked={taxIncluded} onCheckedChange={(value) => setTaxIncluded(Boolean(value))} /> Tax included in selling price</label>
        </TabsContent>

        <TabsContent value="media" className="space-y-4 rounded-2xl border border-border bg-white p-4">
          <div
            className="rounded-xl border border-dashed border-border p-6 text-center"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              void addMediaFiles(e.dataTransfer.files).catch((err) => setError(err instanceof Error ? err.message : "Upload failed"))
            }}
          >
            <p className="text-sm text-muted-foreground">Drag and drop images or videos here. Images up to 8 MB, videos up to 32 MB.</p>
            <Input className="mt-3" type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime" onChange={(e) => {
              if (e.target.files) void addMediaFiles(e.target.files).catch((err) => setError(err instanceof Error ? err.message : "Upload failed"))
              e.target.value = ""
            }} />
          </div>
          <div className="grid gap-3">
            {media.map((item, index) => (
              <div
                key={`${item.url}-${index}`}
                draggable
                onDragStart={() => setDragIndex(index)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIndex == null || dragIndex === index) return
                  setMedia((current) => {
                    const next = [...current]
                    const [moved] = next.splice(dragIndex, 1)
                    next.splice(index, 0, moved)
                    return next.map((row, rowIndex) => ({ ...row, position: rowIndex }))
                  })
                  setDragIndex(null)
                }}
                className="grid gap-3 rounded-xl border p-3 md:grid-cols-[96px_1fr]"
              >
                {item.mediaType === "video" ? <video src={item.url} className="h-24 w-24 rounded object-cover" /> : <img src={item.url} alt={item.alt} className="h-24 w-24 rounded object-cover" />}
                <div className="grid gap-2 md:grid-cols-2">
                  <Field label="Role">
                    <Select value={item.role} onValueChange={(value) => setMedia((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, role: value } : row))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>{MEDIA_ROLE_OPTIONS.map((role) => <SelectItem key={role.value} value={role.value}>{role.label}</SelectItem>)}</SelectContent>
                    </Select>
                  </Field>
                  <Field label="Variant SKU gallery"><Input value={item.variantSku} onChange={(e) => setMedia((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, variantSku: e.target.value } : row))} /></Field>
                  <Field label="Alt text"><Input value={item.alt} onChange={(e) => setMedia((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, alt: e.target.value } : row))} /></Field>
                  <Field label="Caption"><Input value={item.caption} onChange={(e) => setMedia((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, caption: e.target.value } : row))} /></Field>
                  {item.mediaType === "video" ? <Field label="Video thumbnail URL"><Input value={item.thumbnailUrl} onChange={(e) => setMedia((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, thumbnailUrl: e.target.value } : row))} /></Field> : null}
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="outline" onClick={() => setMedia((current) => current.map((row, rowIndex) => ({ ...row, isPrimary: rowIndex === index })))}>{item.isPrimary ? "Primary image" : "Make primary"}</Button>
                    <label className="inline-flex cursor-pointer items-center rounded-md border px-3 text-xs">
                      Replace
                      <input type="file" className="hidden" accept="image/*,video/*" onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (!file) return
                        void (async () => {
                          const isVideo = file.type.startsWith("video/")
                          if (!isVideo && !IMAGE_TYPES.includes(file.type)) throw new Error("Unsupported file type")
                          if (!isVideo && file.size > MAX_IMAGE_BYTES) throw new Error("Image exceeds 8 MB")
                          if (isVideo && file.size > MAX_VIDEO_BYTES) throw new Error("Video exceeds 32 MB")
                          const [url] = await uploadAdminImages([file], "products/media")
                          if (!url) throw new Error("Upload returned no URL")
                          setMedia((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, url, mediaType: isVideo ? "video" : "image" } : row))
                        })().catch((err) => setError(err instanceof Error ? err.message : "Replace failed"))
                      }} />
                    </label>
                    <Button type="button" variant="outline" onClick={() => { if (confirm("Remove this media item from the product?")) setMedia((current) => current.filter((_, rowIndex) => rowIndex !== index)) }}>Remove</Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="inventory" className="grid gap-4 rounded-2xl border border-border bg-white p-4 md:grid-cols-2">
          {!hasVariants ? <Field label="Stock"><Input value={totalStock} onChange={(e) => setTotalStock(e.target.value)} /></Field> : <p className="text-sm text-muted-foreground md:col-span-2">Variant stock is managed in Pricing and Variants. Totals roll up automatically.</p>}
          <Field label="Stock status">
            <Select value={stockStatus} onValueChange={(value) => setStockStatus(value as typeof stockStatus)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="in_stock">In stock</SelectItem>
                <SelectItem value="out_of_stock">Out of stock</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Low-stock threshold"><Input value={lowStockThreshold} onChange={(e) => setLowStockThreshold(e.target.value)} /></Field>
          <label className="flex items-center gap-2 text-sm"><Checkbox checked={trackInventory} onCheckedChange={(value) => setTrackInventory(Boolean(value))} /> Track inventory</label>
          <Field label="Net quantity"><Input value={netQuantity} onChange={(e) => setNetQuantity(e.target.value)} /></Field>
          <Field label="Net quantity unit"><Input value={netQuantityUnit} onChange={(e) => setNetQuantityUnit(e.target.value)} /></Field>
          <Field label="Shipping weight"><Input value={shippingWeight} onChange={(e) => setShippingWeight(e.target.value)} /></Field>
          <Field label="Shipping weight unit"><Input value={shippingWeightUnit} onChange={(e) => setShippingWeightUnit(e.target.value)} /></Field>
          <Field label="Length (cm)"><Input value={lengthCm} onChange={(e) => setLengthCm(e.target.value)} /></Field>
          <Field label="Width (cm)"><Input value={widthCm} onChange={(e) => setWidthCm(e.target.value)} /></Field>
          <Field label="Height (cm)"><Input value={heightCm} onChange={(e) => setHeightCm(e.target.value)} /></Field>
          <div className="md:col-span-2"><Field label="Delivery restrictions"><Textarea value={deliveryRestrictions} onChange={(e) => setDeliveryRestrictions(e.target.value)} /></Field></div>
          <p className="md:col-span-2 text-xs text-muted-foreground">Sellable quantity now comes from eligible batches. Use Inventory to receive stock, record expiry dates and verify migrated opening batches. Manufacturing and expiry dates are never invented.</p>
          {hasVariants ? (
            <div className="md:col-span-2 overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="text-left text-xs uppercase text-muted-foreground"><th className="py-2">Variant</th><th>SKU</th><th>Stock</th><th>Low stock</th></tr></thead>
                <tbody>
                  {variants.map((variant) => (
                    <tr key={variant.sku} className="border-t">
                      <td className="py-2">{variant.name || "Untitled"}</td>
                      <td>{variant.sku}</td>
                      <td>{variant.stock}</td>
                      <td>{variant.lowStockThreshold || lowStockThreshold || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </TabsContent>

        <TabsContent value="manufacturer" className="grid gap-4 rounded-2xl border border-border bg-white p-4 md:grid-cols-2">
          <Field label="Manufacturer name"><Input value={manufacturerName} onChange={(e) => setManufacturerName(e.target.value)} /></Field>
          <Field label="Country of origin"><Input value={countryOfOrigin} onChange={(e) => setCountryOfOrigin(e.target.value)} /></Field>
          <div className="md:col-span-2"><Field label="Manufacturer address"><Textarea value={manufacturerAddress} onChange={(e) => setManufacturerAddress(e.target.value)} /></Field></div>
          <Field label="Marketer name"><Input value={marketerName} onChange={(e) => setMarketerName(e.target.value)} /></Field>
          <Field label="Marketer address"><Input value={marketerAddress} onChange={(e) => setMarketerAddress(e.target.value)} /></Field>
          <Field label="Importer name"><Input value={importerName} onChange={(e) => setImporterName(e.target.value)} /></Field>
          <Field label="Importer address"><Input value={importerAddress} onChange={(e) => setImporterAddress(e.target.value)} /></Field>
          <Field label="Customer care email"><Input value={customerCareEmail} onChange={(e) => setCustomerCareEmail(e.target.value)} /></Field>
          <Field label="Customer care phone"><Input value={customerCarePhone} onChange={(e) => setCustomerCarePhone(e.target.value)} /></Field>
          <Field label="Period after opening"><Input value={periodAfterOpening} onChange={(e) => setPeriodAfterOpening(e.target.value)} /></Field>
          <Field label="Licence information"><Input value={licenceInfo} onChange={(e) => setLicenceInfo(e.target.value)} /></Field>
          <div className="md:col-span-2"><Field label="Authenticity details"><Textarea value={authenticityDetails} onChange={(e) => setAuthenticityDetails(e.target.value)} /></Field></div>
          <div className="md:col-span-2"><Field label="Approved product claims"><Textarea value={approvedClaims} onChange={(e) => setApprovedClaims(e.target.value)} /></Field></div>
          <div className="md:col-span-2 space-y-3">
            <p className="font-semibold">Verified attribute badges</p>
            {claims.map((claim, index) => (
              <div key={claim.claimKey} className="grid gap-2 rounded-xl border p-3 md:grid-cols-2">
                <p className="font-medium">{claim.label}</p>
                <label className="flex items-center gap-2 text-sm"><Checkbox checked={claim.approved} onCheckedChange={(value) => setClaims((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, approved: Boolean(value) } : row))} /> Admin approved</label>
                <Input placeholder="Supporting information" value={claim.supportingInfo} onChange={(e) => setClaims((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, supportingInfo: e.target.value } : row))} />
                <Input placeholder="Supporting document URL" value={claim.documentUrl} onChange={(e) => setClaims((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, documentUrl: e.target.value } : row))} />
              </div>
            ))}
          </div>
          <div className="md:col-span-2 space-y-3">
            <div className="flex items-center justify-between"><p className="font-semibold">Certifications</p><Button type="button" variant="outline" onClick={() => setCertifications((current) => [...current, { name: "", documentUrl: "", licenceNumber: "" }])}>Add certification</Button></div>
            {certifications.map((item, index) => (
              <div key={index} className="grid gap-2 md:grid-cols-3">
                <Input placeholder="Certification" value={item.name} onChange={(e) => setCertifications((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, name: e.target.value } : row))} />
                <Input placeholder="Licence number" value={item.licenceNumber} onChange={(e) => setCertifications((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, licenceNumber: e.target.value } : row))} />
                <Input placeholder="Document URL" value={item.documentUrl} onChange={(e) => setCertifications((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, documentUrl: e.target.value } : row))} />
              </div>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="faqs" className="space-y-3 rounded-2xl border border-border bg-white p-4">
          {faqs.map((faq, index) => (
            <div key={index} className="grid gap-2 rounded-xl border p-3">
              <Input placeholder="Question" value={faq.question} onChange={(e) => setFaqs((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, question: e.target.value } : row))} />
              <Textarea placeholder="Answer" value={faq.answer} onChange={(e) => setFaqs((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, answer: e.target.value } : row))} />
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-sm"><Checkbox checked={faq.isPublished} onCheckedChange={(value) => setFaqs((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, isPublished: Boolean(value) } : row))} /> Published</label>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={() => setFaqs((current) => index === 0 ? current : current.map((row, rowIndex) => rowIndex === index - 1 ? current[index] : rowIndex === index ? current[index - 1] : row))}>Move up</Button>
                  <Button type="button" variant="outline" onClick={() => setFaqs((current) => current.filter((_, rowIndex) => rowIndex !== index))}>Remove</Button>
                </div>
              </div>
            </div>
          ))}
          <Button type="button" variant="outline" onClick={() => setFaqs((current) => [...current, { question: "", answer: "", isPublished: false }])}>Add FAQ</Button>
        </TabsContent>

        <TabsContent value="related" className="space-y-4 rounded-2xl border border-border bg-white p-4">
          {RELATION_OPTIONS.map((option) => (
            <Field key={option.value} label={option.label}>
              <div className="grid max-h-40 gap-2 overflow-y-auto rounded-lg border p-2">
                {catalogProducts.map((product) => (
                  <label key={`${option.value}-${product.id}`} className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={(relations[option.value] ?? []).includes(product.id)}
                      onCheckedChange={() => setRelations((current) => ({
                        ...current,
                        [option.value]: (current[option.value] ?? []).includes(product.id)
                          ? (current[option.value] ?? []).filter((id) => id !== product.id)
                          : [...(current[option.value] ?? []), product.id],
                      }))}
                    />
                    {product.name} <span className="text-xs text-muted-foreground">{product.sku}</span>
                  </label>
                ))}
              </div>
            </Field>
          ))}
        </TabsContent>

        <TabsContent value="seo" className="grid gap-4 rounded-2xl border border-border bg-white p-4 md:grid-cols-2">
          <Field label="SEO title"><Input value={metaTitle} onChange={(e) => setMetaTitle(e.target.value)} /></Field>
          <Field label="Product slug"><Input value={slug} onChange={(e) => setSlug(slugifyName(e.target.value))} /></Field>
          <div className="md:col-span-2"><Field label="Meta description"><Textarea value={metaDescription} onChange={(e) => setMetaDescription(e.target.value)} /></Field></div>
          <Field label="Canonical URL"><Input value={canonicalUrl} onChange={(e) => setCanonicalUrl(e.target.value)} /></Field>
          <Field label="Social sharing image URL"><Input value={socialImage} onChange={(e) => setSocialImage(e.target.value)} /></Field>
          <Field label="Scheduled publishing"><Input type="datetime-local" value={scheduledPublishAt} onChange={(e) => setScheduledPublishAt(e.target.value)} /></Field>
          <Field label="Amazon link"><Input value={amazonLink} onChange={(e) => setAmazonLink(e.target.value)} /></Field>
          <label className="flex items-center gap-2 text-sm"><Checkbox checked={isActive} onCheckedChange={(value) => setIsActive(Boolean(value))} /> Active on storefront when published</label>
        </TabsContent>
      </Tabs>
      </AdminSecondaryLayout>

      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" disabled={saving} onClick={() => void save("draft")}>Save draft</Button>
        <Button type="button" disabled={saving} onClick={() => void save(status === "archived" ? "archived" : "published")}>{saving ? "Saving..." : status === "archived" ? "Unpublish" : "Publish"}</Button>
        {productId ? <Button type="button" variant="outline" onClick={() => window.open(`/admin/products/${productId}/preview`, "_blank")}>Preview</Button> : null}
      </div>
    </section>
  )
}

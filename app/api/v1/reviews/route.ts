import { NextRequest } from "next/server"
import { fail, ok } from "@/src/server/core/http/response"
import { requireAuth } from "@/src/server/middleware/auth"
import { optionalAuth } from "@/src/server/middleware/optionalAuth"
import { requirePermission } from "@/src/server/middleware/rbac"
import { hasPermission, type RoleKey } from "@/src/server/core/rbac/permissions"
import {
  createCustomerReview,
  listAdminReviews,
  listCustomerReviews,
  listPublicReviews,
} from "@/src/server/modules/reviews/reviews.service"
import type { ReviewSort } from "@/lib/reviews"
import { z } from "zod"
import { assertRecaptcha } from "@/src/server/modules/security/recaptcha"

const createSchema = z.object({
  productId: z.string().min(1),
  orderId: z.string().optional(),
  variantId: z.string().optional().nullable(),
  rating: z.number().int().min(1).max(5),
  title: z.string().max(160).optional(),
  content: z.string().max(4000).optional(),
  body: z.string().max(4000).optional(),
  skinType: z.string().max(80).optional().nullable(),
  hairType: z.string().max(80).optional().nullable(),
  concern: z.string().max(120).optional().nullable(),
  usageDuration: z.string().max(80).optional().nullable(),
  images: z.array(z.string().min(1)).max(6).optional(),
  videos: z.array(z.string().min(1)).max(2).optional(),
})

export async function GET(request: NextRequest) {
  const pub = request.nextUrl.searchParams.get("public")
  const productId = request.nextUrl.searchParams.get("productId") ?? undefined
  const orderId = request.nextUrl.searchParams.get("orderId") ?? undefined
  const viewer = optionalAuth(request)

  if (pub === "1") {
    if (!productId) return fail("productId is required", 422)
    const rating = request.nextUrl.searchParams.get("rating")
    const data = await listPublicReviews({
      productId,
      viewerId: viewer?.sub,
      sort: (request.nextUrl.searchParams.get("sort") as ReviewSort) || "recent",
      filters: {
        rating: rating ? Number(rating) : null,
        skinType: request.nextUrl.searchParams.get("skinType"),
        hairType: request.nextUrl.searchParams.get("hairType"),
        shade: request.nextUrl.searchParams.get("shade"),
        variantId: request.nextUrl.searchParams.get("variantId"),
        withImages: request.nextUrl.searchParams.get("withImages") === "1",
        verifiedOnly: request.nextUrl.searchParams.get("verified") === "1",
      },
    })
    return ok(data, "Reviews")
  }

  const auth = requireAuth(request)
  if ("status" in auth) return auth

  if (!hasPermission(auth.user.role as RoleKey, "reviews.read")) {
    const rows = await listCustomerReviews(auth.user.sub, orderId)
    return ok(rows, "Reviews")
  }

  const denied = requirePermission(auth.user.role, "reviews.read")
  if (denied) return denied
  const rows = await listAdminReviews({
    status: request.nextUrl.searchParams.get("status") ?? undefined,
    productId,
    userId: request.nextUrl.searchParams.get("userId") ?? undefined,
    reported: request.nextUrl.searchParams.get("reported") === "1",
    q: request.nextUrl.searchParams.get("q") ?? undefined,
  })
  return ok(rows, "Reviews")
}

export async function POST(request: NextRequest) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const denied = requirePermission(auth.user.role, "reviews.create")
  if (denied) return denied
  const body = await request.json()
  try {
    await assertRecaptcha(body, "REVIEW")
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Security check failed", 400)
  }
  const parsed = createSchema.safeParse(body)
  if (!parsed.success) return fail("Validation failed", 422, parsed.error.flatten())

  try {
    const result = await createCustomerReview({
      userId: auth.user.sub,
      productId: parsed.data.productId,
      orderId: parsed.data.orderId,
      variantId: parsed.data.variantId,
      rating: parsed.data.rating,
      title: parsed.data.title,
      body: parsed.data.content ?? parsed.data.body,
      skinType: parsed.data.skinType,
      hairType: parsed.data.hairType,
      concern: parsed.data.concern,
      usageDuration: parsed.data.usageDuration,
      images: parsed.data.images,
      videos: parsed.data.videos,
    })
    return ok(result, result.confirmation, 201)
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Error", 400)
  }
}

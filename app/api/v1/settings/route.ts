import { NextRequest } from "next/server"
import { revalidatePath } from "next/cache"
import { fail, ok } from "@/src/server/core/http/response"
import { requireAuth } from "@/src/server/middleware/auth"
import { requirePermission } from "@/src/server/middleware/rbac"
import { upsertSettingSchema } from "@/src/server/modules/settings/settings.validator"
import { listSettings, upsertSetting } from "@/src/server/modules/settings/settings.service"
import { normalizeBrandTheme } from "@/lib/brand-theme"

export async function GET(request: NextRequest) {
  const group = request.nextUrl.searchParams.get("group") ?? undefined

  const isPublicGroup = group === "TAX" || group === "CART" || group === "seo" || group === "site";
  if (!isPublicGroup) {
    const auth = requireAuth(request)
    if ("status" in auth) return auth
  }

  // const forbidden = requirePermission(auth.user.role, "settings.read")
  // if (forbidden) return forbidden

  const items = await listSettings(group ?? undefined)
  return ok(items, "Settings fetched")
}

export async function POST(request: NextRequest) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth

  const forbidden = requirePermission(auth.user.role, "settings.update")
  if (forbidden) return forbidden

  const body = await request.json()
  const parsed = upsertSettingSchema.safeParse(body)
  if (!parsed.success) {
    return fail("Validation failed", 422, parsed.error.flatten())
  }

  if (parsed.data.group === "site" && parsed.data.key === "theme" && auth.user.role !== "super_admin") {
    return fail("Only super admin can manage brand appearance", 403)
  }

  const row = await upsertSetting({
    group: parsed.data.group,
    key: parsed.data.key,
    valueJson:
      parsed.data.group === "site" && parsed.data.key === "theme"
        ? normalizeBrandTheme(parsed.data.valueJson)
        : parsed.data.valueJson,
  })
  console.log("inserted row for the tax:::", row)

  if (
    (parsed.data.group === "site" && (parsed.data.key === "favicons" || parsed.data.key === "theme")) ||
    (parsed.data.group === "seo" && parsed.data.key === "storefront")
  ) {
    revalidatePath("/", "layout")
  }

  return ok(row, "Setting saved")
}

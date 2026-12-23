import { NextRequest, NextResponse } from "next/server"
import { fail } from "@/src/server/core/http/response"
import { requireAuth } from "@/src/server/middleware/auth"
import { requirePermission } from "@/src/server/middleware/rbac"
import { exportProductsCsv } from "@/src/server/modules/products/product-management.service"

export async function GET(request: NextRequest) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const denied = requirePermission(auth.user.role, "products.read")
  if (denied) return denied
  try {
    const csv = await exportProductsCsv()
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="products-export.csv"',
      },
    })
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Export failed", 400)
  }
}

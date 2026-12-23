import { NextRequest } from "next/server"
import { fail, ok } from "@/src/server/core/http/response"
import { requireAuth } from "@/src/server/middleware/auth"
import { requirePermission } from "@/src/server/middleware/rbac"
import { importProductsFromRows } from "@/src/server/modules/products/product-management.service"
import { invalidateProductCache } from "@/src/server/modules/products/products.cache"

const parseCsv = (raw: string) => {
  const lines = raw.replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.trim())
  if (!lines.length) return [] as Array<Record<string, string>>
  const split = (line: string) => {
    const cells: string[] = []
    let current = ""
    let quoted = false
    for (let i = 0; i < line.length; i++) {
      const char = line[i]
      if (char === '"') {
        if (quoted && line[i + 1] === '"') {
          current += '"'
          i += 1
        } else {
          quoted = !quoted
        }
      } else if (char === "," && !quoted) {
        cells.push(current)
        current = ""
      } else {
        current += char
      }
    }
    cells.push(current)
    return cells.map((cell) => cell.trim())
  }
  const headers = split(lines[0]).map((header) => header.trim())
  return lines.slice(1).map((line) => {
    const cells = split(line)
    return Object.fromEntries(headers.map((header, index) => [header, cells[index] ?? ""]))
  })
}

export async function POST(request: NextRequest) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const denied = requirePermission(auth.user.role, "products.create")
  if (denied) return denied
  try {
    const contentType = request.headers.get("content-type") ?? ""
    let rows: Array<Record<string, string>> = []
    if (contentType.includes("application/json")) {
      const body = await request.json()
      rows = Array.isArray(body.rows) ? body.rows : []
    } else {
      const form = await request.formData()
      const file = form.get("file")
      if (!(file instanceof File)) return fail("CSV file is required", 422)
      rows = parseCsv(await file.text())
    }
    if (!rows.length) return fail("No product rows found", 422)
    const report = await importProductsFromRows(rows, auth.user.sub)
    await invalidateProductCache()
    return ok(report, "Import completed")
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Import failed", 400)
  }
}

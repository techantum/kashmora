import { NextRequest } from "next/server"
import { fail, ok } from "@/src/server/core/http/response"
import { env } from "@/src/server/core/config/env"
import { expireReservations, refreshAllBatchStatuses } from "@/src/server/modules/inventory/inventory.service"

const authorize = (request: NextRequest) => {
  const incoming = request.headers.get("x-internal-job-secret")
  return Boolean(env.INTERNAL_JOB_SECRET && incoming && incoming === env.INTERNAL_JOB_SECRET)
}

export async function POST(request: NextRequest) {
  if (!authorize(request)) return fail("Forbidden", 403)
  await refreshAllBatchStatuses()
  const reservations = await expireReservations()
  return ok(reservations, "Inventory expiry job completed")
}

import { NextRequest } from "next/server"
import { fail, ok } from "@/src/server/core/http/response"
import { requireAuth } from "@/src/server/middleware/auth"
import { requirePermission } from "@/src/server/middleware/rbac"
import {
  deleteSynonym,
  getDiscoverySettings,
  listLandings,
  listSearchLogs,
  listSynonyms,
  saveDiscoverySettings,
  saveLanding,
  saveSynonym,
} from "@/src/server/modules/discovery/discovery.config"
import { invalidateDiscoveryCatalog } from "@/src/server/modules/discovery/discovery.catalog"
import type { DiscoverySettings } from "@/src/server/modules/discovery/discovery.types"

export async function GET(request: NextRequest) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const denied = requirePermission(auth.user.role, "settings.read")
  if (denied) return denied
  const unsuccessful = request.nextUrl.searchParams.get("unsuccessful") === "true"
  const [settings, synonyms, landings, searches] = await Promise.all([
    getDiscoverySettings(),
    listSynonyms(),
    listLandings(),
    listSearchLogs(unsuccessful),
  ])
  return ok({ settings, synonyms, landings, searches }, "Discovery settings")
}

export async function PUT(request: NextRequest) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const denied = requirePermission(auth.user.role, "settings.update")
  if (denied) return denied
  try {
    const body = await request.json()
    if (body.settings) {
      const settings = await saveDiscoverySettings(body.settings as DiscoverySettings)
      invalidateDiscoveryCatalog()
      return ok({ settings }, "Discovery settings saved")
    }
    if (body.synonym) {
      return ok({ synonyms: await saveSynonym(body.synonym) }, "Synonym saved")
    }
    if (body.deleteSynonymId) {
      return ok({ synonyms: await deleteSynonym(String(body.deleteSynonymId)) }, "Synonym deleted")
    }
    if (body.landing) {
      return ok({ landing: await saveLanding(body.landing) }, "Landing page saved")
    }
    return fail("Nothing to save", 400)
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not save discovery settings", 400)
  }
}

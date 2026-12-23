import { pgQuery } from "@/src/server/db/pg"
import { mergeReturnPolicy, type ReturnPolicyConfig } from "@/lib/return-policy"

const mapRow = (row: Record<string, unknown> | undefined): ReturnPolicyConfig =>
  mergeReturnPolicy({
    requestPeriodDays: Number(row?.requestPeriodDays ?? 7),
    unopenedProducts: String(row?.unopenedProducts ?? ""),
    openedCosmetics: String(row?.openedCosmetics ?? ""),
    usedProducts: String(row?.usedProducts ?? ""),
    damagedProducts: String(row?.damagedProducts ?? ""),
    leakingProducts: String(row?.leakingProducts ?? ""),
    incorrectItems: String(row?.incorrectItems ?? ""),
    expiredProducts: String(row?.expiredProducts ?? ""),
    missingProducts: String(row?.missingProducts ?? ""),
    requiredEvidence: String(row?.requiredEvidence ?? ""),
    refundTimelines: String(row?.refundTimelines ?? ""),
    replacementEligibility: String(row?.replacementEligibility ?? ""),
    supportProcedure: String(row?.supportProcedure ?? ""),
    updatedAt: row?.updatedAt ? String(row.updatedAt) : null,
  })

export const getReturnPolicy = async (): Promise<ReturnPolicyConfig> => {
  try {
    const rows = await pgQuery<Array<Record<string, unknown>>>(
      `SELECT * FROM return_policy_config WHERE id = 'default' LIMIT 1`,
    )
    return mapRow(rows[0])
  } catch {
    return mergeReturnPolicy()
  }
}

export const saveReturnPolicy = async (input: Partial<ReturnPolicyConfig>, actorId?: string | null) => {
  const next = mergeReturnPolicy(input)
  const rows = await pgQuery<Array<Record<string, unknown>>>(
    `
      INSERT INTO return_policy_config (
        id, "requestPeriodDays", "unopenedProducts", "openedCosmetics", "usedProducts",
        "damagedProducts", "leakingProducts", "incorrectItems", "expiredProducts", "missingProducts",
        "requiredEvidence", "refundTimelines", "replacementEligibility", "supportProcedure",
        "updatedAt", "updatedBy"
      )
      VALUES (
        'default', $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, now(), $14
      )
      ON CONFLICT (id) DO UPDATE SET
        "requestPeriodDays" = EXCLUDED."requestPeriodDays",
        "unopenedProducts" = EXCLUDED."unopenedProducts",
        "openedCosmetics" = EXCLUDED."openedCosmetics",
        "usedProducts" = EXCLUDED."usedProducts",
        "damagedProducts" = EXCLUDED."damagedProducts",
        "leakingProducts" = EXCLUDED."leakingProducts",
        "incorrectItems" = EXCLUDED."incorrectItems",
        "expiredProducts" = EXCLUDED."expiredProducts",
        "missingProducts" = EXCLUDED."missingProducts",
        "requiredEvidence" = EXCLUDED."requiredEvidence",
        "refundTimelines" = EXCLUDED."refundTimelines",
        "replacementEligibility" = EXCLUDED."replacementEligibility",
        "supportProcedure" = EXCLUDED."supportProcedure",
        "updatedAt" = now(),
        "updatedBy" = EXCLUDED."updatedBy"
      RETURNING *
    `,
    [
      next.requestPeriodDays,
      next.unopenedProducts,
      next.openedCosmetics,
      next.usedProducts,
      next.damagedProducts,
      next.leakingProducts,
      next.incorrectItems,
      next.expiredProducts,
      next.missingProducts,
      next.requiredEvidence,
      next.refundTimelines,
      next.replacementEligibility,
      next.supportProcedure,
      actorId ?? null,
    ],
  )
  return mapRow(rows[0])
}

export const getProductReturnEligibility = async (productIds: string[]) => {
  const ids = [...new Set(productIds.map((id) => String(id ?? "").trim()).filter(Boolean))]
  if (!ids.length) return [] as Array<{ productId: string; allowReturn: boolean }>
  const rows = await pgQuery<Array<{ id: string; allowReturn: boolean | null }>>(
    `SELECT id, "allowReturn" FROM "Product" WHERE id = ANY($1::text[])`,
    [ids],
  )
  const byId = new Map(rows.map((row) => [row.id, row.allowReturn !== false]))
  return ids.map((productId) => ({ productId, allowReturn: byId.get(productId) !== false }))
}

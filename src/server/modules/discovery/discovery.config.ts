import { randomUUID } from "crypto"
import { pgQuery } from "@/src/server/db/pg"
import { listSettings, upsertSetting } from "@/src/server/modules/settings/settings.service"
import { defaultSettings } from "./discovery.engine"
import {
  DISCOVERY_SORTS,
  FILTER_KEYS,
  LANDING_SLUGS,
  type DiscoveryLanding,
  type DiscoverySettings,
  type DiscoverySort,
  type FilterKey,
} from "./discovery.types"

const SETTINGS_GROUP = "discovery"
const SETTINGS_KEY = "config"

export const getDiscoverySettings = async (): Promise<DiscoverySettings> => {
  const fallback = defaultSettings()
  try {
    const rows = await listSettings(SETTINGS_GROUP)
    const stored = rows.find((row) => row.key === SETTINGS_KEY)?.valueJson as Partial<DiscoverySettings> | undefined
    if (!stored) return fallback
    return {
      defaultSort: DISCOVERY_SORTS.includes(stored.defaultSort as DiscoverySort) ? stored.defaultSort as DiscoverySort : fallback.defaultSort,
      pageSize: Math.min(48, Math.max(4, Number(stored.pageSize) || fallback.pageSize)),
      filters: FILTER_KEYS.map((key, index) => {
        const match = stored.filters?.find((item) => item.key === key)
        return {
          key,
          visible: match?.visible !== false,
          order: Number.isFinite(match?.order) ? Number(match?.order) : index,
          categorySlugs: Array.isArray(match?.categorySlugs) ? match!.categorySlugs.map(String) : [],
        }
      }),
      card: { ...fallback.card, ...(stored.card ?? {}) },
      badges: stored.badges?.length ? stored.badges : fallback.badges,
    }
  } catch {
    return fallback
  }
}

export const saveDiscoverySettings = async (input: DiscoverySettings) => {
  const next = {
    ...defaultSettings(),
    ...input,
    filters: FILTER_KEYS.map((key, index) => {
      const match = input.filters?.find((item) => item.key === key)
      return {
        key,
        visible: match?.visible !== false,
        order: Number.isFinite(match?.order) ? Number(match?.order) : index,
        categorySlugs: Array.isArray(match?.categorySlugs) ? match.categorySlugs.map(String) : [],
      }
    }),
  }
  await upsertSetting({ group: SETTINGS_GROUP, key: SETTINGS_KEY, valueJson: next })
  return getDiscoverySettings()
}

export const listSynonyms = async () => {
  try {
    return await pgQuery<Array<{ id: string; term: string; synonyms: string[]; isActive: boolean }>>(
      `SELECT id, term, synonyms, "isActive" FROM discovery_synonym ORDER BY term ASC`,
    )
  } catch {
    return []
  }
}

export const saveSynonym = async (input: { id?: string; term: string; synonyms: string[]; isActive?: boolean }) => {
  const term = input.term.trim()
  if (!term) throw new Error("Synonym term is required")
  const synonyms = [...new Set(input.synonyms.map((item) => item.trim()).filter(Boolean))]
  const id = input.id?.trim() || randomUUID()
  await pgQuery(
    `
      INSERT INTO discovery_synonym (id, term, synonyms, "isActive", "updatedAt")
      VALUES ($1, $2, $3::text[], $4, now())
      ON CONFLICT (id) DO UPDATE
      SET term = EXCLUDED.term, synonyms = EXCLUDED.synonyms, "isActive" = EXCLUDED."isActive", "updatedAt" = now()
    `,
    [id, term, synonyms, input.isActive !== false],
  )
  return listSynonyms()
}

export const deleteSynonym = async (id: string) => {
  await pgQuery(`DELETE FROM discovery_synonym WHERE id = $1`, [id])
  return listSynonyms()
}

export const listLandings = async () => {
  try {
    const rows = await pgQuery<DiscoveryLanding[]>(
      `SELECT slug, title, intro, description, banner, "seoTitle", "metaDescription", "defaultSort", "relatedProductIds", "isPublished" FROM discovery_landing ORDER BY slug ASC`,
    )
    return rows.map(normalizeLanding)
  } catch {
    return LANDING_SLUGS.map((slug) => normalizeLanding({ slug, title: slug, defaultSort: "recommended", relatedProductIds: [], isPublished: true }))
  }
}

export const getLanding = async (slug: string) => {
  const rows = await listLandings()
  return rows.find((item) => item.slug === slug) ?? null
}

export const saveLanding = async (input: Partial<DiscoveryLanding> & { slug: string }) => {
  const current = (await getLanding(input.slug)) ?? normalizeLanding({ slug: input.slug, title: input.slug })
  const next = normalizeLanding({ ...current, ...input, slug: input.slug })
  await pgQuery(
    `
      INSERT INTO discovery_landing (slug, title, intro, description, banner, "seoTitle", "metaDescription", "defaultSort", "relatedProductIds", "isPublished", "updatedAt")
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::text[],$10, now())
      ON CONFLICT (slug) DO UPDATE SET
        title = EXCLUDED.title,
        intro = EXCLUDED.intro,
        description = EXCLUDED.description,
        banner = EXCLUDED.banner,
        "seoTitle" = EXCLUDED."seoTitle",
        "metaDescription" = EXCLUDED."metaDescription",
        "defaultSort" = EXCLUDED."defaultSort",
        "relatedProductIds" = EXCLUDED."relatedProductIds",
        "isPublished" = EXCLUDED."isPublished",
        "updatedAt" = now()
    `,
    [next.slug, next.title, next.intro, next.description, next.banner, next.seoTitle, next.metaDescription, next.defaultSort, next.relatedProductIds, next.isPublished],
  )
  return getLanding(next.slug)
}

export const logSearch = async (query: string, resultCount: number, source = "search") => {
  const normalizedQuery = query.trim().toLowerCase()
  if (!normalizedQuery) return
  try {
    await pgQuery(
      `INSERT INTO discovery_search_log (id, query, "normalizedQuery", "resultCount", unsuccessful, source) VALUES ($1,$2,$3,$4,$5,$6)`,
      [randomUUID(), query.trim(), normalizedQuery, resultCount, resultCount === 0, source],
    )
  } catch {
    /* Search tracking must not break storefront search. */
  }
}

export const listSearchLogs = async (unsuccessfulOnly = false) => {
  try {
    return await pgQuery<Array<{ query: string; resultCount: number; unsuccessful: boolean; createdAt: string; hits: number }>>(
      `
        SELECT "normalizedQuery" AS query, MAX("resultCount") AS "resultCount", BOOL_OR(unsuccessful) AS unsuccessful,
               MAX("createdAt") AS "createdAt", COUNT(*)::int AS hits
        FROM discovery_search_log
        WHERE ($1::boolean = false OR unsuccessful = true)
        GROUP BY "normalizedQuery"
        ORDER BY MAX("createdAt") DESC
        LIMIT 100
      `,
      [unsuccessfulOnly],
    )
  } catch {
    return []
  }
}

export const listPopularSearches = async () => {
  try {
    const rows = await pgQuery<Array<{ query: string; hits: number }>>(
      `
        SELECT "normalizedQuery" AS query, COUNT(*)::int AS hits
        FROM discovery_search_log
        WHERE unsuccessful = false
        GROUP BY "normalizedQuery"
        ORDER BY hits DESC, MAX("createdAt") DESC
        LIMIT 8
      `,
    )
    return rows.map((row) => row.query)
  } catch {
    return []
  }
}

const normalizeLanding = (row: Partial<DiscoveryLanding> & { slug: string }): DiscoveryLanding => ({
  slug: row.slug,
  title: row.title || row.slug,
  intro: row.intro ?? null,
  description: row.description ?? null,
  banner: row.banner ?? null,
  seoTitle: row.seoTitle ?? null,
  metaDescription: row.metaDescription ?? null,
  defaultSort: DISCOVERY_SORTS.includes(row.defaultSort as DiscoverySort) ? row.defaultSort as DiscoverySort : "recommended",
  relatedProductIds: Array.isArray(row.relatedProductIds) ? row.relatedProductIds.map(String) : [],
  isPublished: row.isPublished !== false,
})

export const isFilterKey = (value: string): value is FilterKey => FILTER_KEYS.includes(value as FilterKey)

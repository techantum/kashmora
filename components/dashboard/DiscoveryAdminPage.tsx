"use client"

import { useEffect, useState } from "react"
import { authedFetch } from "@/lib/dashboard-fetch"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { DiscoveryLanding, DiscoverySettings } from "@/src/server/modules/discovery/discovery.types"
import { FILTER_LABELS } from "@/src/server/modules/discovery/discovery.types"
import { SORT_OPTIONS } from "@/lib/discovery"

type Synonym = { id: string; term: string; synonyms: string[]; isActive: boolean }
type SearchRow = { query: string; resultCount: number; unsuccessful: boolean; hits: number; createdAt: string }

export function DiscoveryAdminPage() {
  const [settings, setSettings] = useState<DiscoverySettings | null>(null)
  const [synonyms, setSynonyms] = useState<Synonym[]>([])
  const [landings, setLandings] = useState<DiscoveryLanding[]>([])
  const [searches, setSearches] = useState<SearchRow[]>([])
  const [term, setTerm] = useState("")
  const [alias, setAlias] = useState("")
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")

  const load = async () => {
    const data = await authedFetch<{ settings: DiscoverySettings; synonyms: Synonym[]; landings: DiscoveryLanding[]; searches: SearchRow[] }>("/api/admin/discovery?unsuccessful=true")
    setSettings(data.settings)
    setSynonyms(data.synonyms)
    setLandings(data.landings)
    setSearches(data.searches)
  }

  useEffect(() => { load().catch((err) => setError(err instanceof Error ? err.message : "Unable to load discovery settings")) }, [])

  const save = async (body: unknown, okMessage: string) => {
    setError("")
    const response = await fetch("/api/admin/discovery", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${localStorage.getItem("storefront_access_token") || ""}`,
      },
      body: JSON.stringify(body),
    })
    const result = await response.json()
    if (!response.ok || !result.success) throw new Error(result.message || "Save failed")
    setMessage(okMessage)
    await load()
  }

  if (!settings) return <p className="p-6 text-sm">{error || "Loading discovery settings…"}</p>

  return (
    <div className="space-y-8 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold">Product discovery</h1>
        <p className="mt-1 text-sm text-muted-foreground">Manage filters, sorting, product cards, synonyms, badges and landing pages.</p>
      </div>
      {message ? <p className="text-sm text-green-700">{message}</p> : null}
      {error ? <p className="text-sm text-red-700">{error}</p> : null}

      <section className="space-y-3 rounded-xl border p-4">
        <h2 className="font-semibold">Default sorting</h2>
        <select className="h-10 rounded-md border px-3 text-sm" value={settings.defaultSort} onChange={(event) => setSettings({ ...settings, defaultSort: event.target.value as DiscoverySettings["defaultSort"] })}>
          {SORT_OPTIONS.map((option) => <option key={option.slug} value={option.slug}>{option.name}</option>)}
        </select>
      </section>

      <section className="space-y-3 rounded-xl border p-4">
        <h2 className="font-semibold">Filter visibility and order</h2>
        <div className="space-y-2">
          {[...settings.filters].sort((a, b) => a.order - b.order).map((filter) => (
            <div key={filter.key} className="grid gap-2 rounded-md border p-3 sm:grid-cols-[1fr_80px_1fr_auto] sm:items-center">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={filter.visible} onChange={(event) => setSettings({
                  ...settings,
                  filters: settings.filters.map((item) => item.key === filter.key ? { ...item, visible: event.target.checked } : item),
                })} />
                {FILTER_LABELS[filter.key]}
              </label>
              <Input type="number" value={filter.order} onChange={(event) => setSettings({
                ...settings,
                filters: settings.filters.map((item) => item.key === filter.key ? { ...item, order: Number(event.target.value) } : item),
              })} />
              <Input placeholder="Category slugs, comma separated" value={filter.categorySlugs.join(", ")} onChange={(event) => setSettings({
                ...settings,
                filters: settings.filters.map((item) => item.key === filter.key ? { ...item, categorySlugs: event.target.value.split(",").map((part) => part.trim()).filter(Boolean) } : item),
              })} />
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3 rounded-xl border p-4">
        <h2 className="font-semibold">Product card attributes</h2>
        <div className="grid gap-2 sm:grid-cols-3">
          {Object.entries(settings.card).map(([key, value]) => (
            <label key={key} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={value} onChange={(event) => setSettings({ ...settings, card: { ...settings.card, [key]: event.target.checked } })} />
              {key}
            </label>
          ))}
        </div>
      </section>

      <section className="space-y-3 rounded-xl border p-4">
        <h2 className="font-semibold">Product badges</h2>
        {settings.badges.map((badge, index) => (
          <label key={badge.key} className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={badge.enabled} onChange={(event) => {
              const badges = [...settings.badges]
              badges[index] = { ...badge, enabled: event.target.checked }
              setSettings({ ...settings, badges })
            }} />
            <Input value={badge.label} onChange={(event) => {
              const badges = [...settings.badges]
              badges[index] = { ...badge, label: event.target.value }
              setSettings({ ...settings, badges })
            }} />
          </label>
        ))}
      </section>

      <Button onClick={() => save({ settings }, "Discovery settings saved").catch((err) => setError(err.message))}>Save discovery settings</Button>

      <section className="space-y-3 rounded-xl border p-4">
        <h2 className="font-semibold">Search synonyms</h2>
        <div className="flex flex-wrap gap-2">
          <Input placeholder="Term" value={term} onChange={(event) => setTerm(event.target.value)} />
          <Input placeholder="Synonyms, comma separated" value={alias} onChange={(event) => setAlias(event.target.value)} />
          <Button type="button" onClick={() => save({ synonym: { term, synonyms: alias.split(",").map((item) => item.trim()).filter(Boolean) } }, "Synonym saved").then(() => { setTerm(""); setAlias("") }).catch((err) => setError(err.message))}>Add synonym</Button>
        </div>
        <ul className="space-y-2 text-sm">
          {synonyms.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3 border-b py-2">
              <span><strong>{item.term}</strong> — {item.synonyms.join(", ")}</span>
              <button type="button" className="text-xs underline" onClick={() => save({ deleteSynonymId: item.id }, "Synonym deleted").catch((err) => setError(err.message))}>Delete</button>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-4 rounded-xl border p-4">
        <h2 className="font-semibold">Landing pages</h2>
        {landings.map((landing, index) => (
          <div key={landing.slug} className="space-y-2 rounded-md border p-3">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">{landing.slug}</p>
            <Input value={landing.title} onChange={(event) => {
              const next = [...landings]
              next[index] = { ...landing, title: event.target.value }
              setLandings(next)
            }} />
            <Input value={landing.intro ?? ""} placeholder="Intro" onChange={(event) => {
              const next = [...landings]
              next[index] = { ...landing, intro: event.target.value }
              setLandings(next)
            }} />
            <Input value={landing.seoTitle ?? ""} placeholder="SEO title" onChange={(event) => {
              const next = [...landings]
              next[index] = { ...landing, seoTitle: event.target.value }
              setLandings(next)
            }} />
            <Input value={landing.metaDescription ?? ""} placeholder="Meta description" onChange={(event) => {
              const next = [...landings]
              next[index] = { ...landing, metaDescription: event.target.value }
              setLandings(next)
            }} />
            <Button type="button" variant="outline" onClick={() => save({ landing }, "Landing page saved").catch((err) => setError(err.message))}>Save {landing.title}</Button>
          </div>
        ))}
      </section>

      <section className="space-y-3 rounded-xl border p-4">
        <h2 className="font-semibold">Unsuccessful searches</h2>
        {searches.length === 0 ? <p className="text-sm text-muted-foreground">No unsuccessful searches have been recorded yet.</p> : (
          <ul className="space-y-2 text-sm">
            {searches.map((item) => <li key={item.query}>{item.query} · {item.hits} searches</li>)}
          </ul>
        )}
      </section>
    </div>
  )
}

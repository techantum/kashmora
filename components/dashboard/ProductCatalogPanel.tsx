"use client"

import { useEffect, useState } from "react"
import { authedFetch } from "@/lib/dashboard-fetch"

type Attr = {
  id: string
  name: string
  fieldType: string
  isRequired: boolean
  isMultiple: boolean
  masterGroupKey?: string | null
  options?: string[]
  inherited?: boolean
}

type MasterValue = { id: string; label: string; groupKey: string }

export function ProductCatalogPanel({
  productId,
  categoryId,
  readOnly = false,
}: {
  productId?: string
  categoryId?: string
  readOnly?: boolean
}) {
  const [attributes, setAttributes] = useState<Attr[]>([])
  const [values, setValues] = useState<Record<string, string>>({})
  const [masters, setMasters] = useState<MasterValue[]>([])
  const [selectedMasters, setSelectedMasters] = useState<string[]>([])
  const [message, setMessage] = useState("")

  useEffect(() => {
    if (!categoryId) {
      setAttributes([])
      return
    }
    fetch(`/api/v1/attributes?categoryId=${encodeURIComponent(categoryId)}`)
      .then((r) => r.json())
      .then((res) => setAttributes(Array.isArray(res.data) ? res.data : []))
      .catch(() => setAttributes([]))
  }, [categoryId])

  useEffect(() => {
    fetch("/api/v1/master/all?activeOnly=true")
      .then((r) => r.json())
      .then((res) => {
        const groups = (res.data as Array<{ key: string; values: Array<{ id: string; label: string }> }>) ?? []
        setMasters(
          groups
            .filter((group) => ["SKIN_TYPE", "HAIR_TYPE", "SKIN_CONCERN", "HAIR_CONCERN", "BODY_CONCERN"].includes(group.key))
            .flatMap((group) => group.values.map((value) => ({ ...value, groupKey: group.key }))),
        )
      })
      .catch(() => setMasters([]))
  }, [])

  useEffect(() => {
    if (!productId) return
    authedFetch<{ attributes: Array<{ attributeId: string; value: string }>; masters: Array<{ id: string }> }>(
      `/api/v1/products/${productId}/catalog`,
    )
      .then((data) => {
        setValues(Object.fromEntries(data.attributes.map((item) => [item.attributeId, item.value])))
        setSelectedMasters(data.masters.map((item) => item.id))
      })
      .catch(() => undefined)
  }, [productId])

  const save = async () => {
    if (!productId) return
    setMessage("")
    try {
      await authedFetch(`/api/v1/products/${productId}/catalog`, {
        method: "PUT",
        body: JSON.stringify({
          attributes: attributes.map((attribute) => ({ attributeId: attribute.id, value: values[attribute.id] ?? "" })),
          masterValueIds: selectedMasters,
        }),
      })
      setMessage("Catalog attributes saved.")
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save catalog attributes")
    }
  }

  if (!categoryId && !productId) return null

  return (
    <div className="md:col-span-3 space-y-3 rounded-2xl border border-border bg-white p-4 shadow-sm">
      <div>
        <p className="font-semibold text-foreground">Beauty attributes and shop-by facets</p>
        <p className="text-xs text-muted-foreground">Fields come from the selected category and its parents.</p>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {attributes.map((attribute) => (
          <label key={attribute.id} className="text-sm">
            {attribute.name}
            {attribute.inherited ? " (inherited)" : ""}
            {attribute.isRequired ? " *" : ""}
            {attribute.fieldType === "boolean" ? (
              <select disabled={readOnly} value={values[attribute.id] ?? ""} onChange={(e) => setValues((current) => ({ ...current, [attribute.id]: e.target.value }))} className="mt-1 w-full rounded-lg border px-3 py-2">
                <option value="">Select</option>
                <option value="true">Yes</option>
                <option value="false">No</option>
              </select>
            ) : (
              <input
                disabled={readOnly}
                value={values[attribute.id] ?? ""}
                onChange={(e) => setValues((current) => ({ ...current, [attribute.id]: e.target.value }))}
                className="mt-1 w-full rounded-lg border px-3 py-2"
                placeholder={attribute.masterGroupKey || attribute.fieldType}
              />
            )}
          </label>
        ))}
      </div>
      <div className="grid max-h-40 gap-2 overflow-y-auto sm:grid-cols-3">
        {masters.map((item) => (
          <label key={item.id} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              disabled={readOnly}
              checked={selectedMasters.includes(item.id)}
              onChange={() => setSelectedMasters((current) => current.includes(item.id) ? current.filter((id) => id !== item.id) : [...current, item.id])}
            />
            {item.label}
          </label>
        ))}
      </div>
      {!readOnly && productId && (
        <button type="button" onClick={() => void save()} className="rounded-full bg-primary-strong px-4 py-2 text-xs font-semibold uppercase text-white">
          Save catalog attributes
        </button>
      )}
      {message && <p className="text-sm text-muted-foreground">{message}</p>}
    </div>
  )
}

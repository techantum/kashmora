"use client"

import { useEffect, useState } from "react"
import { authedFetch } from "@/lib/dashboard-fetch"
import { DEFAULT_RETURN_POLICY, RETURN_POLICY_SECTIONS, type ReturnPolicyConfig } from "@/lib/return-policy"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

export default function ReturnPolicyFieldsEditor() {
  const [policy, setPolicy] = useState<ReturnPolicyConfig>(DEFAULT_RETURN_POLICY)
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")

  useEffect(() => {
    authedFetch<ReturnPolicyConfig>("/api/admin/return-policy")
      .then(setPolicy)
      .catch((err: Error) => setError(err.message))
  }, [])

  const save = async () => {
    setError("")
    setMessage("")
    const response = await fetch("/api/admin/return-policy", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${localStorage.getItem("storefront_access_token") || ""}`,
      },
      body: JSON.stringify(policy),
    })
    const result = await response.json()
    if (!response.ok || result.success === false) {
      setError(result.message || "Unable to save return policy")
      return
    }
    setPolicy(result.data)
    setMessage("Return policy saved")
  }

  return (
    <Card className="space-y-4 border-border p-6">
      <div>
        <Label className="text-sm font-semibold">Configurable return policy</Label>
        <p className="mt-1 text-xs text-muted-foreground">These fields appear on the returns page and drive the return request period. Confirm the wording with the business before publishing.</p>
      </div>
      <div>
        <Label className="text-xs">Return request period (days)</Label>
        <Input
          type="number"
          min={1}
          max={90}
          value={policy.requestPeriodDays}
          onChange={(e) => setPolicy({ ...policy, requestPeriodDays: Number(e.target.value) || 1 })}
          className="mt-1 h-8 text-sm"
        />
      </div>
      {RETURN_POLICY_SECTIONS.map((section) => (
        <div key={section.key}>
          <Label className="text-xs">{section.title}</Label>
          <Textarea
            value={String(policy[section.key] ?? "")}
            onChange={(e) => setPolicy({ ...policy, [section.key]: e.target.value })}
            className="mt-1 min-h-[80px] text-sm"
          />
        </div>
      ))}
      {error && <p className="text-sm text-red-700">{error}</p>}
      {message && <p className="text-sm text-green-800">{message}</p>}
      <button type="button" onClick={() => void save()} className="rounded-full bg-primary-strong px-4 py-2 text-xs font-semibold uppercase text-white">
        Save return policy
      </button>
    </Card>
  )
}

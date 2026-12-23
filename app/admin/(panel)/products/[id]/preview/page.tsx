"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { useParams } from "next/navigation"
import { authedFetch } from "@/lib/dashboard-fetch"

export default function AdminProductPreviewPage() {
  const params = useParams<{ id: string }>()
  const [product, setProduct] = useState<any>(null)
  const [profile, setProfile] = useState<any>(null)
  const [error, setError] = useState("")

  useEffect(() => {
    if (!params.id) return
    Promise.all([
      authedFetch<any>(`/api/v1/products/${params.id}`),
      authedFetch<any>(`/api/v1/products/${params.id}/management`),
    ])
      .then(([row, management]) => {
        setProduct(row.name ? row : row.product ?? row)
        setProfile(management)
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load preview"))
  }, [params.id])

  if (error) return <p className="text-sm text-red-700">{error}</p>
  if (!product || !profile) return <p className="text-sm text-muted-foreground">Loading preview...</p>

  const primary = profile.media?.find((item: any) => item.isPrimary) ?? profile.media?.[0]
  const approvedClaims = (profile.claims ?? []).filter((claim: any) => claim.approved)

  return (
    <section className="mx-auto max-w-5xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Publication preview</p>
          <h1 className="font-melon text-2xl font-bold">{product.name}</h1>
        </div>
        <div className="flex gap-2">
          <Link href={`/admin/products/${product.id}/edit`} className="rounded-full border px-4 py-2 text-xs font-semibold uppercase">Back to edit</Link>
          <Link href={`/product/${product.slug}`} className="rounded-full border px-4 py-2 text-xs font-semibold uppercase">Open storefront</Link>
        </div>
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border bg-white p-4">
          {primary?.url ? <img src={primary.url} alt={primary.alt || product.name} className="w-full rounded-xl object-cover" /> : <p>No primary image</p>}
        </div>
        <div className="space-y-3 rounded-2xl border bg-white p-4">
          <p className="text-sm text-muted-foreground">{profile.shortDescription || "No short description"}</p>
          <p className="text-2xl font-semibold">Rs.{Number(product.price ?? 0).toFixed(2)}</p>
          <p className="text-sm">Status: {product.status}</p>
          <p className="text-sm">SKU: {product.sku}</p>
          <p className="text-sm">Completion: {profile.completionScore}%</p>
          {approvedClaims.length ? (
            <div className="flex flex-wrap gap-2">
              {approvedClaims.map((claim: any) => (
                <span key={claim.claimKey} className="rounded-full border px-2 py-1 text-xs">{claim.label}</span>
              ))}
            </div>
          ) : <p className="text-xs text-muted-foreground">No approved claim badges.</p>}
        </div>
      </div>
      <div className="rounded-2xl border bg-white p-4">
        <h2 className="mb-2 font-semibold">Description</h2>
        <div className="prose prose-sm max-w-none" dangerouslySetInnerHTML={{ __html: product.description || "<p>No description</p>" }} />
      </div>
      {profile.faqs?.filter((faq: any) => faq.isPublished).length ? (
        <div className="rounded-2xl border bg-white p-4">
          <h2 className="mb-2 font-semibold">FAQs</h2>
          {profile.faqs.filter((faq: any) => faq.isPublished).map((faq: any) => (
            <div key={faq.id ?? faq.question} className="border-t py-2">
              <p className="font-medium">{faq.question}</p>
              <p className="text-sm text-muted-foreground">{faq.answer}</p>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  )
}

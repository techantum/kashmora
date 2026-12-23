"use client"

import { useEffect, useState } from "react"
import { productReturnLabel } from "@/lib/return-policy"

export function ReturnEligibilityNote({
  productId,
  allowReturn,
  className = "text-xs text-neutral-600",
}: {
  productId?: string
  allowReturn?: boolean
  className?: string
}) {
  const [resolved, setResolved] = useState<boolean | undefined>(allowReturn)

  useEffect(() => {
    if (allowReturn !== undefined || !productId) {
      setResolved(allowReturn)
      return
    }
    fetch(`/api/v1/return-policy?productIds=${encodeURIComponent(productId)}`)
      .then((response) => response.json())
      .then((payload) => {
        const match = payload?.data?.products?.find((row: { productId: string }) => row.productId === productId)
        setResolved(match ? match.allowReturn !== false : true)
      })
      .catch(() => setResolved(true))
  }, [allowReturn, productId])

  return (
    <p className={className}>
      {productReturnLabel(resolved)}{" "}
      <a href="/returns" className="underline underline-offset-4">Return policy</a>
    </p>
  )
}

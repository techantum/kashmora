"use client"

import { ProductConsolePage } from "@/components/dashboard/ProductConsolePage"
import { ProductAdminListTools } from "@/components/dashboard/ProductAdminListTools"

export default function AdminProductsPage() {
  return (
    <>
      <ProductAdminListTools />
      <ProductConsolePage adminView mode="list" />
    </>
  )
}

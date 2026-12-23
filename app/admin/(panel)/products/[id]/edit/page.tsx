import { ProductManagementForm } from "@/components/dashboard/product-form/ProductManagementForm"

export default async function AdminEditProductPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <ProductManagementForm mode="edit" productId={id} />
}

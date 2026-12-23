import { ProductListing } from "@/components/shop/ProductListing"

export default function ProductsPage() {
  return (
    <ProductListing
      heading="Shop all"
      description="Browse published products with filters for category, concern, price and availability."
      breadcrumbs={[{ href: "/", label: "Home" }, { href: "/products", label: "Shop all" }]}
    />
  )
}

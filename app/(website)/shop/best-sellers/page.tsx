import { DiscoveryLandingPage, discoveryLandingMetadata } from "@/components/shop/DiscoveryLandingPage"

export const generateMetadata = () => discoveryLandingMetadata("best-sellers")
export default function BestSellersPage() {
  return <DiscoveryLandingPage slug="best-sellers" />
}

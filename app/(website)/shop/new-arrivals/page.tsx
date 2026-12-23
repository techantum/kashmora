import { DiscoveryLandingPage, discoveryLandingMetadata } from "@/components/shop/DiscoveryLandingPage"

export const generateMetadata = () => discoveryLandingMetadata("new-arrivals")
export default function NewArrivalsPage() {
  return <DiscoveryLandingPage slug="new-arrivals" />
}

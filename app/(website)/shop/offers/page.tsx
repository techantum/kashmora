import { DiscoveryLandingPage, discoveryLandingMetadata } from "@/components/shop/DiscoveryLandingPage"

export const generateMetadata = () => discoveryLandingMetadata("offers")
export default function OffersPage() {
  return <DiscoveryLandingPage slug="offers" />
}

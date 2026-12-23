import { DiscoveryLandingPage, discoveryLandingMetadata } from "@/components/shop/DiscoveryLandingPage"

export const generateMetadata = () => discoveryLandingMetadata("combos")
export default function CombosPage() {
  return <DiscoveryLandingPage slug="combos" />
}

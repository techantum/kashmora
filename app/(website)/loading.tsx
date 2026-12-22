import { SiteLoader } from "@/components/website/SiteLoader"
import { getBrandTheme } from "@/src/server/modules/site/site-settings"

export default async function WebsiteLoading() {
  const theme = await getBrandTheme()
  return <SiteLoader imageUrl={theme.loaderImageUrl} fallbackImage={theme.logoUrl} />
}

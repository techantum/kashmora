import { normalizeMediaUrl } from "@/lib/storefront-products"

export function SiteLoader({
  imageUrl,
  boot = false,
}: {
  imageUrl?: string | null
  boot?: boolean
}) {
  const src = normalizeMediaUrl(imageUrl) || imageUrl || ""
  return (
    <div
      id={boot ? "site-boot-loader" : undefined}
      className="site-loader site-loader-page"
      role="status"
      aria-live="polite"
    >
      <span className="site-loader-bar" />
      {src ? (
        <img className="site-loader-image" src={src} alt="" />
      ) : (
        <span className="site-loader-ring" />
      )}
      <span className="sr-only">Loading</span>
    </div>
  )
}

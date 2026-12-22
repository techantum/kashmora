import { normalizeMediaUrl } from "@/lib/storefront-products"

const SPARKS = [0, 1, 2, 3, 4, 5, 6, 7]

export function SiteLoader({
  imageUrl,
  fallbackImage,
  boot = false,
}: {
  imageUrl?: string | null
  fallbackImage?: string | null
  boot?: boolean
}) {
  const src =
    normalizeMediaUrl(imageUrl) ||
    imageUrl ||
    normalizeMediaUrl(fallbackImage) ||
    fallbackImage ||
    "/beauty/cosmetics.webp"

  return (
    <div
      id={boot ? "site-boot-loader" : undefined}
      className="site-loader site-loader-page"
      role="status"
      aria-live="polite"
    >
      <span className="site-loader-bar" />
      <div className="site-loader-stage">
        <span className="site-loader-blob site-loader-blob-a" />
        <span className="site-loader-blob site-loader-blob-b" />
        <span className="site-loader-orbit site-loader-orbit-a" />
        <span className="site-loader-orbit site-loader-orbit-b" />
        <span className="site-loader-orbit site-loader-orbit-c" />
        {SPARKS.map((spark) => (
          <span key={spark} className="site-loader-spark" style={{ ["--spark" as string]: spark }} />
        ))}
        <div className="site-loader-core">
          <img className="site-loader-image" src={src} alt="" />
        </div>
      </div>
      <span className="sr-only">Loading</span>
    </div>
  )
}

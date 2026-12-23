const cdnUrl = process.env.NEXT_PUBLIC_CDN_BASE_URL || process.env.CDN_BASE_URL
const cdn = cdnUrl && /^https?:\/\//i.test(cdnUrl) ? new URL(cdnUrl) : null

/** @type {import('next').NextConfig} */
const nextConfig = {
  env: { NEXT_PUBLIC_CDN_ORIGIN: cdn?.origin || "" },
  poweredByHeader: false,
  compress: true,
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      ...(cdn ? [{ protocol: cdn.protocol.slice(0, -1), hostname: cdn.hostname, port: cdn.port }] : []),
      {
        protocol: "http",
        hostname: "127.0.0.1",
      },
    ],
  },
  async redirects() {
    return [
      {
        source: "/product/lip-gloss",
        destination: "/product/velvet-matte-lipstick",
        permanent: true,
      },
      {
        source: "/shop",
        destination: "/products",
        permanent: false,
      },
    ]
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      {
        source: "/api/:path*",
        headers: [
          { key: "Cache-Control", value: "no-store" },
        ],
      },
      {
        source: "/api/v1/uploads/:path*",
        headers: [
          { key: "Cross-Origin-Resource-Policy", value: "cross-origin" },
        ],
      },
    ]
  },
}

export default nextConfig

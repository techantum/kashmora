import { NextResponse } from "next/server"

export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin
  
  // Redirect to the query-parameter-based recovery route
  return NextResponse.redirect(`${baseUrl.replace(/\/$/, "")}/cart/recover?token=${encodeURIComponent(token)}`, 302)
}

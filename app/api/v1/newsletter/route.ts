import { NextRequest, NextResponse } from "next/server"
import { pgQuery } from "@/src/server/db/pg"
import { requireAuth } from "@/src/server/middleware/auth"
import { requirePermission } from "@/src/server/middleware/rbac"
import { z } from "zod"
import { assertRecaptcha } from "@/src/server/modules/security/recaptcha"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null)
    try {
      await assertRecaptcha(body, "NEWSLETTER")
    } catch (error) {
      return NextResponse.json({ success: false, message: error instanceof Error ? error.message : "Security check failed" }, { status: 400 });
    }
    const email = z.string().trim().toLowerCase().email().max(254).safeParse(body?.email)
    if (!email.success) {
      return NextResponse.json({ success: false, message: "Enter a valid email address" }, { status: 400 });
    }

    await pgQuery(
      `
        CREATE TABLE IF NOT EXISTS newsletter_subscribers (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          email text NOT NULL UNIQUE,
          created_at timestamptz NOT NULL DEFAULT now()
        )
      `,
    )

    // ON CONFLICT DO NOTHING prevents throwing an error if the user is already subscribed
    await pgQuery(
      `INSERT INTO newsletter_subscribers (email, created_at) VALUES ($1, now()) ON CONFLICT (email) DO NOTHING`,
      [email.data],
    )

    return NextResponse.json({ success: true, message: "Subscribed successfully" });
  } catch (error) {
    console.error("Newsletter Subscribe Error:", error);
    return NextResponse.json({ success: false, message: "Internal Server Error" }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const forbidden = requirePermission(auth.user.role, "customers.read")
  if (forbidden) return forbidden
  try {
    const rows = await pgQuery(`SELECT id, email, created_at as "createdAt" FROM newsletter_subscribers ORDER BY created_at DESC`);
    return NextResponse.json({ success: true, data: rows });
  } catch (error) {
    if ((error as {code?:string}).code === "42P01") return NextResponse.json({success:true, data:[]})
    console.error("Fetch Newsletter Error:", error);
    return NextResponse.json({ success: false, message: "Internal Server Error" }, { status: 500 });
  }
}

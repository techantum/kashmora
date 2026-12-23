import { NextRequest, NextResponse } from "next/server"
import { pgQuery } from "@/src/server/db/pg"
import { requireAuth } from "@/src/server/middleware/auth"
import { requirePermission } from "@/src/server/middleware/rbac"
import { assertRecaptcha } from "@/src/server/modules/security/recaptcha"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    try {
      await assertRecaptcha(body, "CONTACT");
    } catch (error) {
      return NextResponse.json({ success: false, message: error instanceof Error ? error.message : "Security check failed" }, { status: 400 });
    }
    const { name, email, phone, message } = body;

    if (!name || !email || !message) {
      return NextResponse.json({ success: false, message: "Missing required fields" }, { status: 400 });
    }

    await pgQuery(
      `
        CREATE TABLE IF NOT EXISTS contact_messages (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          name text NOT NULL,
          email text NOT NULL,
          phone text NULL,
          message text NOT NULL,
          status text NOT NULL DEFAULT 'open',
          created_at timestamptz NOT NULL DEFAULT now(),
          updated_at timestamptz NOT NULL DEFAULT now()
        )
      `,
    )

    const rows = await pgQuery<Array<Record<string, unknown>>>(
      `INSERT INTO contact_messages (name, email, phone, message, status, updated_at)
       VALUES ($1,$2,$3,$4,'open', now())
       RETURNING *`,
      [name, email, phone || null, message],
    )
    const contactMessage = rows[0]

    return NextResponse.json({ success: true, data: contactMessage });
  } catch (error) {
    console.error("Contact Form Error Details:", error);
    return NextResponse.json({ success: false, message: "Internal Server Error" }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const forbidden = requirePermission(auth.user.role, "tickets.read")
  if (forbidden) return forbidden
  try {
    const rows = await pgQuery(
      `SELECT id, name, email, phone, message, status, created_at as "createdAt", updated_at as "updatedAt" 
       FROM contact_messages 
       ORDER BY created_at DESC`
    );
    return NextResponse.json({ success: true, data: rows });
  } catch (error) {
    if ((error as {code?:string}).code === "42P01") return NextResponse.json({success:true, data:[]})
    console.error("Fetch Messages Error:", error);
    return NextResponse.json({ success: false, message: "Internal Server Error" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const auth = requireAuth(request)
  if ("status" in auth) return auth
  const forbidden = requirePermission(auth.user.role, "tickets.update")
  if (forbidden) return forbidden
  try {
    const body = await request.json();
    const { id, status } = body;

    if (!id || !status) {
      return NextResponse.json({ success: false, message: "Missing id or status" }, { status: 400 });
    }

    await pgQuery(`UPDATE contact_messages SET status = $1, updated_at = now() WHERE id = $2`, [status, id]);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Update Message Status Error:", error);
    return NextResponse.json({ success: false, message: "Internal Server Error" }, { status: 500 });
  }
}
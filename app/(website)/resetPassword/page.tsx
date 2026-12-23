"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AuthShell, authButton, authField } from "@/components/auth/AuthShell";
import { withRecaptcha } from "@/lib/recaptcha";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const tokenFromQuery = searchParams.get("token") ?? "";
  const [token, setToken] = useState(tokenFromQuery);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(await withRecaptcha("RESET_PASSWORD", { token: token.trim(), password })),
      });
      const json = (await res.json()) as { success?: boolean; message?: string };
      if (!res.ok || json.success === false) {
        setError(json.message ?? "Reset failed");
        return;
      }
      setDone(true);
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Set New Password" footer={<Link href="/login" className="font-semibold text-foreground hover:underline">Back to login</Link>}>
      {done ? (
        <div className="space-y-4 text-center text-sm text-foreground">
          <p>Your password has been updated. You can sign in with the new password.</p>
          <Link href="/login" className={`${authButton} inline-flex items-center justify-center`}>
            Go to login
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {error && <p className="bg-blush px-3 py-2 text-sm text-destructive">{error}</p>}
          <label className="text-xs font-semibold uppercase tracking-wide text-foreground">
            Reset token
            <input value={token} onChange={(e) => setToken(e.target.value)} className={`${authField} mt-1 pl-4 font-mono`} placeholder="Paste token from email" />
          </label>
          <label className="text-xs font-semibold uppercase tracking-wide text-foreground">
            New password
            <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={`${authField} mt-1 pl-4`} />
          </label>
          <label className="text-xs font-semibold uppercase tracking-wide text-foreground">
            Confirm password
            <input type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={`${authField} mt-1 pl-4`} />
          </label>
          <button type="submit" disabled={loading} className={authButton}>
            {loading ? "Updating..." : "Update password"}
          </button>
        </form>
      )}
    </AuthShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="flex min-h-[70vh] items-center justify-center bg-blush text-sm text-muted-foreground">Loading…</div>}>
      <ResetPasswordForm />
    </Suspense>
  );
}

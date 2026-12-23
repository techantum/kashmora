"use client";

import Link from "next/link";
import { useState } from "react";
import { Shield, Mail, Phone } from "lucide-react";
import { OtpVerification } from "@/components/otp/OtpVerification";
import { toast } from "sonner";
import { AuthShell, authButton, authField, authTab } from "@/components/auth/AuthShell";
import { withRecaptcha } from "@/lib/recaptcha";

export default function ForgotPasswordPage() {
  const [method, setMethod] = useState<"email" | "mobile">("email");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [step, setStep] = useState<"request" | "otp" | "new_password" | "done">("request");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(await withRecaptcha("FORGOT_PASSWORD", { email })),
      });
      if (!res.ok) throw new Error("Request failed");
      setStep("done");
      toast.success("Reset link sent to your email");
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(await withRecaptcha("OTP_SEND", { mobile: phone, purpose: "RESET_PASSWORD" })),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      setStep("otp");
      toast.success("Verification code sent to your mobile");
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (code: string) => {
    setStep("new_password");
    (window as any)._otpCode = code;
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(await withRecaptcha("OTP_VERIFY", {
          mobile: phone,
          code: (window as any)._otpCode,
          purpose: "RESET_PASSWORD",
          newPassword,
        })),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      setStep("done");
      toast.success("Password reset successfully");
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Recover Password"
      footer={<>Remembered? <Link href="/login" className="font-semibold text-foreground hover:underline">Back to Login</Link></>}
    >
      {step === "done" ? (
        <div className="text-center">
          <p className="text-sm text-muted-foreground">Success! You can now log in with your new password.</p>
          <Link href="/login" className={`${authButton} mt-6 inline-flex items-center justify-center`}>
            Go to Login
          </Link>
        </div>
      ) : (
        <>
          {step === "request" && (
            <div className="flex gap-1 bg-muted p-1">
              <button type="button" onClick={() => setMethod("email")} className={authTab(method === "email")}>Email</button>
              <button type="button" onClick={() => setMethod("mobile")} className={authTab(method === "mobile")}>Mobile</button>
            </div>
          )}

          {step === "request" && method === "email" && (
            <form className="mt-6 flex flex-col gap-4" onSubmit={handleSendEmail}>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
                <input required type="email" placeholder="Email Address" value={email} onChange={(e) => setEmail(e.target.value)} className={authField} />
              </div>
              <button type="submit" disabled={loading} className={authButton}>{loading ? "Sending..." : "Send Reset Link"}</button>
            </form>
          )}

          {step === "request" && method === "mobile" && (
            <form className="mt-6 flex flex-col gap-4" onSubmit={handleSendOtp}>
              <div className="relative">
                <Phone className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
                <input required placeholder="Mobile Number" value={phone} onChange={(e) => setPhone(e.target.value)} className={authField} />
              </div>
              <button type="submit" disabled={loading} className={authButton}>{loading ? "Sending OTP..." : "Send Verification Code"}</button>
            </form>
          )}

          {step === "otp" && (
            <OtpVerification
              mobile={phone}
              onVerify={handleVerifyOtp}
              onResend={async () => {
                await fetch("/api/auth/otp/send", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify(await withRecaptcha("OTP_SEND", { mobile: phone, purpose: "RESET_PASSWORD" })),
                });
              }}
              isLoading={loading}
              errorMessage={error}
            />
          )}

          {step === "new_password" && (
            <form className="mt-6 flex flex-col gap-4" onSubmit={handleResetPassword}>
              <div className="relative">
                <Shield className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
                <input required type="password" placeholder="New Password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className={authField} />
              </div>
              <button type="submit" disabled={loading} className={authButton}>{loading ? "Resetting..." : "Reset Password"}</button>
            </form>
          )}
        </>
      )}
    </AuthShell>
  );
}

"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { User, Mail, Phone, Lock, Eye, EyeOff, CheckCircle2 } from "lucide-react";
import { OtpVerification } from "./otp/OtpVerification";
import { toast } from "sonner";
import { persistSession } from "@/lib/auth-session";
import { AuthShell, authButton, authField, authTab } from "./auth/AuthShell";
import { withRecaptcha } from "@/lib/recaptcha";

export default function AuthSignupCard() {
  const router = useRouter();
  const [mode, setMode] = useState<"email" | "mobile">("email");
  const [step, setStep] = useState<"form" | "otp" | "success">("form");
  const [showPassword, setShowPassword] = useState(false);
  const [countdown, setCountdown] = useState(5);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (step !== "success") return;

    const interval = setInterval(() => {
      setCountdown((prev) => prev - 1);
    }, 1000);

    return () => clearInterval(interval);
  }, [step]);

  useEffect(() => {
    if (step === "success" && countdown <= 0) {
      router.push("/login");
    }
  }, [countdown, step, router]);

  const handleEmailSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/v1/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(await withRecaptcha("SIGNUP", {
          name: formData.name,
          email: formData.email,
          password: formData.password,
          role: "customer",
        })),
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Signup failed");
      }

      toast.success("Account created successfully!");
      setStep("success");
    } catch (err: any) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(await withRecaptcha("OTP_SEND", { mobile: formData.phone, email: formData.email, purpose: "REGISTER" })),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);

      setStep("otp");
      toast.success("Verification code sent to your mobile");
    } catch (err: any) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (code: string) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(await withRecaptcha("OTP_VERIFY", {
          mobile: formData.phone,
          code,
          purpose: "REGISTER",
          name: formData.name,
          email: formData.email,
        })),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);

      persistSession({
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        role: data.user.role,
        user: data.user,
      });

      toast.success("Account created successfully!");

      setStep("success");

    } catch (err: any) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (step === "success") {
    return (
      <AuthShell title="Account Created" subtitle="Your registration was successful.">
        <div className="flex flex-col items-center text-center">
          <div className="mb-6 flex h-16 w-16 items-center justify-center bg-blush text-primary">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <p className="mb-6 max-w-sm text-sm leading-relaxed text-muted-foreground">
            Welcome, <span className="font-semibold text-foreground">{formData.name || "User"}</span>! You can now log in to continue shopping.
          </p>
          <div className="mb-2 h-1 w-full overflow-hidden bg-muted">
            <div
              className="h-1 bg-primary transition-all duration-1000 ease-linear"
              style={{ width: `${(Math.max(0, Math.min(5, countdown)) / 5) * 100}%` }}
            />
          </div>
          <p className="mb-6 self-end text-xs text-muted-foreground">
            Redirecting in <span className="font-semibold">{Math.max(0, countdown)}s</span>
          </p>
          <button onClick={() => router.push("/login")} className={authButton}>
            Go to Login
          </button>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title={step === "form" ? "Create Account" : "Verify Mobile"}
      footer={<>Already have an account? <Link href="/login" className="font-semibold text-foreground hover:underline">Login</Link></>}
    >
      {step === "form" && (
        <div className="flex gap-1 bg-muted p-1">
          <button type="button" onClick={() => { setMode("email"); setError(""); }} className={authTab(mode === "email")}>
            E-mail
          </button>
          <button type="button" onClick={() => { setMode("mobile"); setError(""); }} className={authTab(mode === "mobile")}>
            Mobile No.
          </button>
        </div>
      )}

      {step === "form" ? (
        mode === "email" ? (
          <form className="mt-6 flex flex-col gap-4" onSubmit={handleEmailSignup}>
            <div className="relative">
              <User className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
              <input required placeholder="Full Name" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className={authField} />
            </div>
            <div className="relative">
              <Mail className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
              <input required type="email" placeholder="Email Address" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} className={authField} />
            </div>
            <div className="relative">
              <Lock className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
              <input required type={showPassword ? "text" : "password"} placeholder="Password" value={formData.password} onChange={(e) => setFormData({ ...formData, password: e.target.value })} className={`${authField} pr-12`} />
              <button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 p-2 text-muted-foreground">
                {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <button type="submit" disabled={loading} className={authButton}>
              {loading ? "Creating..." : "Create Account"}
            </button>
          </form>
        ) : (
          <form className="mt-6 flex flex-col gap-4" onSubmit={handleSendOtp}>
            <div className="relative">
              <User className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
              <input required placeholder="Full Name" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className={authField} />
            </div>
            <div className="relative">
              <Mail className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
              <input required type="email" placeholder="Email Address" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} className={authField} />
            </div>
            <div className="relative">
              <Phone className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
              <input required placeholder="Mobile Number" value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} className={authField} />
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <button type="submit" disabled={loading} className={authButton}>
              {loading ? "Sending code..." : "Register with OTP"}
            </button>
          </form>
        )
      ) : (
        <OtpVerification
          mobile={formData.phone}
          onVerify={handleVerifyOtp}
          onResend={async () => {
            await fetch("/api/auth/otp/send", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(await withRecaptcha("OTP_SEND", { mobile: formData.phone, purpose: "REGISTER" })),
            });
          }}
          isLoading={loading}
          errorMessage={error}
        />
      )}
    </AuthShell>
  );
}

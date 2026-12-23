"use client";

import { useBrandName } from "@/components/providers/brand-provider"

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { persistSession } from "@/lib/auth-session";
import { toggleFavoriteSlug, getFavoriteSlugs } from "@/lib/favorites";
import { toast } from "@/lib/toast";
import { Lock, Mail, Shield, Eye, EyeOff } from "lucide-react";
import { OtpVerification } from "./otp/OtpVerification";
import { AuthShell, authButton, authField, authTab } from "./auth/AuthShell";
import { withRecaptcha } from "@/lib/recaptcha";
import { GoogleLoginButton } from "./auth/GoogleLoginButton";

type Portal = "website" | "admin";

type LoginResponse = {
  success: boolean;
  message: string;
  data?: {
    user: {
      id: string;
      email: string;
      name: string;
      role: string;
    };
    accessToken: string;
    refreshToken: string;
  };
};

export default function AuthLoginCard({
  title,
  portal,
  backLinkHref = "/",
}: {
  title: string;
  portal: Portal;
  backLinkHref?: string;
}) {
  const brandName = useBrandName()
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loginMethod, setLoginMethod] = useState<"password" | "otp">("password");
  const [phone, setPhone] = useState("");
  const [otpStep, setOtpStep] = useState<"phone" | "verify">("phone");

  const getRedirectUrl = () => {
    const next = searchParams.get("next");
    if (portal === "website" && next && next.startsWith("/")) {
      return next;
    }

    if (typeof window !== "undefined") {
      const lastVisited = window.sessionStorage.getItem("storefront_last_visited");
      if (lastVisited && lastVisited.startsWith("/")) {
        return lastVisited;
      }

      if (document.referrer) {
        try {
          const referrerUrl = new URL(document.referrer);
          if (referrerUrl.origin === window.location.origin) {
            const path = referrerUrl.pathname;
            // Exclude authentication-related pages to avoid loops/invalid redirects
            const excludedPaths = [
              "/login",
              "/signup",
              "/forgotPassword",
              "/reset-password",
              "/resetPassword",
            ];
            const isExcluded = excludedPaths.some((p) => path.startsWith(p)) || path.startsWith("/api");

            if (!isExcluded) {
              return referrerUrl.pathname + referrerUrl.search + referrerUrl.hash;
            }
          }
        } catch {
          // ignore parsing errors
        }
      }
    }

    return "/profile";
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(await withRecaptcha("LOGIN", { email, password, portal })),
      });
      const payload = (await response.json()) as LoginResponse;

      if (!response.ok || !payload.success || !payload.data) {
        setError(payload.message || "Login failed");
        return;
      }

      persistSession({
        accessToken: payload.data.accessToken,
        refreshToken: payload.data.refreshToken,
        role: payload.data.user.role,
        user: payload.data.user,
      });

      const pendingSlug = window.localStorage.getItem("storefront_pending_wishlist_slug");
      if (pendingSlug) {
        try {
          const favorites = getFavoriteSlugs();
          if (!favorites.includes(pendingSlug)) {
            await toggleFavoriteSlug(pendingSlug);
            toast.success("Added to favorites", "Product added to your wishlist.");
          }
          window.localStorage.removeItem("storefront_pending_wishlist_slug");
        } catch (e) {
          console.error("Failed to add pending wishlist item:", e);
        }
      }

      if (payload.data.user.role === "admin" || payload.data.user.role === "super_admin") {
        router.push("/admin/dashboard");
      } else {
        router.push(getRedirectUrl());
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : "Unable to login. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(await withRecaptcha("OTP_SEND", { mobile: phone, purpose: "LOGIN" })),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      setOtpStep("verify");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (code: string) => {
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(await withRecaptcha("OTP_VERIFY", { mobile: phone, code, purpose: "LOGIN" })),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);

      persistSession({
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        role: data.user.role,
        user: data.user,
      });

      const pendingSlug = window.localStorage.getItem("storefront_pending_wishlist_slug");
      if (pendingSlug) {
        try {
          const favorites = getFavoriteSlugs();
          if (!favorites.includes(pendingSlug)) {
            await toggleFavoriteSlug(pendingSlug);
            toast.success("Added to favorites", "Product added to your wishlist.");
          }
          window.localStorage.removeItem("storefront_pending_wishlist_slug");
        } catch (e) {
          console.error("Failed to add pending wishlist item:", e);
        }
      }

      if (data.user.role === "admin" || data.user.role === "super_admin") {
        router.push("/admin/dashboard");
      } else {
        router.push(getRedirectUrl());
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };
  return (
    <AuthShell
      title={portal === "admin" ? "Admin Login" : "Login"}
      subtitle={portal === "admin" ? `Sign in to manage ${brandName}` : undefined}
      fullPage={portal === "admin"}
      footer={portal === "website" ? <>New here? <Link href="/signup" className="font-semibold text-foreground hover:underline">Sign up</Link></> : undefined}
    >
      <div className="flex gap-1 bg-muted p-1">
        <button type="button" onClick={() => { setLoginMethod("password"); setError(""); }} className={authTab(loginMethod === "password")}>
          E-mail
        </button>
        <button type="button" onClick={() => { setLoginMethod("otp"); setError(""); }} className={authTab(loginMethod === "otp")}>
          Mobile No.
        </button>
      </div>

      {loginMethod === "password" ? (
        <form className="mt-6 flex flex-col gap-4" onSubmit={handleLogin}>
          <div className="relative">
            <Mail className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
            <input type="email" required autoComplete="email" placeholder="Email Address" value={email} onChange={(e) => setEmail(e.target.value)} className={authField} />
          </div>
          <div className="relative">
            <Lock className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
            <input type={showPassword ? "text" : "password"} required autoComplete="current-password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} className={`${authField} pr-12`} />
            <button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 p-2 text-muted-foreground">
              {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </div>
          <div className="flex justify-end">
            <Link href="/forgotPassword" className="text-xs font-medium text-primary-strong hover:underline">Forgot Password?</Link>
          </div>
          <button type="submit" disabled={loading} className={authButton}>{loading ? "Logging in..." : "Login"}</button>
          {error && <p className="text-center text-sm text-destructive">{error}</p>}
        </form>
      ) : otpStep === "phone" ? (
        <form className="mt-6 flex flex-col gap-4" onSubmit={handleSendOtp}>
          <div className="relative">
            <Shield className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
            <input required placeholder="Mobile Number" value={phone} onChange={(e) => setPhone(e.target.value)} className={authField} />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <button type="submit" disabled={loading} className={authButton}>{loading ? "Sending..." : "Send OTP"}</button>
        </form>
      ) : (
        <OtpVerification
          mobile={phone}
          onVerify={handleVerifyOtp}
          onResend={async () => {
            await fetch("/api/auth/otp/send", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(await withRecaptcha("OTP_SEND", { mobile: phone, purpose: "LOGIN" })),
            });
          }}
          isLoading={loading}
          errorMessage={error}
        />
      )}
      {portal === "website" && (
        <GoogleLoginButton
          disabled={loading}
          onError={setError}
          onSuccess={async (payload) => {
            persistSession({
              accessToken: payload.accessToken,
              refreshToken: payload.refreshToken,
              role: payload.user.role,
              user: payload.user,
            })
            const pendingSlug = window.localStorage.getItem("storefront_pending_wishlist_slug")
            if (pendingSlug) {
              try {
                const favorites = getFavoriteSlugs()
                if (!favorites.includes(pendingSlug)) {
                  await toggleFavoriteSlug(pendingSlug)
                  toast.success("Added to favorites", "Product added to your wishlist.")
                }
                window.localStorage.removeItem("storefront_pending_wishlist_slug")
              } catch (e) {
                console.error("Failed to add pending wishlist item:", e)
              }
            }
            router.push(getRedirectUrl())
          }}
        />
      )}
    </AuthShell>
  );
}

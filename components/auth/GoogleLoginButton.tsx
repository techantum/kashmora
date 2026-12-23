"use client"

import { useEffect, useRef, useState } from "react"
import { withRecaptcha } from "@/lib/recaptcha"

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || ""

type GoogleLoginButtonProps = {
  disabled?: boolean
  onSuccess: (payload: {
    user: { id: string; email: string; name: string; role: string }
    accessToken: string
    refreshToken: string
  }) => void
  onError: (message: string) => void
}

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: { client_id: string; callback: (response: { credential?: string }) => void }) => void
          renderButton: (element: HTMLElement, options: Record<string, unknown>) => void
        }
      }
    }
  }
}

export function GoogleLoginButton({ disabled, onSuccess, onError }: GoogleLoginButtonProps) {
  const host = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return
    const boot = () => {
      if (!window.google || !host.current) return
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: async (response) => {
          if (!response.credential) {
            onError("Google login was cancelled.")
            return
          }
          try {
            const body = await withRecaptcha("GOOGLE_LOGIN", { credential: response.credential, portal: "website" })
            const res = await fetch("/api/v1/auth/google", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            })
            const payload = await res.json()
            if (!res.ok || !payload.success || !payload.data) {
              throw new Error(payload.message || "Google login failed")
            }
            onSuccess(payload.data)
          } catch (error) {
            onError(error instanceof Error ? error.message : "Google login failed")
          }
        },
      })
      host.current.innerHTML = ""
      window.google.accounts.id.renderButton(host.current, {
        theme: "outline",
        size: "large",
        width: 320,
        text: "continue_with",
        shape: "rectangular",
      })
      setReady(true)
    }

    if (window.google) {
      boot()
      return
    }
    const existing = document.querySelector<HTMLScriptElement>("script[data-google-gis='true']")
    if (existing) {
      existing.addEventListener("load", boot, { once: true })
      return
    }
    const script = document.createElement("script")
    script.src = "https://accounts.google.com/gsi/client"
    script.async = true
    script.dataset.googleGis = "true"
    script.onload = boot
    document.head.appendChild(script)
  }, [onError, onSuccess])

  if (!GOOGLE_CLIENT_ID) return null

  return (
    <div className={`mt-5 ${disabled ? "pointer-events-none opacity-60" : ""}`}>
      <div className="mb-4 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        or
        <span className="h-px flex-1 bg-border" />
      </div>
      <div ref={host} className="flex justify-center" />
      {!ready && <p className="text-center text-xs text-muted-foreground">Loading Google sign-in…</p>}
    </div>
  )
}

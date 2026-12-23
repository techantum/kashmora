export const RECAPTCHA_SITE_KEY = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY || ""

type RecaptchaEnterprise = {
  ready: (callback: () => void) => void
  execute: (siteKey: string, options: { action: string }) => Promise<string>
}

declare global {
  interface Window {
    grecaptcha?: { enterprise?: RecaptchaEnterprise }
  }
}

const loadScript = () =>
  new Promise<void>((resolve, reject) => {
    if (!RECAPTCHA_SITE_KEY) {
      resolve()
      return
    }
    if (window.grecaptcha?.enterprise) {
      resolve()
      return
    }
    const existing = document.querySelector<HTMLScriptElement>("script[src*='recaptcha/enterprise.js']")
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true })
      existing.addEventListener("error", () => reject(new Error("Could not load reCAPTCHA")), { once: true })
      const started = Date.now()
      const timer = window.setInterval(() => {
        if (window.grecaptcha?.enterprise) {
          window.clearInterval(timer)
          resolve()
        } else if (Date.now() - started > 8000) {
          window.clearInterval(timer)
          reject(new Error("Could not load reCAPTCHA"))
        }
      }, 50)
      return
    }
    const script = document.createElement("script")
    script.src = `https://www.google.com/recaptcha/enterprise.js?render=${encodeURIComponent(RECAPTCHA_SITE_KEY)}`
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error("Could not load reCAPTCHA"))
    document.head.appendChild(script)
  })

const executeOnce = (enterprise: RecaptchaEnterprise, action: string) =>
  new Promise<string>((resolve, reject) => {
    enterprise.ready(() => {
      enterprise.execute(RECAPTCHA_SITE_KEY, { action }).then(resolve).catch(reject)
    })
  })

export async function loadRecaptcha() {
  if (!RECAPTCHA_SITE_KEY || typeof window === "undefined") return
  await loadScript()
}

export async function getRecaptchaToken(action: string) {
  if (!RECAPTCHA_SITE_KEY || typeof window === "undefined") return ""
  await loadScript()
  const enterprise = window.grecaptcha?.enterprise
  if (!enterprise) throw new Error("reCAPTCHA is unavailable. Please refresh and try again.")
  try {
    return await executeOnce(enterprise, action)
  } catch {
    try {
      return await executeOnce(enterprise, action)
    } catch {
      throw new Error("Security check failed. Please refresh and try again.")
    }
  }
}

export async function withRecaptcha<T extends Record<string, unknown>>(action: string, payload: T) {
  const recaptchaToken = await getRecaptchaToken(action)
  return { ...payload, recaptchaToken, recaptchaAction: action }
}

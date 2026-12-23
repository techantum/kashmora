type RecaptchaBody = {
  recaptchaToken?: unknown
  recaptchaAction?: unknown
}

const siteKey = () => process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY || ""
const minScore = () => {
  const value = Number(process.env.RECAPTCHA_MIN_SCORE || "0.5")
  return Number.isFinite(value) ? value : 0.5
}

const projectId = () => {
  if (process.env.RECAPTCHA_PROJECT_ID) return process.env.RECAPTCHA_PROJECT_ID
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID || process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || process.env.GOOGLE_CLIENT_ID || ""
  return clientId.split("-")[0] || ""
}

async function assessEnterprise(token: string, action: string) {
  const apiKey = process.env.RECAPTCHA_API_KEY || process.env.GOOGLE_CLOUD_API_KEY || ""
  const project = projectId()
  if (!apiKey || !project) return null

  const response = await fetch(
    `https://recaptchaenterprise.googleapis.com/v1/projects/${encodeURIComponent(project)}/assessments?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event: {
          token,
          expectedAction: action,
          siteKey: siteKey(),
        },
      }),
    },
  )
  const data = (await response.json()) as {
    tokenProperties?: { valid?: boolean; action?: string }
    riskAnalysis?: { score?: number }
    error?: { message?: string }
  }
  if (!response.ok) {
    throw new Error(data.error?.message || "reCAPTCHA verification failed")
  }
  if (!data.tokenProperties?.valid) throw new Error("Security check failed. Please try again.")
  if (data.tokenProperties.action && data.tokenProperties.action !== action) {
    throw new Error("Security check failed. Please try again.")
  }
  if ((data.riskAnalysis?.score ?? 0) < minScore()) {
    throw new Error("Security check failed. Please try again.")
  }
  return true
}

async function assessClassic(token: string) {
  const secret = process.env.RECAPTCHA_SECRET_KEY || ""
  if (!secret || secret === siteKey()) return null
  const params = new URLSearchParams({ secret, response: token })
  const response = await fetch("https://www.google.com/recaptcha/api/siteverify", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params,
  })
  const data = (await response.json()) as { success?: boolean; score?: number }
  if (!data.success) throw new Error("Security check failed. Please try again.")
  if (typeof data.score === "number" && data.score < minScore()) {
    throw new Error("Security check failed. Please try again.")
  }
  return true
}

export async function assertRecaptcha(body: unknown, expectedAction: string) {
  if (!siteKey()) return
  const payload = (body ?? {}) as RecaptchaBody
  const token = typeof payload.recaptchaToken === "string" ? payload.recaptchaToken.trim() : ""
  if (!token) throw new Error("Security check failed. Please refresh and try again.")

  const enterprise = await assessEnterprise(token, expectedAction)
  if (enterprise) return
  const classic = await assessClassic(token)
  if (classic) return

  if (process.env.NODE_ENV !== "production") {
    console.warn("reCAPTCHA server verification keys are incomplete; accepted a client token in development.")
    return
  }
  throw new Error("reCAPTCHA verification is not configured")
}

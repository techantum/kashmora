import { getBrandName, getBrandTheme } from "@/src/server/modules/site/site-settings"
import { escapeHtml } from "@/lib/brand"
import { readableForeground } from "@/lib/brand-theme"
import { brandSender } from "@/lib/mail-sender.mjs"
import nodemailer from "nodemailer";
import { env, storefrontUrl } from "@/src/server/core/config/env";

let transporter: ReturnType<typeof nodemailer.createTransport> | null = null;

function getTransporter() {
  if (!transporter && env.SMTP_HOST) {
    const host = env.SMTP_HOST;
    const port = Number(env.SMTP_PORT || "587");
    console.log(`[Mail Service] Initializing transporter for ${host}:${port} (user: ${env.SMTP_USER})`);
    transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    });
  }
  return transporter;
}

const cleanEmail = (email: string) => {
  if (!email) return email;
  return email.replace(/^["']|["']$/g, "").trim();
};

export const mailService = {
  async send({
    to,
    brandName,
    subject,
    text,
    html,
  }: {
    to: string;
    brandName: string;
    subject: string;
    text: string;
    html?: string;
  }) {
    if (!env.SMTP_HOST || !env.SMTP_USER) {
      console.warn("[Mail Service] SMTP credentials missing. Mail skipped.");
      return;
    }

    try {
      const tx = getTransporter();
      if (!tx) {
        console.warn("[Mail Service] Transporter not available. Mail skipped.");
        return;
      }
      const from = cleanEmail(env.SMTP_FROM || env.SMTP_USER || "");
      console.log(`[Mail Service] Attempting to send email from: ${from} to: ${to}`);
      const info = await tx.sendMail({
        from: brandSender(from, brandName),
        to: cleanEmail(to),
        subject,
        text,
        html,
      });
      console.log(`[Mail Service] Email sent successfully to ${to}: ${info.messageId}`);
      return info;
    } catch (error) {
      console.error("[Mail Service] Failed to send email:", error);
      throw error;
    }
  },

  async sendPasswordResetEmail(email: string, token: string) {
    const [brandName, theme] = await Promise.all([getBrandName(), getBrandTheme()]);
    const resetUrl = `${storefrontUrl}/reset-password?token=${token}`;
    
    await this.send({
      to: email,
      brandName,
      subject: `Reset your password - ${brandName}`,
      text: `You requested a password reset at ${brandName}. Please use the following link to reset your password: ${resetUrl}`,
      html: `
        <div style="font-family: '${theme.bodyFont}', sans-serif; color: ${theme.textColor}; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
          ${theme.logoUrl ? `<img src="${escapeHtml(theme.logoUrl.startsWith("/") ? `${storefrontUrl.replace(/\/$/, "")}${theme.logoUrl}` : theme.logoUrl)}" alt="${escapeHtml(brandName)}" style="max-height: 56px; max-width: 220px;" />` : ""}
          <h2 style="color: ${theme.primaryColor}; font-family: '${theme.headingFont}', sans-serif;">Password Reset Request</h2>
          <p>Hello,</p>
          <p>You requested to reset your password for your ${escapeHtml(brandName)} account. Click the button below to proceed:</p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="${resetUrl}" style="background-color: ${theme.primaryColor}; color: ${readableForeground(theme.primaryColor)}; padding: 12px 24px; text-decoration: none; font-weight: bold;">Reset Password</a>
          </div>
          <p>If you did not request this, please ignore this email.</p>
          <p>This link will expire in 1 hour.</p>
          <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
          <p style="font-size: 12px; color: #999;">Team ${escapeHtml(brandName)}</p>
        </div>
      `,
    });
  }
};

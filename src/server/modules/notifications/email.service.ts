import { getBrandName, getBrandTheme } from "@/src/server/modules/site/site-settings"
import { DEFAULT_BRAND_THEME, readableForeground, type BrandTheme } from "@/lib/brand-theme"
import { storefrontUrl } from "@/src/server/core/config/env"
import { escapeHtml } from "@/lib/brand"
import { emailQueue } from "@/src/server/jobs/queue"
import { mailService } from "../mail/mail.service"

export type EmailJobPayload = {
  brandName: string
  to: string
  subject: string
  html: string
}

export const enqueueEmail = async (payload: EmailJobPayload) => {
  const nodeEnv = process.env.NODE_ENV ?? "development"
  const isDev = nodeEnv !== "production"

  console.log(`[Email Service] Processing email to ${payload.to}: "${payload.subject}" (Env: ${nodeEnv}, isDev: ${isDev})`)

  if (isDev) {
    console.log("[Email Service] Dev mode: Sending directly via mailService")
    try {
      await mailService.send({
        brandName: payload.brandName,
        to: payload.to,
        subject: payload.subject,
        html: payload.html,
        text: payload.subject,
      })
      console.log("[Email Service] Direct send successful")
      return // Success in dev
    } catch (err) {
      console.error("[Email Service] Direct send failed in dev", err)
      // Continue to try queue as fallback even in dev
    }
  }

  try {
    // Try enqueuing to background worker for production/scaling
    console.log("[Email Service] Attempting to enqueue email...")
    const job = await emailQueue.add("send-email", payload)
    if (job) {
      console.log(`[Email Service] Job enqueued successfully (ID: ${job.id})`)
      return
    } else {
      console.warn("[Email Service] Queue.add returned null (possibly Redis disabled)")
    }
  } catch (err) {
    console.warn("[Email Service] Queue addition failed, falling back to direct send", err)
  }

  // Final fallback: Send directly if worker/queue is not available
  console.log("[Email Service] Falling back to direct send via mailService")
  try {
    await mailService.send({
      brandName: payload.brandName,
      to: payload.to,
      subject: payload.subject,
      html: payload.html,
      text: payload.subject,
    })
    console.log("[Email Service] Fallback direct send successful")
  } catch (directErr) {
    console.error("[Email Service] Both queue and fallback send failed", directErr)
  }
}

export const getEmailTemplates = async () => {
  const [brandName, theme] = await Promise.all([getBrandName(), getBrandTheme()])
  return createEmailTemplates(brandName, theme)
}

export const createEmailTemplates = (brandName: string, theme: BrandTheme = DEFAULT_BRAND_THEME) => {
  const logo = theme.logoUrl
    ? `<img src="${escapeHtml(theme.logoUrl.startsWith("/") ? `${storefrontUrl.replace(/\/$/, "")}${theme.logoUrl}` : theme.logoUrl)}" alt="${escapeHtml(brandName)}" style="max-height: 56px; max-width: 220px; margin-bottom: 12px;" />`
    : ""
  const headerStyle = `background-color: ${theme.primaryColor}; padding: 20px; text-align: center; color: ${readableForeground(theme.primaryColor)};`
  const buttonStyle = `background-color: ${theme.primaryColor}; color: ${readableForeground(theme.primaryColor)}; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;`
  const templates = {
  welcome: (name: string) => ({
    brandName,
    subject: `Welcome to ${brandName} 🎉`,
    html: `
    <div style="font-family: '${theme.bodyFont}', Arial, sans-serif; color: ${theme.textColor}; background-color: #f4f6f8; padding: 20px;">
      <table align="center" width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 10px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.08);">
        <tr>
          <td style="${headerStyle}">
            ${logo}<h2 style="margin: 0; font-family: '${theme.headingFont}', Arial, sans-serif;">Welcome to ${escapeHtml(brandName)} 🎉</h2>
          </td>
        </tr>
        <tr>
          <td style="padding: 30px;">
            <p style="font-size: 16px;">Hi <strong>${name}</strong>,</p>
            <p style="font-size: 15px; line-height: 1.6;">We're thrilled to have you join us! Your account is now active and you can start exploring our collection.</p>
            <div style="text-align: center; margin: 30px 0;">
              <a href="${storefrontUrl}" style="${buttonStyle}">Start Shopping</a>
            </div>
            <p style="font-size: 15px;">Best regards,<br/><strong>${escapeHtml(brandName)} Team</strong></p>
          </td>
        </tr>
        <tr>
          <td style="background-color: #f9fafb; padding: 15px; text-align: center; font-size: 12px; color: #6b7280;">
            © ${new Date().getFullYear()} ${escapeHtml(brandName)}. All rights reserved.
          </td>
        </tr>
      </table>
    </div>
    `,
  }),
  orderPlaced: (name: string, orderId: string, total: string) => ({
    brandName,
    subject: `Order Confirmed: #${orderId.slice(0, 8)}`,
    html: `
    <div style="font-family: '${theme.bodyFont}', Arial, sans-serif; color: ${theme.textColor}; background-color: #f4f6f8; padding: 20px;">
      <table align="center" width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 10px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.08);">
        <tr>
          <td style="background-color: #16a34a; padding: 20px; text-align: center; color: #ffffff;">
            ${logo}<h2 style="margin: 0; font-family: '${theme.headingFont}', Arial, sans-serif;">Order Confirmed! ✅</h2>
          </td>
        </tr>
        <tr>
          <td style="padding: 30px;">
            <p style="font-size: 16px;">Hi <strong>${name}</strong>,</p>
            <p style="font-size: 15px; line-height: 1.6;">Thank you for your order! We've received it and are currently getting it ready for shipment.</p>
            <div style="background-color: #f9fafb; border: 1px solid #e5e7eb; padding: 20px; border-radius: 8px; margin: 20px 0;">
              <p style="margin: 5px 0;"><strong>Order ID:</strong> #${orderId}</p>
              <p style="margin: 5px 0;"><strong>Total Amount:</strong> ₹${total}</p>
            </div>
            <div style="text-align: center; margin: 30px 0;">
              <a href="${storefrontUrl}/orders/${orderId}" style="${buttonStyle}">View Order Details</a>
            </div>
          </td>
        </tr>
        <tr>
          <td style="background-color: #f9fafb; padding: 15px; text-align: center; font-size: 12px; color: #6b7280;">
            © ${new Date().getFullYear()} ${escapeHtml(brandName)}. All rights reserved.
          </td>
        </tr>
      </table>
    </div>
    `,
  }),
  orderPaid: (name: string, orderId: string, amount: string) => ({
    brandName,
    subject: `Payment Successful for Order #${orderId.slice(0, 8)}`,
    html: `
    <div style="font-family: '${theme.bodyFont}', Arial, sans-serif; color: ${theme.textColor}; background-color: #f4f6f8; padding: 20px;">
      <table align="center" width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 10px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.08);">
        <tr>
          <td style="${headerStyle}">
            ${logo}<h2 style="margin: 0; font-family: '${theme.headingFont}', Arial, sans-serif;">Payment Received 💳</h2>
          </td>
        </tr>
        <tr>
          <td style="padding: 30px;">
            <p style="font-size: 16px;">Hi <strong>${name}</strong>,</p>
            <p style="font-size: 15px; line-height: 1.6;">We have successfully received your payment of <strong>₹${amount}</strong> for order <strong>#${orderId}</strong>.</p>
            <p style="font-size: 15px;">Your order is now being processed.</p>
          </td>
        </tr>
        <tr>
          <td style="background-color: #f9fafb; padding: 15px; text-align: center; font-size: 12px; color: #6b7280;">
            © ${new Date().getFullYear()} ${escapeHtml(brandName)}. All rights reserved.
          </td>
        </tr>
      </table>
    </div>
    `,
  }),
  orderStatus: (name: string, orderId: string, status: string) => ({
    brandName,
    subject: `Order Update: #${orderId.slice(0, 8)} is now ${status.toUpperCase()}`,
    html: `
    <div style="font-family: '${theme.bodyFont}', Arial, sans-serif; color: ${theme.textColor}; background-color: #f4f6f8; padding: 20px;">
      <table align="center" width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 10px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.08);">
        <tr>
          <td style="${headerStyle}">
            ${logo}<h2 style="margin: 0; font-family: '${theme.headingFont}', Arial, sans-serif;">Order Status Updated</h2>
          </td>
        </tr>
        <tr>
          <td style="padding: 30px;">
            <p style="font-size: 16px;">Hi <strong>${name}</strong>,</p>
            <p style="font-size: 15px; line-height: 1.6;">The status of your order <strong>#${orderId}</strong> has been updated to:</p>
            <div style="text-align: center; margin: 20px 0; background-color: #f9fafb; padding: 15px; border-radius: 8px; font-size: 18px; font-weight: bold; color: ${theme.primaryColor}; border: 1px solid #e5e7eb;">
              ${status.toUpperCase()}
            </div>
            <p style="font-size: 15px;">You can track your order in your profile dashboard.</p>
          </td>
        </tr>
        <tr>
          <td style="background-color: #f9fafb; padding: 15px; text-align: center; font-size: 12px; color: #6b7280;">
            © ${new Date().getFullYear()} ${escapeHtml(brandName)}. All rights reserved.
          </td>
        </tr>
      </table>
    </div>
    `,
  }),
  adminCreated: (name: string, password: string, email: string) => ({
    brandName,
    subject: `Your ${brandName} Account Has Been Created 🎉`,

    html: `
  <div style="font-family: '${theme.bodyFont}', Arial, Helvetica, sans-serif; color: ${theme.textColor}; background-color: #f4f6f8; padding: 20px;">
    
    <table align="center" width="600" cellpadding="0" cellspacing="0"
      style="background-color: #ffffff; border-radius: 10px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.08);">
      
      <!-- Header -->
      <tr>
        <td style="${headerStyle}">
          ${logo}<h2 style="margin: 0; font-family: '${theme.headingFont}', Arial, sans-serif;">Welcome to ${escapeHtml(brandName)} 🎉</h2>
          <p style="margin: 5px 0 0; font-size: 14px;">
            Your account is ready to use
          </p>
        </td>
      </tr>

      <!-- Body -->
      <tr>
        <td style="padding: 30px;">
          
          <p style="font-size: 16px; margin-bottom: 10px;">
            Hi <strong>${name}</strong>,
          </p>

          <p style="font-size: 15px; line-height: 1.6; margin-bottom: 20px;">
            An administrator has created an account for you on 
            <strong>${escapeHtml(brandName)}</strong>.  
            You can now log in using the credentials provided below.
          </p>

          <!-- Credentials Box -->
          <div style="
            background-color: #f9fafb;
            border: 1px solid #e5e7eb;
            padding: 20px;
            border-radius: 8px;
            margin: 20px 0;
          ">
            
            <p style="margin: 8px 0; font-size: 14px;">
              <strong>Email:</strong> ${email}
            </p>

            <p style="margin: 8px 0; font-size: 14px;">
              <strong>Password:</strong> ${password}
            </p>

          </div>

          <!-- Login Button -->
          <div style="text-align: center; margin: 30px 0;">
            <a href="${storefrontUrl}/admin/login"
              style="
                background-color: ${theme.primaryColor};
                color: ${readableForeground(theme.primaryColor)};
                padding: 12px 24px;
                text-decoration: none;
                border-radius: 6px;
                font-weight: bold;
                font-size: 14px;
                display: inline-block;
              ">
              Login to Your Account
            </a>
          </div>

          <p style="font-size: 14px; line-height: 1.6; margin-bottom: 10px;">
            🔐 <strong>Security Tip:</strong>  
            Please change your password after your first login to keep your account secure.
          </p>

          <p style="font-size: 14px; line-height: 1.6;">
            If you did not expect this email, please contact your administrator immediately.
          </p>

          <p style="font-size: 15px; margin-top: 25px;">
            Best regards,<br/>
            <strong>${escapeHtml(brandName)} Team</strong>
          </p>

        </td>
      </tr>

      <!-- Footer -->
      <tr>
        <td style="
          background-color: #f9fafb;
          padding: 15px;
          text-align: center;
          font-size: 12px;
          color: #6b7280;
        ">
          © ${new Date().getFullYear()} ${escapeHtml(brandName)}. All rights reserved.
        </td>
      </tr>

    </table>

  </div>
  `,
  }),
  userStatusChanged: (name: string, status: string) => ({

    brandName,
    subject: `Your Account Status Has Been Updated – ${status.toUpperCase()}`,

    html: `
  <div style="font-family: '${theme.bodyFont}', Arial, Helvetica, sans-serif; color: ${theme.textColor}; background-color: #f4f6f8; padding: 20px;">
    
    <table align="center" width="600" cellpadding="0" cellspacing="0"
      style="background-color: #ffffff; border-radius: 10px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.08);">
      
      <!-- Header -->
      <tr>
        <td style="${headerStyle}">
          ${logo}<h2 style="margin: 0; font-family: '${theme.headingFont}', Arial, sans-serif;">Account Status Update</h2>
          <p style="margin: 5px 0 0; font-size: 14px;">
            Important information about your account
          </p>
        </td>
      </tr>

      <!-- Body -->
      <tr>
        <td style="padding: 30px;">
          
          <p style="font-size: 16px;">
            Hi <strong>${name}</strong>,
          </p>

          <p style="font-size: 15px; line-height: 1.6;">
            Your account status has been updated by the administrator.
          </p>

          <!-- Status Box -->
          <div style="
            background-color: #f9fafb;
            border: 1px solid #e5e7eb;
            padding: 20px;
            border-radius: 8px;
            margin: 20px 0;
            text-align: center;
          ">
            <p style="margin: 0; font-size: 14px;">
              <strong>Current Status:</strong>
            </p>

            <p style="
              font-size: 18px;
              font-weight: bold;
              color: ${status === "active"
        ? "#16a34a"
        : status === "suspended"
          ? "#dc2626"
          : "#6b7280"
      };
              margin-top: 8px;
            ">
              ${status.toUpperCase()}
            </p>
          </div>

          ${status === "active"
        ? `
              <p style="font-size: 14px;">
                🎉 Your account is now active. You can log in and start using our services.
              </p>
              `
        : status === "suspended"
          ? `
              <p style="font-size: 14px;">
                ⚠️ Your account has been temporarily suspended. 
                Please contact support if you believe this is a mistake.
              </p>
              `
          : `
              <p style="font-size: 14px;">
                ❗ Your account has been marked as deleted. 
                If this was unexpected, please contact support immediately.
              </p>
              `
      }

          <p style="font-size: 14px; margin-top: 25px;">
            If you have any questions, please contact our support team.
          </p>

          <p style="font-size: 15px; margin-top: 25px;">
            Best regards,<br/>
            <strong>${escapeHtml(brandName)} Team</strong>
          </p>

        </td>
      </tr>

      <!-- Footer -->
      <tr>
        <td style="
          background-color: #f9fafb;
          padding: 15px;
          text-align: center;
          font-size: 12px;
          color: #6b7280;
        ">
          © ${new Date().getFullYear()} ${escapeHtml(brandName)}. All rights reserved.
        </td>
      </tr>

    </table>

  </div>
  `,
  }),
  }

  return templates
}



import { RESEND_API_KEY, EMAIL_FROM, APP_URL } from '../config.js'

interface SendEmailOptions {
  to: string
  subject: string
  html: string
}

export async function sendEmail({ to, subject, html }: SendEmailOptions): Promise<boolean> {
  if (!RESEND_API_KEY) {
    console.warn('[email] RESEND_API_KEY not set, skipping email to', to)
    return false
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from: EMAIL_FROM, to, subject, html }),
    })

    if (!res.ok) {
      const body = await res.text()
      console.error('[email] Resend API error:', res.status, body)
      return false
    }
    return true
  } catch (err) {
    console.error('[email] send error:', err)
    return false
  }
}

export function sendVerificationEmail(to: string, token: string): Promise<boolean> {
  const link = `${APP_URL}/api/settings/email/verify/${token}`
  return sendEmail({
    to,
    subject: '验证你的邮箱 - 汇知网',
    html: `<p>点击下方链接验证你的邮箱：</p><p><a href="${link}">${link}</a></p><p>该链接 24 小时内有效。</p>`,
  })
}

export function sendPasswordResetEmail(to: string, token: string): Promise<boolean> {
  const resetUrl = `${APP_URL}/reset-password?token=${token}`
  return sendEmail({
    to,
    subject: '重置密码 - 汇知网',
    html: `<p>点击下方链接重置你的密码：</p><p><a href="${resetUrl}">${resetUrl}</a></p><p>该链接 1 小时内有效。如非本人操作请忽略。</p>`,
  })
}

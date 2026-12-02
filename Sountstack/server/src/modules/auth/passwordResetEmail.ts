import nodemailer from 'nodemailer';
import { env } from '../../config/env.js';

export function isPasswordResetEmailConfigured(): boolean {
  return Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASSWORD && env.SMTP_FROM);
}

export async function sendPasswordResetEmail(email: string, token: string): Promise<void> {
  if (!isPasswordResetEmailConfigured()) {
    throw new Error('Password reset email is not configured');
  }

  const resetUrl = new URL('/reset-password', env.CLIENT_ORIGIN);
  resetUrl.hash = `token=${encodeURIComponent(token)}`;
  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD }
  });

  await transporter.sendMail({
    from: env.SMTP_FROM,
    to: email,
    subject: 'Reset your SoundStack password',
    text: `Use this link to reset your SoundStack password. It expires in 30 minutes:\n\n${resetUrl.toString()}\n\nIf you did not request this, you can ignore this email.`,
    html: `<p>Use this link to reset your SoundStack password. It expires in 30 minutes:</p><p><a href="${resetUrl.toString()}">Reset password</a></p><p>If you did not request this, you can ignore this email.</p>`
  });
}

import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;
  if (!env.smtpHost || !env.smtpUser || !env.smtpPass) return null;

  transporter = nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpPort === 465,
    auth: {
      user: env.smtpUser,
      pass: env.smtpPass,
    },
  });
  return transporter;
}

export async function sendMail({ to, subject, text, html }) {
  if (!to) return false;
  const tx = getTransporter();
  if (!tx) {
    if (!env.isProd) {
      console.log(`[FoodBridge Email - DEV LOG] To: ${to} | Subject: ${subject}\n${text}`);
    }
    return false;
  }

  try {
    await tx.sendMail({
      from: env.emailFrom,
      to,
      subject,
      text,
      html: html || `<p>${String(text).replaceAll('\n', '<br/>')}</p>`,
    });
    return true;
  } catch (err) {
    console.error('[FoodBridge Email] Failed to send:', err.message);
    return false;
  }
}

export function sendVerificationEmail(user, token) {
  const link = `${env.clientOrigin}/verify-email?token=${encodeURIComponent(token)}`;
  return sendMail({
    to: user.email,
    subject: 'Verify your FoodBridge account',
    text: `Namaste ${user.orgName},\n\nPlease verify your email to start posting or claiming campus mess meals:\n${link}\n\nThis link expires in 24 hours.`,
    html: `<div style="font-family:sans-serif;max-width:520px;color:#241b14">
      <h2 style="color:#c4531a">Verify your FoodBridge account</h2>
      <p>Namaste ${user.orgName},</p>
      <p>Click below to verify your email and unlock posting or claiming campus mess meals:</p>
      <p><a href="${link}" style="display:inline-block;padding:12px 20px;background:#c4531a;color:#fff;border-radius:8px;text-decoration:none;font-weight:700">Verify email</a></p>
      <p style="font-size:12px;color:#6b5f54">This link expires in 24 hours.</p>
    </div>`,
  });
}

export function sendPasswordResetEmail(user, token) {
  const link = `${env.clientOrigin}/reset-password?token=${encodeURIComponent(token)}`;
  return sendMail({
    to: user.email,
    subject: 'Reset your FoodBridge password',
    text: `Namaste ${user.orgName},\n\nReset your password using the link below (valid for 1 hour):\n${link}\n\nIf you did not request this, you can safely ignore this email.`,
    html: `<div style="font-family:sans-serif;max-width:520px;color:#241b14">
      <h2 style="color:#c4531a">Reset your password</h2>
      <p>Namaste ${user.orgName},</p>
      <p>Click below to choose a new password (valid for 1 hour, single use):</p>
      <p><a href="${link}" style="display:inline-block;padding:12px 20px;background:#1d5e3b;color:#fff;border-radius:8px;text-decoration:none;font-weight:700">Reset password</a></p>
      <p style="font-size:12px;color:#6b5f54">If you didn't request this, ignore this email.</p>
    </div>`,
  });
}

export function sendClaimEmail(donor, listing, claimer) {
  const link = `${env.clientOrigin}/listings/${listing._id}`;
  return sendMail({
    to: donor.email,
    subject: `Surplus meal claimed: ${listing.title}`,
    text: `Namaste ${donor.orgName},\n\n${claimer.orgName} claimed "${listing.title}" (${listing.estimatedMeals} meals).\nPickup verification code: ${listing.pickupCode}\n\nCoordinate pickup: ${link}`,
  });
}

export function sendClaimReleasedEmail(donor, listing) {
  const link = `${env.clientOrigin}/listings/${listing._id}`;
  return sendMail({
    to: donor.email,
    subject: `Claim released: ${listing.title}`,
    text: `Namaste ${donor.orgName},\n\nThe claim on "${listing.title}" was released and it is now available again for other NGOs.\n\nView listing: ${link}`,
  });
}

export function sendCompletedEmail(user, listing) {
  return sendMail({
    to: user.email,
    subject: `Rescue completed: ${listing.title}`,
    text: `Namaste ${user.orgName},\n\nHandoff confirmed for "${listing.title}" (${listing.estimatedMeals} meals rescued). Thank you for reducing campus food waste!`,
  });
}

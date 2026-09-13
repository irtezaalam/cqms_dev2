import { Resend } from "resend";

const domain = process.env.NEXT_PUBLIC_APP_URL;

function getResend() {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error(
      "Email service is not configured. Set RESEND_API_KEY before using email-based actions.",
    );
  }
  return new Resend(apiKey);
}

/**
 * Sends a password reset link to a user.
 */
export async function sendPasswordResetEmail(email: string, token: string) {
  const resetLink = `${domain}/login/reset-password?token=${token}`;
  const resend = getResend();

  await resend.emails.send({
    from: "CQMS Auth <onboarding@resend.dev>",
    to: email,
    subject: "Reset your CQMS Password",
    html: `
      <h2>CQMS Password Reset Request</h2>
      <p>Click the link below to reset your password. This link will expire in 1 hour.</p>
      <p><a href="${resetLink}">Reset Password</a></p>
      <p>If you did not request this, please ignore this email.</p>
    `,
  });
}

/**
 * Notifies the Admin directly when a user requests a new account.
 */
export async function sendAccountRequestAdminNotification(data: {
  name: string;
  email: string;
  reason?: string;
}) {
  const adminEmail = process.env.ADMIN_EMAIL || "admin@yourcompany.com";
  const resend = getResend();

  await resend.emails.send({
    from: "CQMS System <onboarding@resend.dev>",
    to: adminEmail,
    subject: `[CQMS Access Request] New user request from ${data.name}`,
    html: `
      <h2>New Account Provisioning Request</h2>
      <p>A user has requested account access to CQMS:</p>
      <ul>
        <li><strong>Full Name:</strong> ${data.name}</li>
        <li><strong>Email:</strong> ${data.email}</li>
        <li><strong>Reason / Role details:</strong> ${data.reason || "N/A"}</li>
      </ul>
      <p>Log in to the CQMS Admin portal to provision this account if approved.</p>
    `,
  });
}

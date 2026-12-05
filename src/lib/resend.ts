import { Resend } from "resend";

let resendClient: Resend | null = null;

/**
 * Lazily returns a configured Resend client, or null if RESEND_API_KEY is not set.
 * Avoids hardcoding credentials and prevents build-time crashes when env vars are absent.
 */
export function getResendClient(): Resend | null {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return null;
  }

  if (!resendClient) {
    resendClient = new Resend(apiKey);
  }

  return resendClient;
}

export function getResendFromEmail(): string {
  return process.env.RESEND_FROM_EMAIL || "Interviewly <onboarding@resend.dev>";
}

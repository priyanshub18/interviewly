import { getResendClient, getResendFromEmail } from "./resend";
import EmailTemplate from "../../emails/interview-scheduling";

export interface EmailSendResult {
  success: boolean;
  message: string;
  id?: string;
}

export async function sendScheduledEmail(
  candidateName: string,
  position: string,
  email: string,
  interviewDate: string,
  interviewTime: string,
  interviewFormat: string,
): Promise<EmailSendResult> {
  const resend = getResendClient();
  if (!resend) {
    console.warn("RESEND_API_KEY is not configured; skipping interview email.");
    return {
      success: false,
      message: "Email service is not configured (missing RESEND_API_KEY)",
    };
  }

  try {
    const { data, error } = await resend.emails.send({
      from: getResendFromEmail(),
      to: email,
      subject: `Interview Scheduled: ${position}`,
      react: EmailTemplate({
        candidateName,
        position,
        interviewDate,
        interviewTime,
        interviewFormat,
      }),
    });

    if (error) {
      console.error("Resend error sending scheduled interview email:", error);
      return {
        success: false,
        message: error.message || "Failed to send scheduled interview email",
      };
    }

    return {
      success: true,
      message: "Interview confirmation email sent",
      id: data?.id,
    };
  } catch (emailError) {
    console.error("Unexpected error sending scheduled interview email:", emailError);
    return {
      success: false,
      message: "Failed to send interview confirmation email",
    };
  }
}

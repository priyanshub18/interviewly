import { getResendClient, getResendFromEmail } from "./resend";
import JobApplicationNotification from "../../emails/job-application-notification";
import type { EmailSendResult } from "./SendVerificationMail";

export async function sendJobApplicationEmail(
  recipientName: string,
  recipientEmail: string,
  jobTitle: string,
  companyName: string,
  applicantName: string,
  applicationDate: string,
  applicationType: "new_application" | "status_update",
  oldStatus?: string,
  newStatus?: string,
  notes?: string,
): Promise<EmailSendResult> {
  const resend = getResendClient();
  if (!resend) {
    console.warn("RESEND_API_KEY is not configured; skipping job notification email.");
    return {
      success: false,
      message: "Email service is not configured (missing RESEND_API_KEY)",
    };
  }

  try {
    const { data, error } = await resend.emails.send({
      from: getResendFromEmail(),
      to: recipientEmail,
      subject:
        applicationType === "new_application"
          ? `New Application for ${jobTitle} at ${companyName}`
          : `Application Status Updated - ${jobTitle} at ${companyName}`,
      react: JobApplicationNotification({
        recipientName,
        jobTitle,
        companyName,
        applicantName,
        applicationDate,
        applicationType,
        oldStatus,
        newStatus,
        notes,
      }),
    });

    if (error) {
      console.error("Resend error sending job application email:", error);
      return {
        success: false,
        message: error.message || "Failed to send job application notification email",
      };
    }

    return {
      success: true,
      message: "Job application notification email sent successfully",
      id: data?.id,
    };
  } catch (emailError) {
    console.error("Failed to send job application email:", emailError);
    return {
      success: false,
      message: "Failed to send job application notification email",
    };
  }
}

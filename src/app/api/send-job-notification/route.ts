import { NextResponse } from "next/server";
import { sendJobApplicationEmail } from "@/lib/SendJobNotificationMail";
import { sendJobNotificationInputSchema } from "@/lib/ai/schemas";
import {
  handleRouteError,
  parseJsonBody,
  requireAuthenticatedUser,
} from "@/lib/api/helpers";

export async function POST(req: Request) {
  try {
    const authResult = await requireAuthenticatedUser({
      route: "send-job-notification",
      maxRequests: 20,
      windowMs: 60_000,
    });
    if ("errorResponse" in authResult) return authResult.errorResponse;

    const bodyResult = await parseJsonBody(req, sendJobNotificationInputSchema);
    if ("errorResponse" in bodyResult) return bodyResult.errorResponse;

    const {
      recipientName,
      recipientEmail,
      jobTitle,
      companyName,
      applicantName,
      applicationDate,
      applicationType,
      oldStatus,
      newStatus,
      notes,
    } = bodyResult.data;

    const emailResponse = await sendJobApplicationEmail(
      recipientName,
      recipientEmail,
      jobTitle,
      companyName,
      applicantName,
      applicationDate,
      applicationType,
      oldStatus,
      newStatus,
      notes,
    );

    if (!emailResponse.success) {
      return NextResponse.json(
        { success: false, message: emailResponse.message },
        { status: 502 },
      );
    }

    return NextResponse.json({
      success: true,
      message: "Job notification email sent successfully",
    });
  } catch (error) {
    return handleRouteError(error, "api/send-job-notification");
  }
}

import { NextResponse } from "next/server";
import { sendScheduledEmail } from "@/lib/SendVerificationMail";
import { sendScheduledEmailInputSchema } from "@/lib/ai/schemas";
import {
  handleRouteError,
  parseJsonBody,
  requireAuthenticatedUser,
} from "@/lib/api/helpers";

export async function POST(req: Request) {
  try {
    const authResult = await requireAuthenticatedUser({
      route: "send-email",
      maxRequests: 20,
      windowMs: 60_000,
    });
    if ("errorResponse" in authResult) return authResult.errorResponse;

    const bodyResult = await parseJsonBody(req, sendScheduledEmailInputSchema);
    if ("errorResponse" in bodyResult) return bodyResult.errorResponse;

    const { name, title, email, date, time, type } = bodyResult.data;

    const emailResponse = await sendScheduledEmail(
      name,
      title,
      email,
      date,
      time,
      type,
    );

    if (!emailResponse.success) {
      return NextResponse.json(
        { success: false, message: emailResponse.message },
        { status: 502 },
      );
    }

    return NextResponse.json({
      success: true,
      message: "Interview confirmation email sent successfully",
    });
  } catch (error) {
    return handleRouteError(error, "api/send-email");
  }
}

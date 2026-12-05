import { NextResponse } from "next/server";
import { generateStructuredJSON } from "@/lib/ai/client";
import { buildAIInterviewReportPrompt } from "@/lib/ai/prompts";
import {
  aiInterviewReportInputSchema,
  aiInterviewReportOutputSchema,
} from "@/lib/ai/schemas";
import {
  handleRouteError,
  parseJsonBody,
  requireAuthenticatedUser,
} from "@/lib/api/helpers";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const authResult = await requireAuthenticatedUser({
      route: "ai-interview-report",
      maxRequests: 10,
      windowMs: 60_000,
    });
    if ("errorResponse" in authResult) return authResult.errorResponse;

    const bodyResult = await parseJsonBody(req, aiInterviewReportInputSchema);
    if ("errorResponse" in bodyResult) return bodyResult.errorResponse;

    const { systemInstruction, prompt } = buildAIInterviewReportPrompt(
      bodyResult.data,
    );

    const report = await generateStructuredJSON({
      systemInstruction,
      prompt,
      schema: aiInterviewReportOutputSchema,
      temperature: 0.5,
      maxOutputTokens: 8192,
      timeoutMs: 45_000,
    });

    return NextResponse.json(report, { status: 200 });
  } catch (error) {
    return handleRouteError(error, "api/ai-interview/report");
  }
}

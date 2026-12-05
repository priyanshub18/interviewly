import { NextResponse } from "next/server";
import { generateStructuredJSON } from "@/lib/ai/client";
import { buildStudyPlanPrompt } from "@/lib/ai/prompts";
import {
  generateStudyPlanInputSchema,
  studyPlanOutputSchema,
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
      route: "generate-studyplan",
      maxRequests: 10,
      windowMs: 60_000,
    });
    if ("errorResponse" in authResult) return authResult.errorResponse;

    const bodyResult = await parseJsonBody(req, generateStudyPlanInputSchema);
    if ("errorResponse" in bodyResult) return bodyResult.errorResponse;

    const { systemInstruction, prompt } = buildStudyPlanPrompt(bodyResult.data);

    const result = await generateStructuredJSON({
      systemInstruction,
      prompt,
      schema: studyPlanOutputSchema,
      temperature: 0.7,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return handleRouteError(error, "api/generate-studyplan");
  }
}

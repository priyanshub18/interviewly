import { NextResponse } from "next/server";
import { generateStructuredJSON } from "@/lib/ai/client";
import { buildAIInterviewTurnPrompt } from "@/lib/ai/prompts";
import {
  aiInterviewTurnInputSchema,
  aiInterviewTurnOutputSchema,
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
      route: "ai-interview-turn",
      maxRequests: 40,
      windowMs: 60_000,
    });
    if ("errorResponse" in authResult) return authResult.errorResponse;

    const bodyResult = await parseJsonBody(req, aiInterviewTurnInputSchema);
    if ("errorResponse" in bodyResult) return bodyResult.errorResponse;

    const { systemInstruction, prompt } = buildAIInterviewTurnPrompt(
      bodyResult.data,
    );

    const result = await generateStructuredJSON({
      systemInstruction,
      prompt,
      schema: aiInterviewTurnOutputSchema,
      temperature: 0.7,
      maxOutputTokens: 1024,
      preprocess: (raw) => {
        if (!raw || typeof raw !== "object") return raw;
        const obj = raw as Record<string, unknown>;
        return {
          ...obj,
          // Strip any stray markdown formatting so TTS sounds natural
          spokenResponse:
            typeof obj.spokenResponse === "string"
              ? obj.spokenResponse.replace(/[*_`#]/g, "").trim()
              : obj.spokenResponse,
        };
      },
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return handleRouteError(error, "api/ai-interview/turn");
  }
}

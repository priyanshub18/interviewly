import { NextResponse } from "next/server";
import { generateStructuredJSON } from "@/lib/ai/client";
import { buildFlashcardAnswerPrompt } from "@/lib/ai/prompts";
import {
  flashcardAnswerOutputSchema,
  generateAnswerInputSchema,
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
      route: "generate-answer",
      maxRequests: 20,
      windowMs: 60_000,
    });
    if ("errorResponse" in authResult) return authResult.errorResponse;

    const bodyResult = await parseJsonBody(req, generateAnswerInputSchema);
    if ("errorResponse" in bodyResult) return bodyResult.errorResponse;

    const { systemInstruction, prompt } = buildFlashcardAnswerPrompt(bodyResult.data);

    const result = await generateStructuredJSON({
      systemInstruction,
      prompt,
      schema: flashcardAnswerOutputSchema,
      temperature: 0.7,
      preprocess: (raw) => {
        if (!raw || typeof raw !== "object") return raw;
        const obj = raw as Record<string, unknown>;
        return {
          title: obj.title || bodyResult.data.title,
          category: obj.category || bodyResult.data.category,
          question: obj.question || bodyResult.data.description,
          answer: obj.answer,
        };
      },
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return handleRouteError(error, "api/generate-answer");
  }
}

import { NextResponse } from "next/server";
import { generateStructuredJSON } from "@/lib/ai/client";
import { buildQuizPrompt } from "@/lib/ai/prompts";
import {
  generateQuizInputSchema,
  quizQuestionsOutputSchema,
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
      route: "generate-quiz",
      maxRequests: 15,
      windowMs: 60_000,
    });
    if ("errorResponse" in authResult) return authResult.errorResponse;

    const bodyResult = await parseJsonBody(req, generateQuizInputSchema);
    if ("errorResponse" in bodyResult) return bodyResult.errorResponse;

    const { systemInstruction, prompt } = buildQuizPrompt(bodyResult.data);

    const result = await generateStructuredJSON({
      systemInstruction,
      prompt,
      schema: quizQuestionsOutputSchema,
      temperature: 0.7,
      preprocess: (raw) => {
        // Handle models wrapping the array in { questions: [...] }
        if (raw && !Array.isArray(raw) && typeof raw === "object") {
          const obj = raw as Record<string, unknown>;
          if (Array.isArray(obj.questions)) {
            return obj.questions;
          }
        }
        return raw;
      },
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return handleRouteError(error, "api/generate-quiz");
  }
}

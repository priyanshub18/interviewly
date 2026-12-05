import { NextResponse } from "next/server";
import { generateStructuredJSON } from "@/lib/ai/client";
import { buildCodingProblemPrompt } from "@/lib/ai/prompts";
import {
  generateQuestionInputSchema,
  leetCodeProblemOutputSchema,
} from "@/lib/ai/schemas";
import {
  handleRouteError,
  parseJsonBody,
  requireAuthenticatedUser,
} from "@/lib/api/helpers";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

function normalizeStarterCode(starterCode: unknown): Array<{ lang: string; code: string }> {
  if (Array.isArray(starterCode)) {
    return starterCode;
  }
  if (starterCode && typeof starterCode === "object") {
    return Object.entries(starterCode as Record<string, unknown>).map(
      ([lang, code]) => ({
        lang: lang.toLowerCase(),
        code: String(code ?? ""),
      }),
    );
  }
  return [];
}

export async function POST(req: Request) {
  try {
    const authResult = await requireAuthenticatedUser({
      route: "generate-questions",
      maxRequests: 15,
      windowMs: 60_000,
    });
    if ("errorResponse" in authResult) return authResult.errorResponse;

    const bodyResult = await parseJsonBody(req, generateQuestionInputSchema);
    if ("errorResponse" in bodyResult) return bodyResult.errorResponse;

    const { systemInstruction, prompt } = buildCodingProblemPrompt(bodyResult.data);

    const result = await generateStructuredJSON({
      systemInstruction,
      prompt,
      schema: leetCodeProblemOutputSchema,
      temperature: 0.6,
      preprocess: (raw) => {
        if (!raw || typeof raw !== "object") return raw;
        const obj = raw as Record<string, unknown>;
        return {
          ...obj,
          number:
            typeof obj.number === "number" && obj.number > 0
              ? Math.floor(obj.number)
              : (bodyResult.data.problem_number ?? 1001),
          starterCode: normalizeStarterCode(obj.starterCode),
        };
      },
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return handleRouteError(error, "api/generate-questions");
  }
}

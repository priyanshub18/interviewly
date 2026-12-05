import { NextResponse } from "next/server";
import { generateStructuredJSON } from "@/lib/ai/client";
import { buildEnhanceResumePrompt } from "@/lib/ai/prompts";
import {
  enhanceResumeInputSchema,
  enhancedResumeOutputSchema,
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
      route: "enhance-resume",
      maxRequests: 15,
      windowMs: 60_000,
    });
    if ("errorResponse" in authResult) return authResult.errorResponse;

    const bodyResult = await parseJsonBody(req, enhanceResumeInputSchema);
    if ("errorResponse" in bodyResult) return bodyResult.errorResponse;

    const { systemInstruction, prompt } = buildEnhanceResumePrompt(bodyResult.data);
    const structured = bodyResult.data.structured_sections;
    const originalText = structured
      ? [
          structured.summary,
          ...structured.experience.map((e) => e.description),
          ...structured.education.map((e) => e.details),
          ...structured.projects.map((p) => p.description),
        ]
          .filter(Boolean)
          .join(" ")
      : bodyResult.data.resume_content;
    const originalWords = originalText
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;

    const result = await generateStructuredJSON({
      systemInstruction,
      prompt,
      schema: enhancedResumeOutputSchema,
      temperature: 0.5,
      preprocess: (raw) => {
        if (!raw || typeof raw !== "object") return raw;
        const obj = raw as Record<string, unknown>;
        const sections = obj.enhanced_sections as
          | {
              summary?: string;
              experience?: Array<{ description?: string }>;
              education?: Array<{ details?: string }>;
              projects?: Array<{ description?: string }>;
            }
          | undefined;

        const enhancedText = sections
          ? [
              sections.summary || "",
              ...(sections.experience || []).map((e) => e.description || ""),
              ...(sections.education || []).map((e) => e.details || ""),
              ...(sections.projects || []).map((p) => p.description || ""),
            ]
              .filter(Boolean)
              .join(" ")
          : typeof obj.enhanced_content === "string"
            ? obj.enhanced_content
            : "";

        const enhancedWords = enhancedText
          .trim()
          .split(/\s+/)
          .filter(Boolean).length;

        return {
          ...obj,
          enhanced_content:
            typeof obj.enhanced_content === "string" &&
            obj.enhanced_content.trim().length > 0
              ? obj.enhanced_content
              : enhancedText || "Resume enhanced successfully.",
          word_count: {
            original: originalWords,
            enhanced: enhancedWords,
          },
        };
      },
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return handleRouteError(error, "api/enhance-resume");
  }
}

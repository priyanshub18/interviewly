import { NextResponse } from "next/server";
import { aiSpeakInputSchema } from "@/lib/ai/schemas";
import {
  handleRouteError,
  parseJsonBody,
  requireAuthenticatedUser,
} from "@/lib/api/helpers";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

const DEFAULT_ELEVENLABS_VOICE_ID = "21m00Tcm4TlvDq8ikWAM"; // Rachel

/**
 * Optional neural Text-to-Speech endpoint powered by ElevenLabs.
 * When ELEVENLABS_API_KEY is not configured, returns HTTP 204 so the client
 * seamlessly falls back to browser Web Speech Synthesis with zero friction.
 */
export async function POST(req: Request) {
  try {
    const authResult = await requireAuthenticatedUser({
      route: "ai-interview-speak",
      maxRequests: 40,
      windowMs: 60_000,
    });
    if ("errorResponse" in authResult) return authResult.errorResponse;

    const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
    if (!apiKey) {
      return new NextResponse(null, {
        status: 204,
        headers: { "X-TTS-Provider": "browser-fallback" },
      });
    }

    const bodyResult = await parseJsonBody(req, aiSpeakInputSchema);
    if ("errorResponse" in bodyResult) return bodyResult.errorResponse;

    const voiceId =
      bodyResult.data.voiceId ||
      process.env.ELEVENLABS_VOICE_ID?.trim() ||
      DEFAULT_ELEVENLABS_VOICE_ID;

    const response = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}/stream`,
      {
        method: "POST",
        headers: {
          "xi-api-key": apiKey,
          "Content-Type": "application/json",
          Accept: "audio/mpeg",
        },
        body: JSON.stringify({
          text: bodyResult.data.text,
          model_id: process.env.ELEVENLABS_MODEL_ID || "eleven_turbo_v2_5",
          voice_settings: {
            stability: 0.45,
            similarity_boost: 0.78,
          },
        }),
      },
    );

    if (!response.ok || !response.body) {
      console.warn(
        `[api/ai-interview/speak] ElevenLabs returned ${response.status}; falling back to browser TTS.`,
      );
      return new NextResponse(null, {
        status: 204,
        headers: { "X-TTS-Provider": "browser-fallback" },
      });
    }

    return new NextResponse(response.body, {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "no-store",
        "X-TTS-Provider": "elevenlabs",
      },
    });
  } catch (error) {
    return handleRouteError(error, "api/ai-interview/speak");
  }
}

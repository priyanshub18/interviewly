import {
  GoogleGenerativeAI,
  type GenerationConfig,
  type ResponseSchema,
} from "@google/generative-ai";
import { type z, type ZodTypeAny } from "zod";

export const DEFAULT_GEMINI_MODEL =
  process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
export const FALLBACK_GEMINI_MODEL =
  process.env.GEMINI_FALLBACK_MODEL || "gemini-flash-lite-latest";

export type AIErrorCode =
  | "AI_CONFIG_ERROR"
  | "AI_RATE_LIMIT"
  | "AI_TIMEOUT"
  | "AI_UPSTREAM_ERROR"
  | "AI_PARSE_ERROR"
  | "AI_VALIDATION_ERROR";

export class AIServiceError extends Error {
  readonly code: AIErrorCode;
  readonly statusCode: number;
  readonly details?: unknown;

  constructor(
    message: string,
    code: AIErrorCode,
    statusCode: number,
    details?: unknown,
  ) {
    super(message);
    this.name = "AIServiceError";
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

let cachedClient: GoogleGenerativeAI | null = null;
let cachedApiKey: string | null = null;

function getGenAIClient(): GoogleGenerativeAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new AIServiceError(
      "AI service is not configured. Please set GEMINI_API_KEY in your environment.",
      "AI_CONFIG_ERROR",
      503,
    );
  }

  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new GoogleGenerativeAI(apiKey);
    cachedApiKey = apiKey;
  }

  return cachedClient;
}

/**
 * Robustly extracts a JSON object or array from an LLM response string.
 * Handles raw JSON, markdown fenced ```json blocks, and stray prose around JSON.
 */
export function extractJSON(input: unknown): unknown {
  if (input !== null && typeof input === "object") {
    return input;
  }

  if (typeof input !== "string") {
    return null;
  }

  const trimmed = input.trim();
  if (!trimmed) return null;

  // 1. Direct parse
  try {
    return JSON.parse(trimmed);
  } catch {
    // continue to fallbacks
  }

  // 2. Markdown code fence extraction (```json ... ``` or ``` ... ```)
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch?.[1]) {
    try {
      return JSON.parse(fenceMatch[1].trim());
    } catch {
      // continue to balanced bracket fallback
    }
  }

  // 3. First balanced JSON object or array in the output
  const firstObject = trimmed.indexOf("{");
  const firstArray = trimmed.indexOf("[");
  const candidates = [firstObject, firstArray].filter((idx) => idx !== -1);
  if (candidates.length === 0) return null;

  const start = Math.min(...candidates);
  const openChar = trimmed[start];
  const closeChar = openChar === "{" ? "}" : "]";
  const end = trimmed.lastIndexOf(closeChar);

  if (end > start) {
    try {
      return JSON.parse(trimmed.slice(start, end + 1));
    } catch {
      return null;
    }
  }

  return null;
}

function isRetryableError(error: unknown): boolean {
  const message =
    error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return (
    message.includes("429") ||
    message.includes("rate limit") ||
    message.includes("quota") ||
    message.includes("503") ||
    message.includes("overloaded") ||
    message.includes("unavailable") ||
    message.includes("timeout") ||
    message.includes("fetch failed") ||
    message.includes("econnreset")
  );
}

function isModelUnavailableError(error: unknown): boolean {
  const message =
    error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return (
    message.includes("404") ||
    message.includes("not found") ||
    message.includes("is not supported") ||
    message.includes("deprecated")
  );
}

async function withAbortableTimeout<T>(
  fn: (signal: AbortSignal) => Promise<T>,
  timeoutMs: number,
): Promise<T> {
  const controller = new AbortController();
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => {
      controller.abort();
      reject(
        new AIServiceError(
          `AI request timed out after ${Math.max(1, Math.round(timeoutMs / 1000))}s`,
          "AI_TIMEOUT",
          504,
        ),
      );
    }, timeoutMs);
  });

  try {
    return await Promise.race([fn(controller.signal), timeoutPromise]);
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface GenerateStructuredOptions<TSchema extends ZodTypeAny> {
  systemInstruction: string;
  prompt: string;
  schema: TSchema;
  responseSchema?: ResponseSchema;
  temperature?: number;
  maxOutputTokens?: number;
  timeoutMs?: number;
  totalTimeoutMs?: number;
  maxRetries?: number;
  preprocess?: (raw: unknown) => unknown;
}

/**
 * Generates structured JSON from Gemini using system instructions, JSON MIME mode,
 * abortable timeouts bounded to fit within Vercel's maxDuration, retries with backoff,
 * automatic fallback model, and strict Zod validation.
 */
export async function generateStructuredJSON<TSchema extends ZodTypeAny>(
  options: GenerateStructuredOptions<TSchema>,
): Promise<z.infer<TSchema>> {
  const {
    systemInstruction,
    prompt,
    schema,
    responseSchema,
    temperature = 0.7,
    maxOutputTokens = 8192,
    timeoutMs = 25_000,
    totalTimeoutMs = 52_000,
    maxRetries = 1,
    preprocess,
  } = options;

  const client = getGenAIClient();
  const modelsToTry = Array.from(
    new Set([DEFAULT_GEMINI_MODEL, FALLBACK_GEMINI_MODEL].filter(Boolean)),
  );

  const generationConfig: GenerationConfig = {
    temperature,
    topP: 0.95,
    topK: 40,
    maxOutputTokens,
    responseMimeType: "application/json",
    ...(responseSchema ? { responseSchema } : {}),
  };

  const deadline = Date.now() + totalTimeoutMs;
  const MIN_ATTEMPT_BUDGET_MS = 3_000;
  let lastError: unknown;

  for (const modelName of modelsToTry) {
    if (deadline - Date.now() < MIN_ATTEMPT_BUDGET_MS) {
      break;
    }

    const model = client.getGenerativeModel({
      model: modelName,
      systemInstruction,
      generationConfig,
    });

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const remainingMs = deadline - Date.now();
      if (remainingMs < MIN_ATTEMPT_BUDGET_MS) {
        break;
      }

      const attemptTimeoutMs = Math.min(timeoutMs, remainingMs);

      try {
        const result = await withAbortableTimeout(
          (signal) => model.generateContent(prompt, { signal }),
          attemptTimeoutMs,
        );
        const text = result.response.text();
        const extracted = extractJSON(text);

        if (extracted === null) {
          throw new AIServiceError(
            "AI returned a response that could not be parsed as valid JSON.",
            "AI_PARSE_ERROR",
            502,
          );
        }

        const prepared = preprocess ? preprocess(extracted) : extracted;
        const validated = schema.safeParse(prepared);

        if (!validated.success) {
          throw new AIServiceError(
            "AI response did not match the expected structure.",
            "AI_VALIDATION_ERROR",
            502,
            validated.error.flatten(),
          );
        }

        return validated.data;
      } catch (error) {
        lastError = error;

        if (error instanceof AIServiceError) {
          // On timeout, move directly to the fallback model instead of stalling on the same model
          if (error.code === "AI_TIMEOUT") {
            console.warn(
              `Gemini model "${modelName}" timed out after ${Math.round(attemptTimeoutMs / 1000)}s; trying fallback model if time permits.`,
            );
            break;
          }

          // Retry parse/validation errors up to maxRetries if budget remains
          const shouldRetry =
            attempt < maxRetries &&
            (error.code === "AI_PARSE_ERROR" ||
              error.code === "AI_VALIDATION_ERROR");
          if (shouldRetry && deadline - Date.now() > MIN_ATTEMPT_BUDGET_MS) {
            await sleep(400 * (attempt + 1));
            continue;
          }
          // Try fallback model if available
          break;
        }

        if (isModelUnavailableError(error)) {
          console.warn(
            `Gemini model "${modelName}" unavailable, trying fallback model if configured.`,
          );
          break;
        }

        if (isRetryableError(error) && attempt < maxRetries) {
          const backoffMs = 500 * Math.pow(2, attempt);
          if (deadline - Date.now() - backoffMs > MIN_ATTEMPT_BUDGET_MS) {
            await sleep(backoffMs);
            continue;
          }
        }

        break;
      }
    }
  }

  if (lastError instanceof AIServiceError) {
    throw lastError;
  }

  const rawMessage =
    lastError instanceof Error ? lastError.message : "Unknown AI provider error";

  if (rawMessage.toLowerCase().includes("429") || rawMessage.toLowerCase().includes("quota")) {
    throw new AIServiceError(
      "AI rate limit exceeded. Please wait a moment and try again.",
      "AI_RATE_LIMIT",
      429,
    );
  }

  throw new AIServiceError(
    "Failed to generate AI response. Please try again.",
    "AI_UPSTREAM_ERROR",
    502,
    rawMessage,
  );
}

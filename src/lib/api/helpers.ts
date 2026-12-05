import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { type z, type ZodTypeAny } from "zod";
import { AIServiceError } from "@/lib/ai/client";

interface RateLimitEntry {
  timestamps: number[];
}

const rateLimitStore = new Map<string, RateLimitEntry>();

/**
 * Simple in-memory sliding-window rate limiter (per user + route).
 * Note: For multi-instance deployments, back this with Redis/Upstash.
 */
export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
  const entry = rateLimitStore.get(key) ?? { timestamps: [] };
  entry.timestamps = entry.timestamps.filter((ts) => ts > cutoff);

  if (entry.timestamps.length >= maxRequests) {
    const oldest = entry.timestamps[0];
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    rateLimitStore.set(key, entry);
    return { allowed: false, retryAfterSec };
  }

  entry.timestamps.push(now);
  rateLimitStore.set(key, entry);

  // Opportunistic cleanup to keep memory bounded
  if (rateLimitStore.size > 1000) {
    rateLimitStore.forEach((val, storeKey) => {
      if (val.timestamps.every((ts) => ts <= cutoff)) {
        rateLimitStore.delete(storeKey);
      }
    });
  }

  return { allowed: true, retryAfterSec: 0 };
}

/**
 * Verifies that the request comes from an authenticated Clerk user
 * and optionally enforces per-user rate limiting.
 */
export async function requireAuthenticatedUser(options?: {
  route: string;
  maxRequests?: number;
  windowMs?: number;
}): Promise<{ userId: string } | { errorResponse: NextResponse }> {
  const { userId } = await auth();

  if (!userId) {
    return {
      errorResponse: NextResponse.json(
        { error: "Authentication required", code: "UNAUTHORIZED" },
        { status: 401 },
      ),
    };
  }

  if (options?.maxRequests && options?.windowMs) {
    const { allowed, retryAfterSec } = checkRateLimit(
      `${options.route}:${userId}`,
      options.maxRequests,
      options.windowMs,
    );

    if (!allowed) {
      return {
        errorResponse: NextResponse.json(
          {
            error: `Too many requests. Please retry in ${retryAfterSec}s.`,
            code: "RATE_LIMITED",
          },
          {
            status: 429,
            headers: { "Retry-After": String(retryAfterSec) },
          },
        ),
      };
    }
  }

  return { userId };
}

/**
 * Safely parses and validates a JSON request body using a Zod schema.
 */
export async function parseJsonBody<TSchema extends ZodTypeAny>(
  req: Request,
  schema: TSchema,
): Promise<{ data: z.infer<TSchema> } | { errorResponse: NextResponse }> {
  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return {
      errorResponse: NextResponse.json(
        { error: "Invalid JSON in request body", code: "INVALID_JSON" },
        { status: 400 },
      ),
    };
  }

  const parsed = schema.safeParse(rawBody);
  if (!parsed.success) {
    return {
      errorResponse: NextResponse.json(
        {
          error: "Validation failed for request payload",
          code: "VALIDATION_ERROR",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 },
      ),
    };
  }

  return { data: parsed.data };
}

/**
 * Standardizes error handling across all API routes.
 */
export function handleRouteError(error: unknown, routeName: string): NextResponse {
  if (error instanceof AIServiceError) {
    console.error(`[${routeName}] ${error.code}: ${error.message}`, error.details ?? "");
    return NextResponse.json(
      {
        error: error.message,
        code: error.code,
      },
      { status: error.statusCode },
    );
  }

  const message =
    error instanceof Error ? error.message : "Internal server error";
  console.error(`[${routeName}] Unhandled error:`, error);

  return NextResponse.json(
    {
      error: "Internal server error",
      code: "INTERNAL_ERROR",
      ...(process.env.NODE_ENV !== "production" ? { details: message } : {}),
    },
    { status: 500 },
  );
}

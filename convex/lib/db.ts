import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";

export type AnyCtx = QueryCtx | MutationCtx;

export function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "general";
}

export async function findUserByClerkId(
  ctx: AnyCtx,
  clerkId: string,
): Promise<Doc<"users"> | null> {
  if (!clerkId) return null;
  return await ctx.db
    .query("users")
    .withIndex("by_clerk_id", (q) => q.eq("clerkId", clerkId))
    .first();
}

export async function getCurrentUser(
  ctx: AnyCtx,
): Promise<Doc<"users"> | null> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return null;
  return await findUserByClerkId(ctx, identity.subject);
}

/**
 * Resolves the authenticated Clerk user to their canonical Convex `users` document.
 * In mutations, auto-provisions the user record on first write if webhook sync hasn't arrived yet.
 */
export async function requireUser(ctx: MutationCtx): Promise<Doc<"users">> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    throw new Error("User is not authenticated");
  }

  const existing = await findUserByClerkId(ctx, identity.subject);
  if (existing) return existing;

  const now = Date.now();
  const name =
    identity.name ||
    [identity.givenName, identity.familyName].filter(Boolean).join(" ") ||
    identity.nickname ||
    identity.email?.split("@")[0] ||
    "User";

  const id = await ctx.db.insert("users", {
    clerkId: identity.subject,
    name,
    email: identity.email || "",
    image: identity.pictureUrl,
    role: "candidate",
    createdAt: now,
    updatedAt: now,
  });

  const created = await ctx.db.get(id);
  if (!created) {
    throw new Error("Failed to provision user record");
  }
  return created;
}

export async function requireInterviewer(
  ctx: MutationCtx,
): Promise<Doc<"users">> {
  const user = await requireUser(ctx);
  if (user.role !== "interviewer") {
    throw new Error("Interviewer permissions are required for this action");
  }
  return user;
}

/**
 * Normalizes company records so jobs, study plans, and AI mock interviews share
 * a single canonical company entity instead of duplicating company strings.
 */
export async function getOrCreateCompany(
  ctx: MutationCtx,
  rawName: string,
): Promise<Id<"companies">> {
  const cleanName = rawName.trim() || "Independent";
  const slug = slugify(cleanName);

  const existing = await ctx.db
    .query("companies")
    .withIndex("by_slug", (q) => q.eq("slug", slug))
    .first();

  if (existing) return existing._id;

  return await ctx.db.insert("companies", {
    name: cleanName,
    slug,
    createdAt: Date.now(),
  });
}

/**
 * Normalizes flashcard decks per user so categories never drift out of sync with cards.
 */
export async function getOrCreateFlashcardDeck(
  ctx: MutationCtx,
  userRef: Id<"users">,
  rawName: string,
): Promise<Id<"flashcardDecks">> {
  const name = rawName.trim() || "General";
  const slug = slugify(name);

  const existing = await ctx.db
    .query("flashcardDecks")
    .withIndex("by_user_and_slug", (q) =>
      q.eq("userRef", userRef).eq("slug", slug),
    )
    .first();

  if (existing) return existing._id;

  return await ctx.db.insert("flashcardDecks", {
    userRef,
    name,
    slug,
    createdAt: Date.now(),
  });
}

export async function resolveUserByClerkIdOrCreateStub(
  ctx: MutationCtx,
  clerkId: string,
  defaultRole: "candidate" | "interviewer" = "candidate",
): Promise<Id<"users">> {
  const existing = await findUserByClerkId(ctx, clerkId);
  if (existing) return existing._id;

  const now = Date.now();
  return await ctx.db.insert("users", {
    clerkId,
    name: "Legacy User",
    email: "",
    role: defaultRole,
    createdAt: now,
    updatedAt: now,
  });
}

export function inferQuizDifficulty(
  description?: string,
): "easy" | "medium" | "hard" {
  const matched = description
    ?.toLowerCase()
    .match(/\b(easy|medium|hard)\b/)?.[1];
  if (matched === "easy" || matched === "medium" || matched === "hard") {
    return matched;
  }
  return "medium";
}

export function normalizeInterviewStatus(
  status: string,
):
  | "upcoming"
  | "ongoing"
  | "live"
  | "completed"
  | "succeeded"
  | "failed"
  | "cancelled" {
  switch (status.toLowerCase()) {
    case "upcoming":
      return "upcoming";
    case "ongoing":
      return "ongoing";
    case "live":
      return "live";
    case "completed":
      return "completed";
    case "succeeded":
      return "succeeded";
    case "failed":
      return "failed";
    case "cancelled":
    case "canceled":
      return "cancelled";
    default:
      return "upcoming";
  }
}

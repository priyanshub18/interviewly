import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireUser } from "./lib/db";

/**
 * Subscribe to the shared code state for a live interview call.
 * Uses Convex reactive queries so candidate & interviewer see updates
 * in real time without needing any standalone WebSocket server.
 */
export const getCodeSession = query({
  args: { streamCallId: v.string() },
  handler: async (ctx, { streamCallId }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;

    return await ctx.db
      .query("interviewCodeSessions")
      .withIndex("by_stream_call_id", (q) => q.eq("streamCallId", streamCallId))
      .first();
  },
});

/**
 * Upserts the shared code state for a live interview call.
 * Includes a server-side no-op guard so identical payloads never trigger
 * unnecessary database writes.
 */
export const syncCodeSession = mutation({
  args: {
    streamCallId: v.string(),
    activeQuestionId: v.optional(v.string()),
    language: v.string(),
    code: v.string(),
    codeKey: v.optional(v.string()),
    updatedByName: v.string(),
    updatedByRole: v.union(v.literal("candidate"), v.literal("interviewer")),
    clientSessionId: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const now = Date.now();

    const existing = await ctx.db
      .query("interviewCodeSessions")
      .withIndex("by_stream_call_id", (q) =>
        q.eq("streamCallId", args.streamCallId),
      )
      .first();

    const key =
      args.codeKey || `${args.activeQuestionId || "scratchpad"}:${args.language}`;

    if (existing) {
      const existingByKey = existing.codeByKey ?? {};
      const isUnchanged =
        existing.code === args.code &&
        existing.language === args.language &&
        (existing.activeQuestionId ?? "") === (args.activeQuestionId ?? "") &&
        existingByKey[key] === args.code;

      if (isUnchanged) {
        return { updatedAt: existing.updatedAt, skipped: true };
      }

      await ctx.db.patch(existing._id, {
        ...(args.activeQuestionId !== undefined
          ? { activeQuestionId: args.activeQuestionId }
          : {}),
        language: args.language,
        code: args.code,
        codeByKey: {
          ...existingByKey,
          [key]: args.code,
        },
        updatedByClerkId: user.clerkId,
        updatedByName: args.updatedByName,
        updatedByRole: args.updatedByRole,
        clientSessionId: args.clientSessionId,
        updatedAt: now,
      });

      return { updatedAt: now, skipped: false };
    }

    const interview = await ctx.db
      .query("interviews")
      .withIndex("by_stream_id", (q) => q.eq("streamCallId", args.streamCallId))
      .first();

    await ctx.db.insert("interviewCodeSessions", {
      streamCallId: args.streamCallId,
      ...(interview ? { interviewId: interview._id } : {}),
      ...(args.activeQuestionId !== undefined
        ? { activeQuestionId: args.activeQuestionId }
        : {}),
      language: args.language,
      code: args.code,
      codeByKey: { [key]: args.code },
      updatedByClerkId: user.clerkId,
      updatedByName: args.updatedByName,
      updatedByRole: args.updatedByRole,
      clientSessionId: args.clientSessionId,
      updatedAt: now,
    });

    return { updatedAt: now, skipped: false };
  },
});

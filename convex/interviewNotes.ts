import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getCurrentUser, requireInterviewer } from "./lib/db";

const noteItemValidator = v.object({
  text: v.string(),
  tag: v.string(),
  time: v.string(),
  elapsedTime: v.string(),
});

/**
 * Retrieves saved private interviewer notes for an interview call.
 * Restricted strictly to interviewer accounts.
 */
export const getNotesByStreamCallId = query({
  args: { streamCallId: v.string() },
  handler: async (ctx, { streamCallId }) => {
    const user = await getCurrentUser(ctx);
    if (!user || user.role !== "interviewer") return null;

    return await ctx.db
      .query("interviewNotes")
      .withIndex("by_stream_call_id", (q) => q.eq("streamCallId", streamCallId))
      .first();
  },
});

/**
 * Persists private interviewer notes for an interview call.
 * Includes a server-side no-op guard so unchanged notes never cause extra writes.
 */
export const saveInterviewNotes = mutation({
  args: {
    streamCallId: v.string(),
    notes: v.array(noteItemValidator),
    elapsedTime: v.number(),
  },
  handler: async (ctx, args) => {
    const interviewer = await requireInterviewer(ctx);
    const now = Date.now();

    const existing = await ctx.db
      .query("interviewNotes")
      .withIndex("by_stream_call_id", (q) =>
        q.eq("streamCallId", args.streamCallId),
      )
      .first();

    if (existing) {
      const sameNotes =
        JSON.stringify(existing.notes) === JSON.stringify(args.notes);
      if (sameNotes && existing.elapsedTime === args.elapsedTime) {
        return { updatedAt: existing.updatedAt, skipped: true };
      }

      await ctx.db.patch(existing._id, {
        interviewerRef: interviewer._id,
        interviewerName: interviewer.name,
        notes: args.notes,
        elapsedTime: args.elapsedTime,
        updatedAt: now,
      });

      return { updatedAt: now, skipped: false };
    }

    const interview = await ctx.db
      .query("interviews")
      .withIndex("by_stream_id", (q) => q.eq("streamCallId", args.streamCallId))
      .first();

    await ctx.db.insert("interviewNotes", {
      streamCallId: args.streamCallId,
      ...(interview ? { interviewId: interview._id } : {}),
      interviewerRef: interviewer._id,
      interviewerName: interviewer.name,
      notes: args.notes,
      elapsedTime: args.elapsedTime,
      updatedAt: now,
    });

    return { updatedAt: now, skipped: false };
  },
});

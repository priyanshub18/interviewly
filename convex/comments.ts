import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { requireUser } from "./lib/db";

export const addComment = mutation({
  args: {
    interviewId: v.id("interviews"),
    content: v.string(),
    rating: v.number(),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);

    const interview = await ctx.db.get(args.interviewId);
    if (!interview) {
      throw new Error("Interview not found");
    }

    return await ctx.db.insert("comments", {
      interviewId: args.interviewId,
      interviewerRef: user._id,
      content: args.content,
      rating: args.rating,
      createdAt: Date.now(),
    });
  },
});

export const getComments = query({
  args: { interviewId: v.id("interviews") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];

    const comments = await ctx.db
      .query("comments")
      .withIndex("by_interview_id", (q) =>
        q.eq("interviewId", args.interviewId),
      )
      .collect();

    return await Promise.all(
      comments.map(async (comment) => {
        const interviewer = comment.interviewerRef
          ? await ctx.db.get(comment.interviewerRef)
          : null;
        return {
          ...comment,
          // Hydrated Clerk ID & interviewer profile for seamless UI display
          interviewerId: interviewer?.clerkId ?? "",
          interviewer: interviewer
            ? {
                _id: interviewer._id,
                clerkId: interviewer.clerkId,
                name: interviewer.name,
                image: interviewer.image,
              }
            : null,
        };
      }),
    );
  },
});

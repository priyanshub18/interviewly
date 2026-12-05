import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { requireUser } from "./lib/db";
import { questionDifficultyValidator } from "./lib/validators";

export const createQuestion = mutation({
  args: {
    q_id: v.string(),
    number: v.number(),
    title: v.string(),
    description: v.string(),
    difficulty: questionDifficultyValidator,
    examples: v.array(
      v.object({
        input: v.string(),
        output: v.string(),
        explanation: v.optional(v.string()),
      }),
    ),
    constraints: v.array(v.string()),
    starterCode: v.array(
      v.object({
        lang: v.string(),
        code: v.string(),
      }),
    ),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);

    const alreadyExists = await ctx.db
      .query("questions")
      .withIndex("by_qid", (q) => q.eq("q_id", args.q_id))
      .first();

    if (alreadyExists) throw new Error("Question already exists");

    return await ctx.db.insert("questions", {
      ...args,
      createdByRef: user._id,
      createdAt: Date.now(),
    });
  },
});

export const getQuestionsById = query({
  args: { ids: v.array(v.string()) },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];

    if (!args.ids.length) return [];

    const results = await Promise.all(
      args.ids.map((id) =>
        ctx.db
          .query("questions")
          .withIndex("by_qid", (q) => q.eq("q_id", id))
          .first(),
      ),
    );

    return results.filter((q): q is NonNullable<typeof q> => q !== null);
  },
});

export const getAllQuestions = query({
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];

    return await ctx.db.query("questions").collect();
  },
});

import { mutation, query, type QueryCtx } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import { v } from "convex/values";
import {
  getCurrentUser,
  inferQuizDifficulty,
  requireUser,
} from "./lib/db";
import {
  quizAttemptAnswerValidator,
  quizDifficultyValidator,
  quizQuestionValidator,
  quizResourceValidator,
} from "./lib/validators";

async function hydrateQuiz(ctx: QueryCtx, quiz: Doc<"quizzes">) {
  const [owner, attemptRows] = await Promise.all([
    quiz.userRef ? ctx.db.get(quiz.userRef) : null,
    ctx.db
      .query("quizAttempts")
      .withIndex("by_quiz_and_attempt", (q) => q.eq("quizRef", quiz._id))
      .collect(),
  ]);

  const sortedAttempts = [...attemptRows].sort(
    (a, b) => a.attemptNumber - b.attemptNumber,
  );

  return {
    ...quiz,
    userId: owner?.clerkId ?? "",
    difficulty: quiz.difficulty ?? inferQuizDifficulty(quiz.description),
    totalQuestions: quiz.questions.length,
    attempts: sortedAttempts.length,
    attemptsHistory: sortedAttempts.map((attempt) => ({
      attemptId: attempt.attemptNumber,
      completedOn: attempt.completedOn,
      score: attempt.score,
      correctAnswers: attempt.correctAnswers,
      incorrectAnswers: attempt.incorrectAnswers,
      skippedAnswers: attempt.skippedAnswers,
      timeSpent: attempt.timeSpent,
      questions: attempt.answers,
    })),
  };
}

export const saveQuizRecord = mutation({
  args: {
    userId: v.optional(v.string()),
    quizId: v.string(),
    title: v.string(),
    category: v.string(),
    difficulty: v.optional(quizDifficultyValidator),
    description: v.string(),
    totalTime: v.number(),
    totalQuestions: v.optional(v.number()),
    questions: v.array(quizQuestionValidator),
    badges: v.array(v.string()),
    strongAreas: v.array(v.string()),
    weakAreas: v.array(v.string()),
    attempts: v.optional(v.number()),
    attemptsHistory: v.array(
      v.object({
        attemptId: v.number(),
        completedOn: v.string(),
        score: v.number(),
        correctAnswers: v.number(),
        incorrectAnswers: v.number(),
        skippedAnswers: v.number(),
        timeSpent: v.string(),
        questions: v.array(quizAttemptAnswerValidator),
      }),
    ),
    recommendedResources: v.array(quizResourceValidator),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const now = Date.now();
    const difficulty = args.difficulty ?? inferQuizDifficulty(args.description);

    const existing = await ctx.db
      .query("quizzes")
      .withIndex("by_quizId", (q) => q.eq("quizId", args.quizId))
      .first();

    if (existing) {
      if (existing.userRef !== user._id) {
        throw new Error("Unauthorized to update this quiz");
      }

      const existingAttempts = await ctx.db
        .query("quizAttempts")
        .withIndex("by_quiz_ref", (q) => q.eq("quizRef", existing._id))
        .collect();

      let nextAttemptNumber =
        existingAttempts.reduce(
          (max, item) => Math.max(max, item.attemptNumber),
          0,
        ) + 1;

      await ctx.db.patch(existing._id, {
        title: args.title,
        category: args.category,
        difficulty,
        description: args.description,
        totalTime: args.totalTime,
        questions: args.questions,
        badges: args.badges,
        strongAreas: args.strongAreas,
        weakAreas: args.weakAreas,
        recommendedResources: args.recommendedResources,
        updatedAt: now,
      });

      for (const attempt of args.attemptsHistory) {
        const parsedTime = Date.parse(attempt.completedOn);
        await ctx.db.insert("quizAttempts", {
          quizRef: existing._id,
          userRef: user._id,
          attemptNumber: nextAttemptNumber++,
          completedOn: attempt.completedOn,
          completedAt: Number.isFinite(parsedTime) ? parsedTime : now,
          score: attempt.score,
          correctAnswers: attempt.correctAnswers,
          incorrectAnswers: attempt.incorrectAnswers,
          skippedAnswers: attempt.skippedAnswers,
          timeSpent: attempt.timeSpent,
          answers: attempt.questions,
        });
      }

      return { status: "updated" };
    }

    const quizDocId = await ctx.db.insert("quizzes", {
      userRef: user._id,
      quizId: args.quizId,
      title: args.title,
      category: args.category,
      difficulty,
      description: args.description,
      totalTime: args.totalTime,
      questions: args.questions,
      badges: args.badges,
      strongAreas: args.strongAreas,
      weakAreas: args.weakAreas,
      recommendedResources: args.recommendedResources,
      createdAt: now,
      updatedAt: now,
    });

    for (let idx = 0; idx < args.attemptsHistory.length; idx++) {
      const attempt = args.attemptsHistory[idx];
      const parsedTime = Date.parse(attempt.completedOn);
      await ctx.db.insert("quizAttempts", {
        quizRef: quizDocId,
        userRef: user._id,
        attemptNumber: idx + 1,
        completedOn: attempt.completedOn,
        completedAt: Number.isFinite(parsedTime) ? parsedTime : now,
        score: attempt.score,
        correctAnswers: attempt.correctAnswers,
        incorrectAnswers: attempt.incorrectAnswers,
        skippedAnswers: attempt.skippedAnswers,
        timeSpent: attempt.timeSpent,
        answers: attempt.questions,
      });
    }

    return { status: "created" };
  },
});

export const getQuizHistoryByUser = query({
  args: { userId: v.optional(v.string()) },
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (!user) return [];

    const quizzes = await ctx.db
      .query("quizzes")
      .withIndex("by_user_ref", (q) => q.eq("userRef", user._id))
      .collect();

    return await Promise.all(quizzes.map((q) => hydrateQuiz(ctx, q)));
  },
});

export const getQuizByQuizId = query({
  args: { quizId: v.string() },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    if (!user) return null;

    const quiz = await ctx.db
      .query("quizzes")
      .withIndex("by_quizId", (q) => q.eq("quizId", args.quizId))
      .first();

    if (!quiz || quiz.userRef !== user._id) {
      return null;
    }

    return await hydrateQuiz(ctx, quiz);
  },
});

export const getQuizSummaries = query({
  args: { userId: v.optional(v.string()) },
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (!user) return { summaries: [] };

    const quizzes = await ctx.db
      .query("quizzes")
      .withIndex("by_user_ref", (q) => q.eq("userRef", user._id))
      .collect();

    const summaryItems = await Promise.all(
      quizzes.map(async (quiz) => {
        const attempts = await ctx.db
          .query("quizAttempts")
          .withIndex("by_quiz_and_attempt", (q) => q.eq("quizRef", quiz._id))
          .collect();

        if (attempts.length === 0) return null;

        const sorted = [...attempts].sort(
          (a, b) => a.attemptNumber - b.attemptNumber,
        );
        const lastAttempt = sorted[sorted.length - 1];
        const secondLastAttempt =
          sorted.length >= 2 ? sorted[sorted.length - 2] : null;
        const improvement = secondLastAttempt
          ? lastAttempt.score - secondLastAttempt.score
          : 0;

        return {
          id: quiz.quizId,
          title: quiz.title,
          category: quiz.category,
          completedOn: lastAttempt.completedOn,
          score: lastAttempt.score,
          totalQuestions: quiz.questions.length,
          timeSpent: lastAttempt.timeSpent,
          badges: quiz.badges,
          improvement,
        };
      }),
    );

    return {
      summaries: summaryItems.filter(
        (item): item is NonNullable<typeof item> => item !== null,
      ),
    };
  },
});

export const getQuizConfig = query({
  args: { quizId: v.string() },
  handler: async (ctx, { quizId }) => {
    const user = await getCurrentUser(ctx);
    if (!user) return { topic: "", difficulty: "medium" };

    const quiz = await ctx.db
      .query("quizzes")
      .withIndex("by_quizId", (q) => q.eq("quizId", quizId))
      .first();

    if (!quiz || quiz.userRef !== user._id) {
      return { topic: "", difficulty: "medium" };
    }

    return {
      topic: quiz.category || quiz.title || "",
      difficulty: quiz.difficulty ?? inferQuizDifficulty(quiz.description),
    };
  },
});

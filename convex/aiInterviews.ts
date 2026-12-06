import { v } from "convex/values";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import {
  getCurrentUser,
  getOrCreateCompany,
  requireUser,
} from "./lib/db";
import {
  aiExperienceLevelValidator,
  aiInterviewStatusValidator,
  aiInterviewTypeValidator,
  aiReportObjectValidator,
} from "./lib/validators";

const transcriptItemValidator = v.object({
  id: v.string(),
  role: v.union(v.literal("interviewer"), v.literal("candidate")),
  text: v.string(),
  topic: v.optional(v.string()),
  timestamp: v.number(),
});

async function hydrateAIInterview(
  ctx: QueryCtx,
  interview: Doc<"aiInterviews">,
  includeTurns: boolean,
) {
  const [company, owner, reportDoc, turnRows] = await Promise.all([
    interview.companyId ? ctx.db.get(interview.companyId) : null,
    interview.userRef ? ctx.db.get(interview.userRef) : null,
    ctx.db
      .query("aiInterviewReports")
      .withIndex("by_ai_interview", (q) => q.eq("aiInterviewId", interview._id))
      .first(),
    includeTurns
      ? ctx.db
          .query("aiInterviewTurns")
          .withIndex("by_ai_interview_and_index", (q) =>
            q.eq("aiInterviewId", interview._id),
          )
          .collect()
      : Promise.resolve([]),
  ]);

  const sortedTurns = [...turnRows].sort((a, b) => a.turnIndex - b.turnIndex);

  const report = reportDoc
    ? {
        overallScore: reportDoc.overallScore,
        recommendation: reportDoc.recommendation,
        executiveSummary: reportDoc.executiveSummary,
        categoryScores: reportDoc.categoryScores,
        strengths: reportDoc.strengths,
        areasForImprovement: reportDoc.areasForImprovement,
        questionBreakdown: reportDoc.questionBreakdown,
        actionPlan: reportDoc.actionPlan,
      }
    : undefined;

  return {
    ...interview,
    userId: owner?.clerkId ?? "",
    company: company?.name ?? "Independent",
    transcript: sortedTurns.map((t) => ({
      id: t.turnKey,
      role: t.role,
      text: t.text,
      topic: t.topic,
      timestamp: t.timestamp,
    })),
    ...(report ? { report } : {}),
  };
}

async function syncTranscriptTurns(
  ctx: MutationCtx,
  aiInterviewId: Id<"aiInterviews">,
  transcript: Array<{
    id: string;
    role: "interviewer" | "candidate";
    text: string;
    topic?: string;
    timestamp: number;
  }>,
) {
  const existingTurns = await ctx.db
    .query("aiInterviewTurns")
    .withIndex("by_ai_interview_and_index", (q) =>
      q.eq("aiInterviewId", aiInterviewId),
    )
    .collect();

  const existingByIndex = new Map(existingTurns.map((t) => [t.turnIndex, t]));

  for (let i = 0; i < transcript.length; i++) {
    const turn = transcript[i];
    const existing = existingByIndex.get(i);
    if (existing) {
      if (
        existing.text !== turn.text ||
        existing.topic !== turn.topic ||
        existing.turnKey !== turn.id
      ) {
        await ctx.db.patch(existing._id, {
          turnKey: turn.id,
          role: turn.role,
          text: turn.text,
          topic: turn.topic,
          timestamp: turn.timestamp,
        });
      }
    } else {
      await ctx.db.insert("aiInterviewTurns", {
        aiInterviewId,
        turnIndex: i,
        turnKey: turn.id,
        role: turn.role,
        text: turn.text,
        topic: turn.topic,
        timestamp: turn.timestamp,
      });
    }
  }

  // Trim any stale turns beyond the current transcript length
  for (const existing of existingTurns) {
    if (existing.turnIndex >= transcript.length) {
      await ctx.db.delete(existing._id);
    }
  }
}

export const createAIInterview = mutation({
  args: {
    role: v.string(),
    company: v.string(),
    jobId: v.optional(v.id("jobs")),
    experienceLevel: aiExperienceLevelValidator,
    interviewType: aiInterviewTypeValidator,
    techStack: v.array(v.string()),
    questionCount: v.number(),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const companyId = await getOrCreateCompany(ctx, args.company);

    return await ctx.db.insert("aiInterviews", {
      userRef: user._id,
      companyId,
      ...(args.jobId ? { jobId: args.jobId } : {}),
      role: args.role,
      experienceLevel: args.experienceLevel,
      interviewType: args.interviewType,
      techStack: args.techStack,
      questionCount: args.questionCount,
      status: "created",
      durationSeconds: 0,
      createdAt: Date.now(),
    });
  },
});

export const getMyAIInterviews = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (!user) return [];

    const interviews = await ctx.db
      .query("aiInterviews")
      .withIndex("by_user_ref", (q) => q.eq("userRef", user._id))
      .order("desc")
      .collect();

    return await Promise.all(
      interviews.map((i) => hydrateAIInterview(ctx, i, false)),
    );
  },
});

export const getAIInterviewById = query({
  args: { id: v.id("aiInterviews") },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    if (!user) return null;

    const interview = await ctx.db.get(args.id);
    if (!interview || interview.userRef !== user._id) {
      return null;
    }

    return await hydrateAIInterview(ctx, interview, true);
  },
});

export const updateTranscriptAndStatus = mutation({
  args: {
    id: v.id("aiInterviews"),
    status: aiInterviewStatusValidator,
    transcript: v.array(transcriptItemValidator),
    durationSeconds: v.number(),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);

    const existing = await ctx.db.get(args.id);
    if (!existing || existing.userRef !== user._id) {
      throw new Error("Interview not found or access denied");
    }

    await syncTranscriptTurns(ctx, args.id, args.transcript);

    await ctx.db.patch(args.id, {
      status: args.status,
      durationSeconds: args.durationSeconds,
    });
  },
});

export const completeAIInterview = mutation({
  args: {
    id: v.id("aiInterviews"),
    transcript: v.array(transcriptItemValidator),
    durationSeconds: v.number(),
    report: aiReportObjectValidator,
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);

    const existing = await ctx.db.get(args.id);
    if (!existing || existing.userRef !== user._id) {
      throw new Error("Interview not found or access denied");
    }

    const now = Date.now();
    await syncTranscriptTurns(ctx, args.id, args.transcript);

    const existingReport = await ctx.db
      .query("aiInterviewReports")
      .withIndex("by_ai_interview", (q) => q.eq("aiInterviewId", args.id))
      .first();

    if (existingReport) {
      await ctx.db.patch(existingReport._id, {
        ...args.report,
        createdAt: now,
      });
    } else {
      await ctx.db.insert("aiInterviewReports", {
        aiInterviewId: args.id,
        userRef: user._id,
        ...args.report,
        createdAt: now,
      });
    }

    await ctx.db.patch(args.id, {
      status: "completed",
      durationSeconds: args.durationSeconds,
      completedAt: now,
    });
  },
});

export const deleteAIInterview = mutation({
  args: { id: v.id("aiInterviews") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);

    const existing = await ctx.db.get(args.id);
    if (!existing || existing.userRef !== user._id) {
      throw new Error("Interview not found or access denied");
    }

    // Cascading delete of child turns and report
    const [turns, reports] = await Promise.all([
      ctx.db
        .query("aiInterviewTurns")
        .withIndex("by_ai_interview_and_index", (q) =>
          q.eq("aiInterviewId", args.id),
        )
        .collect(),
      ctx.db
        .query("aiInterviewReports")
        .withIndex("by_ai_interview", (q) => q.eq("aiInterviewId", args.id))
        .collect(),
    ]);

    await Promise.all([
      ...turns.map((t) => ctx.db.delete(t._id)),
      ...reports.map((r) => ctx.db.delete(r._id)),
    ]);

    await ctx.db.delete(args.id);
    return { success: true };
  },
});

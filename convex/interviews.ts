import { internalMutation, mutation, query, type QueryCtx } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import { v } from "convex/values";
import {
  findUserByClerkId,
  getCurrentUser,
  normalizeInterviewStatus,
  requireUser,
  resolveUserByClerkIdOrCreateStub,
} from "./lib/db";

async function hydrateInterview(ctx: QueryCtx, interview: Doc<"interviews">) {
  const [candidate, participantRows, questionLinks] = await Promise.all([
    interview.candidateRef ? ctx.db.get(interview.candidateRef) : null,
    ctx.db
      .query("interviewParticipants")
      .withIndex("by_interview", (q) => q.eq("interviewId", interview._id))
      .collect(),
    ctx.db
      .query("interviewQuestions")
      .withIndex("by_interview", (q) => q.eq("interviewId", interview._id))
      .collect(),
  ]);

  const interviewerParticipantRows = participantRows.filter(
    (p) => p.role === "interviewer",
  );
  const interviewerUsers = await Promise.all(
    interviewerParticipantRows.map((p) => ctx.db.get(p.userRef)),
  );

  const sortedQuestionLinks = [...questionLinks].sort(
    (a, b) => a.order - b.order,
  );
  const questionDocs = await Promise.all(
    sortedQuestionLinks.map((link) => ctx.db.get(link.questionId)),
  );

  return {
    ...interview,
    candidateId: candidate?.clerkId ?? "",
    interviewerIds: interviewerUsers
      .filter((u): u is Doc<"users"> => u !== null)
      .map((u) => u.clerkId),
    questions: questionDocs
      .filter((q): q is Doc<"questions"> => q !== null)
      .map((q) => q.q_id),
  };
}

export const getAllInterviews = query({
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];

    const interviews = await ctx.db.query("interviews").collect();
    return await Promise.all(interviews.map((i) => hydrateInterview(ctx, i)));
  },
});

export const getMyInterviews = query({
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (!user) return [];

    const interviews = await ctx.db
      .query("interviews")
      .withIndex("by_candidate_ref_and_status", (q) =>
        q.eq("candidateRef", user._id),
      )
      .collect();

    return await Promise.all(interviews.map((i) => hydrateInterview(ctx, i)));
  },
});

export const getInterviewsAsInterviewer = query({
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (!user) return [];

    const participations = await ctx.db
      .query("interviewParticipants")
      .withIndex("by_user_and_role", (q) =>
        q.eq("userRef", user._id).eq("role", "interviewer"),
      )
      .collect();

    const interviews = (
      await Promise.all(participations.map((p) => ctx.db.get(p.interviewId)))
    ).filter((i): i is Doc<"interviews"> => i !== null);

    return await Promise.all(interviews.map((i) => hydrateInterview(ctx, i)));
  },
});

export const getUpcomingInterviews = query({
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (!user) return [];

    const upcoming = await ctx.db
      .query("interviews")
      .withIndex("by_candidate_ref_and_status", (q) =>
        q.eq("candidateRef", user._id).eq("status", "upcoming"),
      )
      .collect();

    return await Promise.all(upcoming.map((i) => hydrateInterview(ctx, i)));
  },
});

export const getNumberofInterviews = query({
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (!user) return 0;

    const upcoming = await ctx.db
      .query("interviews")
      .withIndex("by_candidate_ref_and_status", (q) =>
        q.eq("candidateRef", user._id).eq("status", "upcoming"),
      )
      .collect();

    return upcoming.length;
  },
});

export const getInterviewByStreamCallId = query({
  args: { streamCallId: v.string() },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;

    const interview = await ctx.db
      .query("interviews")
      .withIndex("by_stream_id", (q) => q.eq("streamCallId", args.streamCallId))
      .first();

    return interview ? await hydrateInterview(ctx, interview) : null;
  },
});

export const getCodesIdByStreamCallId = query({
  args: { streamCallId: v.string() },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];

    const interview = await ctx.db
      .query("interviews")
      .withIndex("by_stream_id", (q) => q.eq("streamCallId", args.streamCallId))
      .first();

    if (!interview) return [];

    const links = await ctx.db
      .query("interviewQuestions")
      .withIndex("by_interview", (q) => q.eq("interviewId", interview._id))
      .collect();

    const sorted = [...links].sort((a, b) => a.order - b.order);
    const questionDocs = await Promise.all(
      sorted.map((link) => ctx.db.get(link.questionId)),
    );

    return questionDocs
      .filter((q): q is Doc<"questions"> => q !== null)
      .map((q) => q.q_id);
  },
});

export const createInterview = mutation({
  args: {
    title: v.string(),
    description: v.optional(v.string()),
    startTime: v.number(),
    endTime: v.optional(v.number()),
    status: v.string(),
    streamCallId: v.string(),
    candidateId: v.string(),
    interviewerIds: v.array(v.string()),
    questions: v.array(v.string()),
    jobId: v.optional(v.id("jobs")),
    applicationId: v.optional(v.id("jobApplications")),
  },
  handler: async (ctx, args) => {
    await requireUser(ctx);

    const candidateRef = await resolveUserByClerkIdOrCreateStub(
      ctx,
      args.candidateId,
      "candidate",
    );

    const interviewId = await ctx.db.insert("interviews", {
      candidateRef,
      ...(args.jobId ? { jobId: args.jobId } : {}),
      ...(args.applicationId ? { applicationId: args.applicationId } : {}),
      title: args.title,
      description: args.description,
      startTime: args.startTime,
      endTime: args.endTime,
      status: normalizeInterviewStatus(args.status),
      streamCallId: args.streamCallId,
    });

    const now = Date.now();
    // Candidate participant link
    await ctx.db.insert("interviewParticipants", {
      interviewId,
      userRef: candidateRef,
      role: "candidate",
      joinedAt: now,
    });

    // Interviewer participant links (deduplicated)
    const uniqueInterviewerClerkIds = Array.from(
      new Set(args.interviewerIds.filter(Boolean)),
    );
    for (const clerkId of uniqueInterviewerClerkIds) {
      const interviewerRef = await resolveUserByClerkIdOrCreateStub(
        ctx,
        clerkId,
        "interviewer",
      );
      if (interviewerRef === candidateRef) continue;
      await ctx.db.insert("interviewParticipants", {
        interviewId,
        userRef: interviewerRef,
        role: "interviewer",
        joinedAt: now,
      });
    }

    // Ordered coding question links
    const uniqueSlugs = Array.from(new Set(args.questions.filter(Boolean)));
    for (let idx = 0; idx < uniqueSlugs.length; idx++) {
      const slug = uniqueSlugs[idx];
      const questionDoc = await ctx.db
        .query("questions")
        .withIndex("by_qid", (q) => q.eq("q_id", slug))
        .first();
      if (questionDoc) {
        await ctx.db.insert("interviewQuestions", {
          interviewId,
          questionId: questionDoc._id,
          order: idx,
        });
      }
    }

    return interviewId;
  },
});

export const updateInterviewStatus = mutation({
  args: {
    id: v.id("interviews"),
    status: v.string(),
  },
  handler: async (ctx, args) => {
    await requireUser(ctx);

    const normalizedStatus = normalizeInterviewStatus(args.status);
    return await ctx.db.patch(args.id, {
      status: normalizedStatus,
      ...(normalizedStatus === "completed" ? { endTime: Date.now() } : {}),
    });
  },
});

export const updateExpiredMeetings = internalMutation({
  handler: async (ctx) => {
    const now = Date.now();
    const oneHourAgo = now - 3600000;

    const meetingsToUpdate = await ctx.db
      .query("interviews")
      .withIndex("by_status_and_time", (q) =>
        q.eq("status", "upcoming").lt("startTime", oneHourAgo),
      )
      .collect();

    await Promise.all(
      meetingsToUpdate.map((meeting) =>
        ctx.db.patch(meeting._id, { status: "completed", endTime: now }),
      ),
    );

    return { updatedCount: meetingsToUpdate.length };
  },
});

// Export helper for resolving clerkId in related callers if needed
export { findUserByClerkId };

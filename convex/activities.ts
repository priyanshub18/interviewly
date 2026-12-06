import { v } from "convex/values";
import { mutation, query, type QueryCtx } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import {
  getCurrentUser,
  requireUser,
  resolveUserByClerkIdOrCreateStub,
} from "./lib/db";
import {
  activityTargetValidator,
  activityTypeValidator,
} from "./lib/validators";

// Helper function to determine target based on type
export function getTargetForType(type: string): "user" | "admin" {
  switch (type) {
    case "application_reviewed":
    case "application_shortlisted":
    case "application_rejected":
    case "application_hired":
    case "meeting_scheduled":
      return "user";
    case "application_submitted":
    case "application_withdrawn":
    case "job_posted":
    case "job_closed":
      return "admin";
    default:
      return "user";
  }
}

const activityMetadataValidator = v.optional(
  v.object({
    jobTitle: v.optional(v.string()),
    companyName: v.optional(v.string()),
    applicantName: v.optional(v.string()),
    oldStatus: v.optional(v.string()),
    newStatus: v.optional(v.string()),
    notes: v.optional(v.string()),
  }),
);

async function hydrateActivity(ctx: QueryCtx, act: Doc<"activities">) {
  const [recipient, actor, job] = await Promise.all([
    act.userRef ? ctx.db.get(act.userRef) : null,
    act.relatedUserRef ? ctx.db.get(act.relatedUserRef) : null,
    act.jobId ? ctx.db.get(act.jobId) : null,
  ]);

  const company = job?.companyId ? await ctx.db.get(job.companyId) : null;

  return {
    ...act,
    userId: recipient?.clerkId ?? "",
    relatedUserId: actor?.clerkId,
    metadata: {
      ...(act.metadata ?? {}),
      jobTitle: act.metadata?.jobTitle ?? job?.title,
      companyName: act.metadata?.companyName ?? company?.name,
      applicantName: act.metadata?.applicantName ?? actor?.name,
    },
  };
}

// Create a new activity
export const createActivity = mutation({
  args: {
    type: activityTypeValidator,
    target: activityTargetValidator,
    title: v.string(),
    description: v.string(),
    userId: v.string(),
    relatedUserId: v.optional(v.string()),
    jobId: v.optional(v.id("jobs")),
    applicationId: v.optional(v.id("jobApplications")),
    interviewId: v.optional(v.id("interviews")),
    aiInterviewId: v.optional(v.id("aiInterviews")),
    metadata: activityMetadataValidator,
  },
  handler: async (ctx, args) => {
    await requireUser(ctx);

    const userRef = await resolveUserByClerkIdOrCreateStub(
      ctx,
      args.userId,
      "candidate",
    );
    const relatedUserRef = args.relatedUserId
      ? await resolveUserByClerkIdOrCreateStub(
          ctx,
          args.relatedUserId,
          "candidate",
        )
      : undefined;

    return await ctx.db.insert("activities", {
      type: args.type,
      target: args.target,
      title: args.title,
      description: args.description,
      userRef,
      ...(relatedUserRef ? { relatedUserRef } : {}),
      ...(args.jobId ? { jobId: args.jobId } : {}),
      ...(args.applicationId ? { applicationId: args.applicationId } : {}),
      ...(args.interviewId ? { interviewId: args.interviewId } : {}),
      ...(args.aiInterviewId ? { aiInterviewId: args.aiInterviewId } : {}),
      ...(args.metadata ? { metadata: args.metadata } : {}),
      isRead: false,
      createdAt: Date.now(),
      emailSent: false,
    });
  },
});

// Get activities for the authenticated user using compound indexes
export const getUserActivities = query({
  args: {
    limit: v.optional(v.number()),
    offset: v.optional(v.number()),
    target: v.optional(activityTargetValidator),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    if (!user) {
      return { activities: [], total: 0, hasMore: false };
    }

    const activities = args.target
      ? await ctx.db
          .query("activities")
          .withIndex("by_user_ref_and_target", (q) =>
            q.eq("userRef", user._id).eq("target", args.target!),
          )
          .order("desc")
          .collect()
      : await ctx.db
          .query("activities")
          .withIndex("by_user_ref", (q) => q.eq("userRef", user._id))
          .order("desc")
          .collect();

    const offset = args.offset || 0;
    const limit = args.limit || 10;
    const paginatedActivities = await Promise.all(
      activities.slice(offset, offset + limit).map((a) => hydrateActivity(ctx, a)),
    );

    return {
      activities: paginatedActivities,
      total: activities.length,
      hasMore: offset + limit < activities.length,
    };
  },
});

// Mark activity as read
export const markActivityAsRead = mutation({
  args: { activityId: v.id("activities") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);

    const activity = await ctx.db.get(args.activityId);
    if (!activity || activity.userRef !== user._id) {
      throw new Error("Activity not found or access denied");
    }

    return await ctx.db.patch(args.activityId, { isRead: true });
  },
});

// Mark all activities as read for the authenticated user using compound index
export const markAllActivitiesAsRead = mutation({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);

    const unreadActivities = await ctx.db
      .query("activities")
      .withIndex("by_user_ref_and_read", (q) =>
        q.eq("userRef", user._id).eq("isRead", false),
      )
      .collect();

    await Promise.all(
      unreadActivities.map((activity) =>
        ctx.db.patch(activity._id, { isRead: true }),
      ),
    );

    return { success: true, updatedCount: unreadActivities.length };
  },
});

// Get unread activities count using compound index (no filter scan)
export const getUnreadActivitiesCount = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (!user) return 0;

    const unreadActivities = await ctx.db
      .query("activities")
      .withIndex("by_user_ref_and_read", (q) =>
        q.eq("userRef", user._id).eq("isRead", false),
      )
      .collect();

    return unreadActivities.length;
  },
});

// Create activity and return recipient info for email notification
export const createActivityAndNotify = mutation({
  args: {
    type: activityTypeValidator,
    target: activityTargetValidator,
    title: v.string(),
    description: v.string(),
    userId: v.string(),
    relatedUserId: v.optional(v.string()),
    jobId: v.optional(v.id("jobs")),
    applicationId: v.optional(v.id("jobApplications")),
    interviewId: v.optional(v.id("interviews")),
    aiInterviewId: v.optional(v.id("aiInterviews")),
    metadata: activityMetadataValidator,
  },
  handler: async (ctx, args) => {
    await requireUser(ctx);

    const userRef = await resolveUserByClerkIdOrCreateStub(
      ctx,
      args.userId,
      "candidate",
    );
    const relatedUserRef = args.relatedUserId
      ? await resolveUserByClerkIdOrCreateStub(
          ctx,
          args.relatedUserId,
          "candidate",
        )
      : undefined;

    const activityId = await ctx.db.insert("activities", {
      type: args.type,
      target: args.target,
      title: args.title,
      description: args.description,
      userRef,
      ...(relatedUserRef ? { relatedUserRef } : {}),
      ...(args.jobId ? { jobId: args.jobId } : {}),
      ...(args.applicationId ? { applicationId: args.applicationId } : {}),
      ...(args.interviewId ? { interviewId: args.interviewId } : {}),
      ...(args.aiInterviewId ? { aiInterviewId: args.aiInterviewId } : {}),
      ...(args.metadata ? { metadata: args.metadata } : {}),
      isRead: false,
      createdAt: Date.now(),
      emailSent: false,
    });

    const user = await ctx.db.get(userRef);

    return {
      activityId,
      user: user ? { name: user.name, email: user.email } : null,
      metadata: args.metadata,
      type: args.type,
    };
  },
});

// Delete activity
export const deleteActivity = mutation({
  args: { activityId: v.id("activities") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);

    const activity = await ctx.db.get(args.activityId);
    if (!activity || activity.userRef !== user._id) {
      throw new Error("Activity not found or access denied");
    }

    await ctx.db.delete(args.activityId);
    return { success: true };
  },
});

// Get activities by type using compound index
export const getActivitiesByType = query({
  args: {
    type: activityTypeValidator,
    limit: v.optional(v.number()),
    offset: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    if (!user) {
      return { activities: [], total: 0, hasMore: false };
    }

    const allUserActivities = await ctx.db
      .query("activities")
      .withIndex("by_user_ref", (q) => q.eq("userRef", user._id))
      .order("desc")
      .collect();
    const activities = allUserActivities.filter((a) => a.type === args.type);

    const offset = args.offset || 0;
    const limit = args.limit || 10;
    const paginatedActivities = await Promise.all(
      activities.slice(offset, offset + limit).map((a) => hydrateActivity(ctx, a)),
    );

    return {
      activities: paginatedActivities,
      total: activities.length,
      hasMore: offset + limit < activities.length,
    };
  },
});

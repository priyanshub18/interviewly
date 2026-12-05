import { v } from "convex/values";
import { mutation, query, type QueryCtx } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import {
  getCurrentUser,
  getOrCreateCompany,
  requireUser,
} from "./lib/db";
import { studyPlanDayValidator } from "./lib/validators";

async function hydrateStudyPlan(ctx: QueryCtx, plan: Doc<"studyPlans">) {
  const [company, owner] = await Promise.all([
    plan.companyId ? ctx.db.get(plan.companyId) : null,
    plan.userRef ? ctx.db.get(plan.userRef) : null,
  ]);
  return {
    ...plan,
    companyName: company?.name ?? "Unknown Company",
    userId: owner?.clerkId ?? "",
  };
}

// Save a new study plan
export const saveStudyPlan = mutation({
  args: {
    jobTitle: v.string(),
    companyName: v.string(),
    jobId: v.optional(v.id("jobs")),
    jobLevel: v.string(),
    userSkills: v.array(v.string()),
    requiredSkills: v.array(v.string()),
    prepDays: v.number(),
    hoursPerDay: v.number(),
    studyPlan: v.array(studyPlanDayValidator),
    completedTopics: v.optional(v.array(v.string())),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const companyId = await getOrCreateCompany(ctx, args.companyName || "General");
    const now = Date.now();

    return await ctx.db.insert("studyPlans", {
      userRef: user._id,
      companyId,
      ...(args.jobId ? { jobId: args.jobId } : {}),
      jobTitle: args.jobTitle,
      jobLevel: args.jobLevel,
      userSkills: args.userSkills,
      requiredSkills: args.requiredSkills,
      prepDays: args.prepDays,
      hoursPerDay: args.hoursPerDay,
      studyPlan: args.studyPlan,
      completedTopics: args.completedTopics ?? [],
      createdAt: now,
      updatedAt: now,
    });
  },
});

// Get all study plans for the authenticated user
export const getUserStudyPlans = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (!user) return [];

    const plans = await ctx.db
      .query("studyPlans")
      .withIndex("by_user_ref_and_created_at", (q) => q.eq("userRef", user._id))
      .order("desc")
      .collect();

    return await Promise.all(plans.map((p) => hydrateStudyPlan(ctx, p)));
  },
});

// Get the most recent study plan for the authenticated user
export const getMostRecentStudyPlan = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (!user) return null;

    const plan = await ctx.db
      .query("studyPlans")
      .withIndex("by_user_ref_and_created_at", (q) => q.eq("userRef", user._id))
      .order("desc")
      .first();

    return plan ? await hydrateStudyPlan(ctx, plan) : null;
  },
});

// Get study plans created within the last N days using compound index range
export const getRecentStudyPlans = query({
  args: { days: v.number() },
  handler: async (ctx, { days }) => {
    const user = await getCurrentUser(ctx);
    if (!user) return [];

    const cutoffTime = Date.now() - days * 24 * 60 * 60 * 1000;

    const plans = await ctx.db
      .query("studyPlans")
      .withIndex("by_user_ref_and_created_at", (q) =>
        q.eq("userRef", user._id).gte("createdAt", cutoffTime),
      )
      .order("desc")
      .collect();

    return await Promise.all(plans.map((p) => hydrateStudyPlan(ctx, p)));
  },
});

// Update an existing study plan
export const updateStudyPlan = mutation({
  args: {
    studyPlanId: v.id("studyPlans"),
    jobTitle: v.string(),
    companyName: v.string(),
    jobId: v.optional(v.id("jobs")),
    jobLevel: v.string(),
    userSkills: v.array(v.string()),
    requiredSkills: v.array(v.string()),
    prepDays: v.number(),
    hoursPerDay: v.number(),
    studyPlan: v.array(studyPlanDayValidator),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);

    const existingPlan = await ctx.db.get(args.studyPlanId);
    if (!existingPlan || existingPlan.userRef !== user._id) {
      throw new Error("Unauthorized to update this study plan");
    }

    const companyId = await getOrCreateCompany(ctx, args.companyName);

    return await ctx.db.patch(args.studyPlanId, {
      companyId,
      ...(args.jobId ? { jobId: args.jobId } : {}),
      jobTitle: args.jobTitle,
      jobLevel: args.jobLevel,
      userSkills: args.userSkills,
      requiredSkills: args.requiredSkills,
      prepDays: args.prepDays,
      hoursPerDay: args.hoursPerDay,
      studyPlan: args.studyPlan,
      updatedAt: Date.now(),
    });
  },
});

// Save progress (completed topics) for an existing study plan
export const updateStudyPlanProgress = mutation({
  args: {
    studyPlanId: v.id("studyPlans"),
    completedTopics: v.array(v.string()),
    studyPlan: v.optional(v.array(studyPlanDayValidator)),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);

    const existingPlan = await ctx.db.get(args.studyPlanId);
    if (!existingPlan || existingPlan.userRef !== user._id) {
      throw new Error("Unauthorized to update progress for this study plan");
    }

    await ctx.db.patch(args.studyPlanId, {
      completedTopics: args.completedTopics,
      ...(args.studyPlan ? { studyPlan: args.studyPlan } : {}),
      updatedAt: Date.now(),
    });

    return { success: true, updatedAt: Date.now() };
  },
});

// Delete a study plan
export const deleteStudyPlan = mutation({
  args: { studyPlanId: v.id("studyPlans") },
  handler: async (ctx, { studyPlanId }) => {
    const user = await requireUser(ctx);

    const existingPlan = await ctx.db.get(studyPlanId);
    if (!existingPlan || existingPlan.userRef !== user._id) {
      throw new Error("Unauthorized to delete this study plan");
    }

    await ctx.db.delete(studyPlanId);
    return { success: true };
  },
});

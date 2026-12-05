import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getOrCreateCompany, requireInterviewer, slugify } from "./lib/db";

export const listCompanies = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];

    return await ctx.db.query("companies").withIndex("by_name").collect();
  },
});

export const getCompanyBySlug = query({
  args: { slug: v.string() },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;

    return await ctx.db
      .query("companies")
      .withIndex("by_slug", (q) => q.eq("slug", slugify(args.slug)))
      .first();
  },
});

export const upsertCompany = mutation({
  args: {
    name: v.string(),
    industry: v.optional(v.string()),
    website: v.optional(v.string()),
    logoUrl: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireInterviewer(ctx);
    const companyId = await getOrCreateCompany(ctx, args.name);
    await ctx.db.patch(companyId, {
      ...(args.industry !== undefined ? { industry: args.industry } : {}),
      ...(args.website !== undefined ? { website: args.website } : {}),
      ...(args.logoUrl !== undefined ? { logoUrl: args.logoUrl } : {}),
    });
    return companyId;
  },
});

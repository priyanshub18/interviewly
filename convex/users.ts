import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const syncUser = mutation({
  args: {
    name: v.string(),
    email: v.string(),
    clerkId: v.string(),
    image: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const existingUser = await ctx.db
      .query("users")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", args.clerkId))
      .first();

    if (existingUser) {
      await ctx.db.patch(existingUser._id, {
        name: args.name || existingUser.name,
        email: args.email || existingUser.email,
        image: args.image ?? existingUser.image,
        updatedAt: now,
      });
      return existingUser._id;
    }

    return await ctx.db.insert("users", {
      ...args,
      role: "candidate",
      createdAt: now,
      updatedAt: now,
    });
  },
});

/**
 * Ensures the currently authenticated Clerk user has a corresponding record in Convex.
 * Allows local development and instant sign-ups to work even if the Clerk webhook has not fired yet.
 */
export const ensureCurrentUser = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;

    const existingUser = await ctx.db
      .query("users")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", identity.subject))
      .first();

    if (existingUser) return existingUser;

    const now = Date.now();
    const name =
      identity.name ||
      [identity.givenName, identity.familyName].filter(Boolean).join(" ") ||
      identity.nickname ||
      identity.email?.split("@")[0] ||
      "User";

    const id = await ctx.db.insert("users", {
      clerkId: identity.subject,
      name,
      email: identity.email || "",
      image: identity.pictureUrl,
      role: "candidate",
      createdAt: now,
      updatedAt: now,
    });

    return await ctx.db.get(id);
  },
});

export const getUsers = query({
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];

    return await ctx.db.query("users").collect();
  },
});

export const getUserByClerkId = query({
  args: { clerkId: v.string() },
  handler: async (ctx, args) => {
    if (!args.clerkId) return null;

    return await ctx.db
      .query("users")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", args.clerkId))
      .first();
  },
});

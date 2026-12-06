import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import {
  getCurrentUser,
  getOrCreateFlashcardDeck,
  requireUser,
} from "./lib/db";

/**
 * Normalized Flashcards API backed by `flashcardDecks` (1:N) + `flashcardItems`.
 * Replaces the legacy 1-doc-per-user embedded array anti-pattern while preserving
 * full compatibility with the Flashcards UI.
 */
export const createFlashcard = mutation({
  args: {
    userId: v.optional(v.string()),
    title: v.string(),
    question: v.string(),
    answer: v.string(),
    category: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const { title, question, answer, category } = args;

    const deckId = await getOrCreateFlashcardDeck(ctx, user._id, category);

    const existingInDeck = await ctx.db
      .query("flashcardItems")
      .withIndex("by_user_and_deck", (q) =>
        q.eq("userRef", user._id).eq("deckId", deckId),
      )
      .collect();

    const duplicate = existingInDeck.find(
      (fc) => fc.title === title && fc.question === question,
    );

    if (duplicate) {
      return { status: "Duplicate flashcard exists. Not added. error" };
    }

    const now = Date.now();
    await ctx.db.insert("flashcardItems", {
      userRef: user._id,
      deckId,
      title,
      question,
      answer,
      createdAt: now,
      updatedAt: now,
    });

    return { status: "Flashcard added successfully." };
  },
});

export const getFlashcardsByUser = query({
  args: { userId: v.optional(v.string()) },
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (!user) return [];

    const [decks, items] = await Promise.all([
      ctx.db
        .query("flashcardDecks")
        .withIndex("by_user_and_slug", (q) => q.eq("userRef", user._id))
        .collect(),
      ctx.db
        .query("flashcardItems")
        .withIndex("by_user_and_deck", (q) => q.eq("userRef", user._id))
        .collect(),
    ]);

    const deckNameById = new Map(decks.map((d) => [d._id, d.name]));

    return items.map((item) => ({
      _id: item._id,
      deckId: item.deckId,
      title: item.title,
      question: item.question,
      answer: item.answer,
      category: deckNameById.get(item.deckId) ?? "General",
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
    }));
  },
});

export const getCategoriesByUser = query({
  args: { userId: v.optional(v.string()) },
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (!user) return [];

    const decks = await ctx.db
      .query("flashcardDecks")
      .withIndex("by_user_and_slug", (q) => q.eq("userRef", user._id))
      .collect();

    return decks.map((d) => d.name);
  },
});

export const deleteFlashcard = mutation({
  args: {
    userId: v.optional(v.string()),
    flashcardId: v.optional(v.id("flashcardItems")),
    title: v.string(),
    question: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);

    let target = args.flashcardId
      ? await ctx.db.get(args.flashcardId)
      : null;

    if (target && target.userRef !== user._id) {
      throw new Error("Unauthorized to delete this flashcard");
    }

    if (!target) {
      const items = await ctx.db
        .query("flashcardItems")
        .withIndex("by_user_and_deck", (q) => q.eq("userRef", user._id))
        .collect();
      target =
        items.find(
          (fc) => fc.title === args.title && fc.question === args.question,
        ) ?? null;
    }

    if (!target) {
      return { status: "Flashcard not found. Nothing deleted." };
    }

    const deckId = target.deckId;
    await ctx.db.delete(target._id);

    // Clean up empty deck automatically so categories never go stale
    const remainingInDeck = await ctx.db
      .query("flashcardItems")
      .withIndex("by_user_and_deck", (q) =>
        q.eq("userRef", user._id).eq("deckId", deckId),
      )
      .first();

    if (!remainingInDeck) {
      await ctx.db.delete(deckId);
    }

    return { status: "Flashcard deleted successfully." };
  },
});

export const editFlashcard = mutation({
  args: {
    userId: v.optional(v.string()),
    flashcardId: v.optional(v.id("flashcardItems")),
    oldTitle: v.string(),
    oldQuestion: v.string(),
    newTitle: v.string(),
    newQuestion: v.string(),
    newAnswer: v.string(),
    newCategory: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);

    let target = args.flashcardId
      ? await ctx.db.get(args.flashcardId)
      : null;

    if (target && target.userRef !== user._id) {
      throw new Error("Unauthorized to edit this flashcard");
    }

    if (!target) {
      const items = await ctx.db
        .query("flashcardItems")
        .withIndex("by_user_and_deck", (q) => q.eq("userRef", user._id))
        .collect();
      target =
        items.find(
          (fc) =>
            fc.title === args.oldTitle && fc.question === args.oldQuestion,
        ) ?? null;
    }

    if (!target) {
      return { status: "Flashcard not found. Nothing updated." };
    }

    const oldDeckId = target.deckId;
    const newDeckId = await getOrCreateFlashcardDeck(
      ctx,
      user._id,
      args.newCategory,
    );

    const siblingsInNewDeck = await ctx.db
      .query("flashcardItems")
      .withIndex("by_user_and_deck", (q) =>
        q.eq("userRef", user._id).eq("deckId", newDeckId),
      )
      .collect();

    const duplicate = siblingsInNewDeck.find(
      (fc) =>
        fc._id !== target!._id &&
        fc.title === args.newTitle &&
        fc.question === args.newQuestion,
    );

    if (duplicate) {
      return { status: "Duplicate flashcard exists. Not updated." };
    }

    await ctx.db.patch(target._id, {
      deckId: newDeckId,
      title: args.newTitle,
      question: args.newQuestion,
      answer: args.newAnswer,
      updatedAt: Date.now(),
    });

    if (oldDeckId !== newDeckId) {
      const remainingInOldDeck = await ctx.db
        .query("flashcardItems")
        .withIndex("by_user_and_deck", (q) =>
          q.eq("userRef", user._id).eq("deckId", oldDeckId),
        )
        .first();
      if (!remainingInOldDeck) {
        await ctx.db.delete(oldDeckId);
      }
    }

    return { status: "Flashcard updated successfully." };
  },
});

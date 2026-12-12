import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const listWebpages = query({
  args: {
    limit: v.optional(v.number()),
    _meta: v.optional(v.any()),
  },
  handler: async (ctx, args) => {
    const maxItems = Math.min(Math.max(args.limit ?? 200, 1), 500);
    return await ctx.db.query("webpages").order("desc").take(maxItems);
  },
});

export const upsertWebpage = mutation({
  args: {
    pageId: v.string(),
    workspaceId: v.optional(v.string()),
    title: v.string(),
    url: v.string(),
    category: v.string(),
    status: v.string(),
    host: v.optional(v.string()),
    memo: v.optional(v.string()),
    tags: v.optional(v.array(v.string())),
    pinned: v.optional(v.boolean()),
    createdAt: v.optional(v.string()),
    _meta: v.optional(v.any()),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("webpages")
      .withIndex("by_pageId", (q) => q.eq("pageId", args.pageId))
      .first();

    const now = new Date().toISOString();
    const record = {
      pageId: args.pageId,
      workspaceId: args.workspaceId ?? "",
      title: args.title,
      url: args.url,
      category: args.category,
      status: args.status,
      host: args.host ?? "",
      memo: args.memo ?? "",
      tags: args.tags ?? [],
      pinned: Boolean(args.pinned),
      updatedAt: now,
    };

    if (existing) {
      await ctx.db.patch(existing._id, record);
      return existing._id;
    }

    return await ctx.db.insert("webpages", {
      ...record,
      createdAt: args.createdAt || now,
    });
  },
});

export const deleteWebpage = mutation({
  args: {
    pageId: v.string(),
    _meta: v.optional(v.any()),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("webpages")
      .withIndex("by_pageId", (q) => q.eq("pageId", args.pageId))
      .first();

    if (existing) {
      await ctx.db.delete(existing._id);
      return { ok: true, deletedPageId: args.pageId };
    }
    return { ok: false, deletedPageId: args.pageId };
  },
});

export const bulkSyncWebpages = mutation({
  args: {
    webpages: v.array(
      v.object({
        pageId: v.string(),
        workspaceId: v.optional(v.string()),
        title: v.string(),
        url: v.string(),
        category: v.string(),
        status: v.string(),
        host: v.optional(v.string()),
        memo: v.optional(v.string()),
        tags: v.optional(v.array(v.string())),
        pinned: v.optional(v.boolean()),
        createdAt: v.optional(v.string()),
        updatedAt: v.optional(v.string()),
      })
    ),
    _meta: v.optional(v.any()),
  },
  handler: async (ctx, args) => {
    const now = new Date().toISOString();
    let syncedCount = 0;

    for (const page of args.webpages) {
      const existing = await ctx.db
        .query("webpages")
        .withIndex("by_pageId", (q) => q.eq("pageId", page.pageId))
        .first();

      const record = {
        pageId: page.pageId,
        workspaceId: page.workspaceId ?? "",
        title: page.title,
        url: page.url,
        category: page.category,
        status: page.status,
        host: page.host ?? "",
        memo: page.memo ?? "",
        tags: page.tags ?? [],
        pinned: Boolean(page.pinned),
        updatedAt: page.updatedAt || now,
      };

      if (existing) {
        await ctx.db.patch(existing._id, record);
      } else {
        await ctx.db.insert("webpages", {
          ...record,
          createdAt: page.createdAt || now,
        });
      }
      syncedCount++;
    }

    return { ok: true, syncedCount };
  },
});

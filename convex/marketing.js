import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

export const listProjects = query({
  args: {
    workspaceId: v.string(),
    kind: v.union(v.literal("detail"), v.literal("video")),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const cap = Math.min(Math.max(args.limit ?? 50, 1), 100);
    return await ctx.db
      .query("marketingProjects")
      .withIndex("by_workspace_and_kind", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("kind", args.kind)
      )
      .order("desc")
      .take(cap);
  },
});

export const getProject = query({
  args: { workspaceId: v.string(), projectId: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("marketingProjects")
      .withIndex("by_workspace_and_projectId", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("projectId", args.projectId)
      )
      .unique();
  },
});

export const upsertProject = mutation({
  args: {
    workspaceId: v.string(),
    projectId: v.string(),
    kind: v.union(v.literal("detail"), v.literal("video")),
    title: v.string(),
    campaignId: v.optional(v.string()),
    itemId: v.optional(v.string()),
    productRevisionId: v.optional(v.string()),
    selectedRecipeId: v.optional(v.string()),
    style: v.optional(v.string()),
    settings: v.any(),
    headVersion: v.number(),
    approvedVersion: v.optional(v.union(v.number(), v.null())),
    state: v.string(),
    favorite: v.optional(v.boolean()),
    createdBy: v.optional(v.string()),
    createdAt: v.string(),
    updatedAt: v.string(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("marketingProjects")
      .withIndex("by_workspace_and_projectId", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("projectId", args.projectId)
      )
      .unique();
    if (existing) {
      await ctx.db.patch(existing._id, {
        title: args.title,
        settings: args.settings,
        headVersion: args.headVersion,
        approvedVersion: args.approvedVersion,
        state: args.state,
        favorite: args.favorite,
        updatedAt: args.updatedAt,
      });
      return existing._id;
    }
    return await ctx.db.insert("marketingProjects", args);
  },
});

export const savePreset = mutation({
  args: {
    workspaceId: v.string(),
    itemId: v.string(),
    defaultAssetIds: v.array(v.string()),
    defaultUsp: v.string(),
    modelRef: v.optional(v.string()),
    pronunciation: v.any(),
    preferredProviders: v.optional(v.any()),
    updatedAt: v.string(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("marketingPresets")
      .withIndex("by_workspace_item", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("itemId", args.itemId)
      )
      .unique();
    if (existing) {
      await ctx.db.patch(existing._id, args);
      return existing._id;
    }
    return await ctx.db.insert("marketingPresets", args);
  },
});

export const listUsageByMonth = query({
  args: { workspaceId: v.string(), month: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("marketingUsage")
      .withIndex("by_workspace_month", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("month", args.month)
      )
      .take(200);
  },
});

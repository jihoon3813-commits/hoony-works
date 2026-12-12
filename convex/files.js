import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const generateUploadUrl = mutation({
  args: {
    _meta: v.optional(v.any()),
  },
  handler: async (ctx) => {
    return await ctx.storage.generateUploadUrl();
  },
});

export const listFiles = query({
  args: {
    limit: v.optional(v.number()),
    _meta: v.optional(v.any()),
  },
  handler: async (ctx, args) => {
    const maxItems = Math.min(Math.max(args.limit ?? 200, 1), 500);
    const rows = await ctx.db.query("files").order("desc").take(maxItems);
    return await Promise.all(
      rows.map(async (row) => {
        const storageUrl = row.storageId ? await ctx.storage.getUrl(row.storageId) : null;
        return {
          ...row,
          url: storageUrl || row.url || "",
        };
      })
    );
  },
});

export const upsertFile = mutation({
  args: {
    fileId: v.string(),
    webpageId: v.optional(v.string()),
    workspaceId: v.optional(v.string()),
    title: v.string(),
    fileName: v.string(),
    fileType: v.string(),
    mimeType: v.optional(v.string()),
    sizeBytes: v.optional(v.number()),
    url: v.optional(v.string()),
    storageId: v.optional(v.id("_storage")),
    memo: v.optional(v.string()),
    tags: v.optional(v.array(v.string())),
    pinned: v.optional(v.boolean()),
    createdAt: v.optional(v.string()),
    _meta: v.optional(v.any()),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("files")
      .withIndex("by_fileId", (q) => q.eq("fileId", args.fileId))
      .first();

    const now = new Date().toISOString();
    const record = {
      fileId: args.fileId,
      webpageId: args.webpageId ?? "",
      workspaceId: args.workspaceId ?? "",
      title: args.title,
      fileName: args.fileName,
      fileType: args.fileType,
      mimeType: args.mimeType ?? "",
      sizeBytes: args.sizeBytes ?? 0,
      url: args.url ?? "",
      storageId: args.storageId ?? existing?.storageId,
      memo: args.memo ?? "",
      tags: args.tags ?? [],
      pinned: Boolean(args.pinned),
      updatedAt: now,
    };

    if (existing) {
      await ctx.db.patch(existing._id, record);
      return existing._id;
    }

    return await ctx.db.insert("files", {
      ...record,
      createdAt: args.createdAt || now,
    });
  },
});

export const deleteFile = mutation({
  args: {
    fileId: v.string(),
    _meta: v.optional(v.any()),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("files")
      .withIndex("by_fileId", (q) => q.eq("fileId", args.fileId))
      .first();

    if (existing) {
      if (existing.storageId) {
        try {
          await ctx.storage.delete(existing.storageId);
        } catch {
          // Ignore missing storage object
        }
      }
      await ctx.db.delete(existing._id);
      return { ok: true, deletedFileId: args.fileId };
    }
    return { ok: false, deletedFileId: args.fileId };
  },
});

export const bulkSyncFiles = mutation({
  args: {
    files: v.array(
      v.object({
        fileId: v.string(),
        webpageId: v.optional(v.string()),
        workspaceId: v.optional(v.string()),
        title: v.string(),
        fileName: v.string(),
        fileType: v.string(),
        mimeType: v.optional(v.string()),
        sizeBytes: v.optional(v.number()),
        url: v.optional(v.string()),
        storageId: v.optional(v.id("_storage")),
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

    for (const f of args.files) {
      const existing = await ctx.db
        .query("files")
        .withIndex("by_fileId", (q) => q.eq("fileId", f.fileId))
        .first();

      const record = {
        fileId: f.fileId,
        webpageId: f.webpageId ?? "",
        workspaceId: f.workspaceId ?? "",
        title: f.title,
        fileName: f.fileName,
        fileType: f.fileType,
        mimeType: f.mimeType ?? "",
        sizeBytes: f.sizeBytes ?? 0,
        url: f.url ?? "",
        storageId: f.storageId ?? existing?.storageId,
        memo: f.memo ?? "",
        tags: f.tags ?? [],
        pinned: Boolean(f.pinned),
        updatedAt: f.updatedAt || now,
      };

      if (existing) {
        await ctx.db.patch(existing._id, record);
      } else {
        await ctx.db.insert("files", {
          ...record,
          createdAt: f.createdAt || now,
        });
      }
      syncedCount++;
    }

    return { ok: true, syncedCount };
  },
});

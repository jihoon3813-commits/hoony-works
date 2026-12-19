import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  settings: defineTable({
    budget: v.number(),
    usedBudget: v.number(),
    reservedBudget: v.number(),
    retries: v.number(),
    updatedAt: v.string(),
  }),

  workspaces: defineTable({
    workspaceId: v.string(), // e.g. "brand-120pie"
    accountId: v.optional(v.string()),
    name: v.string(),
    category: v.string(),
    color: v.string(),
    audience: v.string(),
    description: v.string(),
    tone: v.string(),
    cta: v.string(),
    approvedFacts: v.array(v.any()),
    links: v.any(),
    accounts: v.any(),
    catalog: v.array(v.any()),
    version: v.number(),
    createdAt: v.string(),
    updatedAt: v.string(),
  }).index("by_workspaceId", ["workspaceId"]),

  campaigns: defineTable({
    workspaceId: v.string(),
    campaignId: v.string(),
    name: v.string(),
    audience: v.string(),
    goal: v.string(),
    topic: v.string(),
    product: v.string(),
    channels: v.array(v.string()),
    designMode: v.string(),
    templateId: v.optional(v.union(v.string(), v.null())),
    template: v.string(),
    preserveProduct: v.boolean(),
    titles: v.array(v.string()),
    caption: v.string(),
    scenes: v.array(v.string()),
    status: v.string(),
    updated: v.string(),
    version: v.number(),
    selectedConceptId: v.optional(v.string()),
  })
    .index("by_workspaceId", ["workspaceId"])
    .index("by_campaignId", ["campaignId"]),

  concepts: defineTable({
    workspaceId: v.string(),
    campaignId: v.string(),
    conceptId: v.string(),
    name: v.string(),
    structureType: v.string(),
    messageDirection: v.string(),
    layoutPlan: v.any(),
    typographyPlan: v.any(),
    photoPlacement: v.any(),
    copyPlan: v.any(),
    backdropDataUrl: v.optional(v.string()),
    assetRefs: v.any(),
    approvedFactsUsed: v.array(v.any()),
    missingWarnings: v.optional(v.array(v.string())),
    selected: v.boolean(),
    version: v.number(),
  })
    .index("by_workspaceId", ["workspaceId"])
    .index("by_campaignId", ["campaignId"]),

  contents: defineTable({
    workspaceId: v.string(),
    campaignId: v.string(),
    channelId: v.string(),
    contentId: v.string(),
    conceptId: v.optional(v.string()),
    layers: v.any(),
    titles: v.array(v.string()),
    caption: v.string(),
    scenes: v.array(v.any()),
    videoSpec: v.optional(v.any()),
    mp4File: v.optional(v.any()),
    state: v.string(),
    approvedVersion: v.optional(v.union(v.number(), v.null())),
    version: v.number(),
  })
    .index("by_workspaceId", ["workspaceId"])
    .index("by_campaignId", ["campaignId"])
    .index("by_channel", ["workspaceId", "channelId"]),

  assets: defineTable({
    workspaceId: v.string(),
    assetId: v.string(),
    name: v.string(),
    role: v.string(),
    type: v.string(),
    img: v.string(),
    menu: v.optional(v.string()),
    tags: v.optional(v.string()),
    sha256: v.optional(v.string()),
    provenance: v.optional(v.string()),
    storageId: v.optional(v.id("_storage")),
    original: v.optional(v.boolean()),
    previewOnly: v.optional(v.boolean()),
    createdAt: v.string(),
  })
    .index("by_workspaceId", ["workspaceId"])
    .index("by_sha256", ["workspaceId", "sha256"]),

  templates: defineTable({
    workspaceId: v.string(),
    templateId: v.string(),
    name: v.string(),
    category: v.string(),
    layout: v.string(),
    bg: v.string(),
    ink: v.string(),
    accent: v.string(),
    subtitle: v.string(),
    custom: v.boolean(),
    visibility: v.optional(v.string()),
  }).index("by_workspaceId", ["workspaceId"]),

  publications: defineTable({
    workspaceId: v.string(),
    campaignId: v.string(),
    channelId: v.string(),
    publicationId: v.string(),
    contentId: v.optional(v.string()),
    contentVersionId: v.optional(v.string()),
    state: v.string(),
    url: v.optional(v.string()),
    remotePostId: v.optional(v.string()),
    at: v.string(),
  }).index("by_workspaceId", ["workspaceId"]),

  webpages: defineTable({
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
    createdAt: v.string(),
    updatedAt: v.string(),
  })
    .index("by_pageId", ["pageId"])
    .index("by_status", ["status"]),

  files: defineTable({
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
    createdAt: v.string(),
    updatedAt: v.string(),
  })
    .index("by_fileId", ["fileId"])
    .index("by_webpageId", ["webpageId"])
    .index("by_fileType", ["fileType"]),

  // AI Marketing Suite tables (additive, workspace-isolated)
  marketingImports: defineTable({
    workspaceId: v.string(),
    importId: v.string(),
    itemId: v.optional(v.string()),
    normalizedUrl: v.string(),
    status: v.string(),
    sourceHash: v.string(),
    filled: v.any(),
    needsReview: v.array(v.any()),
    missing: v.array(v.string()),
    evidence: v.array(v.any()),
    imageCandidates: v.array(v.any()),
    aiMeta: v.optional(v.any()),
    error: v.optional(v.any()),
    createdAt: v.string(),
  })
    .index("by_workspace_and_importId", ["workspaceId", "importId"])
    .index("by_workspace_and_sourceHash", ["workspaceId", "sourceHash"]),

  productRevisions: defineTable({
    workspaceId: v.string(),
    itemId: v.string(),
    revisionId: v.string(),
    revision: v.number(),
    importId: v.optional(v.string()),
    fields: v.any(),
    fieldLocks: v.array(v.string()),
    assetIds: v.array(v.string()),
    factRefs: v.array(v.string()),
    createdAt: v.string(),
  })
    .index("by_workspace_and_item", ["workspaceId", "itemId", "revision"]),

  marketingProjects: defineTable({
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
  })
    .index("by_workspace_and_kind", ["workspaceId", "kind", "updatedAt"])
    .index("by_workspace_and_projectId", ["workspaceId", "projectId"]),

  marketingRevisions: defineTable({
    workspaceId: v.string(),
    projectId: v.string(),
    version: v.number(),
    parentVersion: v.optional(v.union(v.number(), v.null())),
    orderedNodeIds: v.array(v.string()),
    settings: v.any(),
    changeSummary: v.string(),
    createdAt: v.string(),
  })
    .index("by_workspace_project_version", ["workspaceId", "projectId", "version"]),

  marketingNodes: defineTable({
    workspaceId: v.string(),
    projectId: v.string(),
    nodeId: v.string(),
    revision: v.number(),
    type: v.string(),
    payload: v.any(),
    assetRefs: v.array(v.string()),
    factRefs: v.array(v.string()),
    contentHash: v.optional(v.string()),
    mediaState: v.string(),
    updatedAt: v.string(),
  })
    .index("by_workspace_project_revision", ["workspaceId", "projectId", "revision"])
    .index("by_workspace_project_node", ["workspaceId", "projectId", "nodeId", "revision"]),

  marketingJobs: defineTable({
    workspaceId: v.string(),
    jobId: v.string(),
    requestKey: v.string(),
    projectId: v.string(),
    revision: v.number(),
    action: v.string(),
    targetIds: v.array(v.string()),
    provider: v.string(),
    model: v.optional(v.string()),
    externalId: v.optional(v.string()),
    state: v.string(),
    progress: v.number(),
    resultRef: v.optional(v.any()),
    lastError: v.optional(v.string()),
    createdAt: v.string(),
    updatedAt: v.string(),
  })
    .index("by_workspace_requestKey", ["workspaceId", "requestKey"])
    .index("by_workspace_projectId", ["workspaceId", "projectId"]),

  marketingUsage: defineTable({
    workspaceId: v.string(),
    month: v.string(),
    jobId: v.string(),
    attemptId: v.string(),
    reservedKrw: v.number(),
    settledKrw: v.number(),
    releasedKrw: v.number(),
    currency: v.string(),
    priceVersion: v.string(),
    providerMode: v.string(),
    createdAt: v.string(),
  })
    .index("by_workspace_month", ["workspaceId", "month"])
    .index("by_workspace_job", ["workspaceId", "jobId"]),

  marketingExports: defineTable({
    workspaceId: v.string(),
    exportId: v.string(),
    projectId: v.string(),
    revision: v.number(),
    variant: v.string(),
    fileId: v.optional(v.string()),
    webpageId: v.optional(v.string()),
    checksum: v.string(),
    byteSize: v.number(),
    mediaInfo: v.optional(v.any()),
    createdAt: v.string(),
  })
    .index("by_workspace_project", ["workspaceId", "projectId", "revision"])
    .index("by_exportId", ["exportId"]),

  marketingPresets: defineTable({
    workspaceId: v.string(),
    itemId: v.string(),
    defaultAssetIds: v.array(v.string()),
    defaultUsp: v.string(),
    modelRef: v.optional(v.string()),
    pronunciation: v.any(),
    preferredProviders: v.optional(v.any()),
    updatedAt: v.string(),
  })
    .index("by_workspace_item", ["workspaceId", "itemId"]),
});

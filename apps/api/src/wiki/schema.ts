import { responseTimestamp, z } from "../openapi";

const wikiId = z.string().min(1).max(128);
const title = z
  .string()
  .trim()
  .min(1)
  .max(160)
  .regex(/^[^\0]+$/);

export const wikiSettingsResponse = z.object({
  instanceEnabled: z.boolean(),
  workspaceEnabled: z.boolean(),
  unsplashEnabled: z.boolean(),
});

export const wikiSettingsBody = z.object({ enabled: z.boolean() });
export const wikiProjectParam = z.object({ projectId: wikiId });
export const wikiPageParam = wikiProjectParam.extend({ pageId: wikiId });

const wikiPageSummary = z.object({
  id: wikiId,
  title,
  parentId: wikiId.nullable(),
});
export const wikiPageList = z.object({
  pages: z.array(wikiPageSummary),
  canEdit: z.boolean(),
});

export const wikiPageResponse = wikiPageSummary.extend({
  projectId: wikiId,
  content: z.string(),
  revision: z.number().int(),
  createdAt: responseTimestamp,
  updatedAt: responseTimestamp,
});

export const moveWikiPageBody = z.object({
  parentId: wikiId
    .nullable()
    .describe("The new parent page; null moves the page to the top level"),
});
export const deletedWikiPage = z.object({ id: wikiId });
export const createWikiPageBody = z.object({
  title,
  parentId: wikiId.nullish(),
});
export const updateWikiPageBody = z.object({
  title,
  content: z
    .string()
    .max(250_000)
    .regex(/^[^\0]*$/)
    .openapi({ description: "Page content in Markdown" }),
  revision: z.number().int().min(1).max(2_147_483_647),
});

import { errorResponse, responseTimestamp, z } from "../openapi";
import { requireWorkspacePermission } from "../utils/require-workspace-permission";
import { workspaceAccess } from "../utils/workspace-access-middleware";
import { workspaceIdParam } from "../workspace/schema";

const membership = workspaceAccess.fromParam("workspaceId");
const canRead = { workspace: ["read"] };
export const canWrite = { workspace: ["read", "update"] };
export const read = [membership, requireWorkspacePermission(canRead)];
export const write = [membership, requireWorkspacePermission(canWrite)];
export const id = z.string().min(1).max(128);
export const kind = z.enum(["page", "folder"]);
export const childrenPlacement = z.enum(["top", "bottom", "left", "right"]);
export const childrenSort = z.enum(["manual", "updated", "title"]);
export const params = workspaceIdParam.extend({ pageId: id });
export const entry = z.object({
  id,
  parentId: id.nullable(),
  title: z.string(),
  kind,
  icon: z.string().nullable(),
  tags: z.array(z.string()),
  updatedAt: responseTimestamp,
});
export const page = entry.extend({
  isPublic: z.boolean(),
  shareId: id.nullable(),
  coverId: id.nullable(),
  coverPosition: z.number().int().min(0).max(100),
  childrenLabel: z.string().nullable(),
  childrenPlacement,
  childrenSort,
  workspaceId: id,
  content: z.string(),
  ownerId: id.nullable(),
  tags: z.array(z.string()),
  revision: z.number().int(),
  createdAt: responseTimestamp,
});
export const failures = {
  403: errorResponse("Wiki is disabled or the caller lacks access"),
  404: errorResponse("Workspace or Wiki page not found"),
};

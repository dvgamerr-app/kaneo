import {
  apiRouter,
  type BaseVariables,
  createRoute,
  errorResponse,
  jsonResponse,
  z,
} from "../openapi";
import { hasWorkspacePermission } from "../utils/require-workspace-permission";
import { workspaceIdParam } from "../workspace/schema";
import { createWikiPageBody, updateWikiPageBody } from "./schema";
import { isWikiIcon } from "./wiki-icon";
import workspaceCoverRoutes from "./workspace-cover-routes";
import workspaceImageRoutes from "./workspace-image-routes";
import {
  canWrite,
  entry,
  failures,
  id,
  kind,
  page,
  params,
  read,
  write,
} from "./workspace-page-contract";
import {
  createWorkspacePage,
  deleteWorkspacePage,
  listWorkspacePages,
  moveWorkspacePage,
  readWorkspacePage,
  saveWorkspacePage,
  setWorkspaceWikiProperties,
} from "./workspace-pages";

const list = createRoute({
  method: "get",
  path: "/pages",
  tags: ["Wiki"],
  operationId: "listWorkspaceWikiPages",
  summary: "List the workspace Wiki tree",
  middleware: read,
  request: { params: workspaceIdParam },
  responses: {
    200: jsonResponse(
      "Workspace Wiki",
      z.object({ pages: z.array(entry), canEdit: z.boolean() }),
    ),
    ...failures,
  },
});
const create = createRoute({
  method: "post",
  path: "/pages",
  tags: ["Wiki"],
  operationId: "createWorkspaceWikiPage",
  summary: "Create a Workspace Wiki page or folder",
  middleware: write,
  request: {
    params: workspaceIdParam,
    body: {
      required: true,
      content: {
        "application/json": { schema: createWikiPageBody.extend({ kind }) },
      },
    },
  },
  responses: {
    201: jsonResponse("Created Wiki page", page),
    400: errorResponse("Invalid page"),
    ...failures,
  },
});
const get = createRoute({
  method: "get",
  path: "/pages/{pageId}",
  tags: ["Wiki"],
  operationId: "getWorkspaceWikiPage",
  summary: "Read a Workspace Wiki page",
  middleware: read,
  request: { params },
  responses: { 200: jsonResponse("Workspace Wiki page", page), ...failures },
});
const save = createRoute({
  method: "put",
  path: "/pages/{pageId}",
  tags: ["Wiki"],
  operationId: "saveWorkspaceWikiPage",
  summary: "Save a Workspace Wiki page using its current revision",
  middleware: write,
  request: {
    params,
    body: {
      required: true,
      content: { "application/json": { schema: updateWikiPageBody } },
    },
  },
  responses: {
    200: jsonResponse("Saved Wiki page", page),
    400: errorResponse("Invalid page"),
    409: errorResponse("Wiki revision changed"),
    ...failures,
  },
});
const move = createRoute({
  method: "patch",
  path: "/pages/{pageId}",
  tags: ["Wiki"],
  operationId: "moveWorkspaceWikiPage",
  summary: "Move or reorder a Workspace Wiki page",
  middleware: write,
  request: {
    params,
    body: {
      required: true,
      content: {
        "application/json": {
          schema: z.object({
            parentId: id.nullable(),
            beforeId: id
              .nullable()
              .optional()
              .describe(
                "Sibling to insert before in the destination; null places the page last",
              ),
          }),
        },
      },
    },
  },
  responses: {
    200: jsonResponse("Moved Wiki page", page),
    400: errorResponse("Invalid parent"),
    ...failures,
  },
});
const remove = createRoute({
  method: "delete",
  path: "/pages/{pageId}",
  tags: ["Wiki"],
  operationId: "deleteWorkspaceWikiPage",
  summary: "Delete a Wiki page with no nested pages",
  middleware: write,
  request: { params },
  responses: {
    200: jsonResponse("Deleted Wiki page ID", z.object({ id })),
    409: errorResponse("Wiki page contains nested pages"),
    ...failures,
  },
});

const properties = createRoute({
  method: "put",
  path: "/pages/{pageId}/properties",
  tags: ["Wiki"],
  operationId: "setWorkspaceWikiProperties",
  summary: "Set the icon, owner, and tags of a Wiki page",
  middleware: write,
  request: {
    params,
    body: {
      required: true,
      content: {
        "application/json": {
          schema: z
            .object({
              icon: z
                .string()
                .max(80)
                .refine(isWikiIcon, "Use one emoji or lucide:<name>:<color>")
                .nullable()
                .describe(
                  "One emoji, or a Lucide icon as lucide:<kebab-name>:<color>",
                ),
              ownerId: id.nullable(),
              tags: z
                .array(
                  z
                    .string()
                    .trim()
                    .min(1)
                    .max(36)
                    .regex(/^[^\0,]+$/),
                )
                .max(16),
            })
            .partial(),
        },
      },
    },
  },
  responses: {
    200: jsonResponse("Saved Wiki page", page),
    400: errorResponse("Invalid icon, tags, or owner"),
    ...failures,
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .route("/", workspaceCoverRoutes)
  .route("/", workspaceImageRoutes)
  .openapi(list, async (c) =>
    c.json(
      {
        pages: await listWorkspacePages(c.get("workspaceId")),
        canEdit: await hasWorkspacePermission(c, canWrite),
      },
      200,
    ),
  )
  .openapi(create, async (c) =>
    c.json(
      await createWorkspacePage(
        c.get("workspaceId"),
        c.req.valid("json"),
        c.get("userId"),
      ),
      201,
    ),
  )
  .openapi(get, async (c) =>
    c.json(
      await readWorkspacePage(
        c.get("workspaceId"),
        c.req.valid("param").pageId,
      ),
      200,
    ),
  )
  .openapi(save, async (c) =>
    c.json(
      await saveWorkspacePage(
        c.get("workspaceId"),
        c.req.valid("param").pageId,
        c.req.valid("json"),
      ),
      200,
    ),
  )
  .openapi(move, async (c) =>
    c.json(
      await moveWorkspacePage(
        c.get("workspaceId"),
        c.req.valid("param").pageId,
        c.req.valid("json").parentId,
        c.req.valid("json").beforeId,
      ),
      200,
    ),
  )
  .openapi(properties, async (c) =>
    c.json(
      await setWorkspaceWikiProperties(
        c.get("workspaceId"),
        c.req.valid("param").pageId,
        c.req.valid("json"),
      ),
      200,
    ),
  )
  .openapi(remove, async (c) =>
    c.json(
      await deleteWorkspacePage(
        c.get("workspaceId"),
        c.req.valid("param").pageId,
      ),
      200,
    ),
  );

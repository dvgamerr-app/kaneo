import { HTTPException } from "hono/http-exception";
import { boundedRequestBody } from "../utils/bounded-request-body";
import { hasMagicBytes } from "../user/avatar";
import {
  apiRouter,
  type BaseVariables,
  createRoute,
  errorResponse,
  jsonResponse,
  responseTimestamp,
  z,
} from "../openapi";
import {
  hasWorkspacePermission,
  requireWorkspacePermission,
} from "../utils/require-workspace-permission";
import { workspaceAccess } from "../utils/workspace-access-middleware";
import { workspaceIdParam } from "../workspace/schema";
import { createWikiPageBody, updateWikiPageBody } from "./schema";
import { downloadUnsplashCover, searchUnsplashPhotos } from "./unsplash";
import { isWikiIcon } from "./wiki-icon";
import {
  createWorkspacePage,
  addWorkspaceWikiImage,
  readWorkspaceWikiImage,
  deleteWorkspacePage,
  listWorkspacePages,
  moveWorkspacePage,
  readWorkspacePage,
  saveWorkspacePage,
  setWorkspaceWikiProperties,
  setWikiPresentation,
} from "./workspace-pages";

const membership = workspaceAccess.fromParam("workspaceId");
const canRead = { workspace: ["read"] };
const canWrite = { workspace: ["read", "update"] };
const read = [membership, requireWorkspacePermission(canRead)];
const write = [membership, requireWorkspacePermission(canWrite)];
const id = z.string().min(1).max(128);
const kind = z.enum(["page", "folder"]);
const childrenPlacement = z.enum(["top", "bottom", "left", "right"]);
const childrenSort = z.enum(["manual", "updated", "title"]);
const params = workspaceIdParam.extend({ pageId: id });
const entry = z.object({
  id,
  parentId: id.nullable(),
  title: z.string(),
  kind,
  icon: z.string().nullable(),
  tags: z.array(z.string()),
  updatedAt: responseTimestamp,
});
const page = entry.extend({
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
const failures = {
  403: errorResponse("Wiki is disabled or the caller lacks access"),
  404: errorResponse("Workspace or Wiki page not found"),
};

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
  .openapi(
    createRoute({
      method: "get",
      path: "/unsplash/photos",
      tags: ["Wiki"],
      operationId: "searchWikiUnsplashPhotos",
      summary: "Search Unsplash photos for a Wiki cover",
      description:
        "Needs UNSPLASH_ACCESS_KEY on the server; without it the route returns 404.",
      middleware: write,
      request: {
        params: workspaceIdParam,
        query: z.object({
          query: z.string().trim().max(100).optional(),
          page: z.coerce.number().int().min(1).max(50).optional(),
        }),
      },
      responses: {
        200: jsonResponse(
          "Photos",
          z.object({
            photos: z.array(
              z.object({
                id,
                thumbUrl: z.string(),
                description: z.string().nullable(),
                authorName: z.string(),
                authorUrl: z.string(),
              }),
            ),
          }),
        ),
        502: errorResponse("Unsplash is unavailable"),
        ...failures,
      },
    }),
    async (c) => {
      const { query, page: pageNumber } = c.req.valid("query");
      return c.json(
        { photos: await searchUnsplashPhotos(query ?? "", pageNumber ?? 1) },
        200,
      );
    },
  )
  .openapi(
    createRoute({
      method: "post",
      path: "/pages/{pageId}/cover/unsplash",
      tags: ["Wiki"],
      operationId: "setWikiCoverFromUnsplash",
      summary: "Use an Unsplash photo as the page cover",
      description:
        "The server downloads the photo (up to 5 MiB), stores it as a page image, and makes it the cover.",
      middleware: write,
      request: {
        params,
        body: {
          required: true,
          content: {
            "application/json": {
              schema: z.object({ photoId: z.string().min(6).max(32) }),
            },
          },
        },
      },
      responses: {
        200: jsonResponse("Updated Wiki page", page),
        400: errorResponse("Invalid Unsplash photo"),
        502: errorResponse("Unsplash is unavailable"),
        ...failures,
      },
    }),
    async (c) => {
      const workspaceId = c.get("workspaceId");
      const { pageId } = c.req.valid("param");
      const photo = await downloadUnsplashCover(c.req.valid("json").photoId);
      const image = await addWorkspaceWikiImage(
        workspaceId,
        pageId,
        photo.mimeType,
        photo.bytes,
      );
      if (!image) throw new Error("Wiki image insert returned no row");
      return c.json(
        await setWikiPresentation(workspaceId, pageId, {
          coverId: image.id,
        }),
        200,
      );
    },
  )
  .openapi(
    createRoute({
      method: "patch",
      path: "/pages/{pageId}/appearance",
      tags: ["Wiki"],
      operationId: "updateWikiPagePresentation",
      summary:
        "Set the cover, public visibility or child list layout for one Wiki page",
      middleware: write,
      request: {
        params,
        body: {
          required: true,
          content: {
            "application/json": {
              schema: z.object({
                coverId: id.nullable().optional(),
                coverPosition: z.number().int().min(0).max(100).optional(),
                childrenLabel: z.string().trim().max(80).nullable().optional(),
                childrenPlacement: childrenPlacement.optional(),
                childrenSort: childrenSort.optional(),
                isPublic: z.boolean().optional(),
              }),
            },
          },
        },
      },
      responses: { 200: jsonResponse("Updated Wiki page", page), ...failures },
    }),
    async (c) =>
      c.json(
        await setWikiPresentation(
          c.get("workspaceId"),
          c.req.valid("param").pageId,
          c.req.valid("json"),
        ),
        200,
      ),
  )
  .openapi(
    createRoute({
      method: "post",
      path: "/pages/{pageId}/images",
      tags: ["Wiki"],
      operationId: "uploadWorkspaceWikiImage",
      summary: "Upload a PNG, JPEG, WebP or GIF image up to 5 MiB",
      middleware: [...write, boundedRequestBody(5 * 1024 * 1024)],
      request: {
        params,
        body: {
          required: true,
          content: {
            "application/octet-stream": {
              schema: { type: "string", format: "binary" },
            },
          },
        },
      },
      responses: {
        201: jsonResponse("Stored image", z.object({ id })),
        413: errorResponse("Image exceeds 5 MiB"),
        415: errorResponse("Unsupported image"),
        ...failures,
      },
    }),
    async (c) => {
      const bytes = Buffer.from(await c.req.arrayBuffer());
      const mimeType =
        (["image/png", "image/jpeg", "image/webp"] as const).find((type) =>
          hasMagicBytes(type, bytes),
        ) ??
        (["GIF87a", "GIF89a"].includes(bytes.toString("ascii", 0, 6))
          ? "image/gif"
          : undefined);
      if (!mimeType)
        throw new HTTPException(415, {
          message: "Choose a PNG, JPEG, GIF or WebP image.",
        });
      return c.json(
        await addWorkspaceWikiImage(
          c.get("workspaceId"),
          c.req.valid("param").pageId,
          mimeType,
          bytes,
        ),
        201,
      );
    },
  )
  .openapi(
    createRoute({
      method: "get",
      path: "/pages/{pageId}/images/{imageId}",
      tags: ["Wiki"],
      operationId: "getWorkspaceWikiImage",
      summary: "Read a Workspace Wiki image",
      middleware: read,
      request: { params: params.extend({ imageId: id }) },
      responses: {
        200: {
          description: "Image bytes",
          content: {
            "image/*": { schema: { type: "string", format: "binary" } },
          },
        },
        ...failures,
      },
    }),
    async (c) => {
      const { pageId, imageId } = c.req.valid("param");
      const image = await readWorkspaceWikiImage(
        c.get("workspaceId"),
        pageId,
        imageId,
      );
      return new Response(new Uint8Array(image.data), {
        headers: {
          "Content-Type": image.mimeType,
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "private, no-store",
        },
      });
    },
  )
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

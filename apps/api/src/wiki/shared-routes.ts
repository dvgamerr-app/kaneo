import { HTTPException } from "hono/http-exception";
import { hasWorkspacePermission } from "../utils/require-workspace-permission";
import {
  apiRouter,
  createRoute,
  errorResponse,
  jsonResponse,
  z,
} from "../openapi";
import { readClientIp } from "../utils/client-ip";
import { wikiImageResponse } from "./image-response";
import { createShareLookupLimit } from "./share-lookup-limit";
import {
  memberWikiLocation,
  publicWikiImage,
  publicWikiPage,
} from "./workspace-sharing";

const id = z.string().min(1).max(128);
const params = z.object({ shareId: id });
const limitedLookup = createShareLookupLimit();
const missing = errorResponse("Wiki page unavailable");
export const wikiLocationRoutes = apiRouter().openapi(
  createRoute({
    method: "get",
    path: "/{shareId}",
    tags: ["Wiki"],
    operationId: "locateMemberWikiPage",
    summary: "Locate a published Wiki page for a workspace member",
    request: { params },
    responses: {
      200: jsonResponse(
        "Member workspace",
        z.object({ workspaceId: id, pageId: id }),
      ),
      404: missing,
    },
  }),
  async (c) => {
    const location = await memberWikiLocation(
      c.req.valid("param").shareId,
      c.get("userId"),
    );
    if (
      !(await hasWorkspacePermission(
        c,
        { workspace: ["read"] },
        location.workspaceId,
      ))
    )
      throw new HTTPException(404);
    return c.json(location, 200);
  },
);

export const sharedWikiRoutes = apiRouter()
  .openapi(
    createRoute({
      method: "get",
      path: "/{shareId}",
      tags: ["Wiki"],
      operationId: "readSharedWikiPage",
      summary: "Read a published Wiki page",
      security: [],
      request: { params },
      responses: {
        200: jsonResponse(
          "Public Wiki document",
          z.object({
            pageId: id,
            title: z.string(),
            content: z.string(),
            icon: z.string().nullable(),
            coverId: id.nullable(),
            coverPosition: z.number().int().min(0).max(100),
            workspaceId: id,
          }),
        ),
        404: missing,
        429: errorResponse("Too many unknown links; retry after Retry-After"),
      },
    }),
    async (c) => {
      c.header("Cache-Control", "no-store");
      const page = await limitedLookup(readClientIp(c.req.raw.headers), () =>
        publicWikiPage(c.req.valid("param").shareId),
      );
      return c.json(page, 200);
    },
  )
  .openapi(
    createRoute({
      method: "get",
      path: "/{shareId}/images/{imageId}",
      tags: ["Wiki"],
      operationId: "readSharedWikiImage",
      summary: "Read an image used on a published Wiki page",
      security: [],
      request: { params: params.extend({ imageId: id }) },
      responses: {
        200: {
          description: "Image used on the published page",
          content: {
            "image/*": { schema: { type: "string", format: "binary" } },
          },
        },
        304: { description: "The image matches If-None-Match" },
        404: missing,
      },
    }),
    async (c) => {
      const { shareId, imageId } = c.req.valid("param");
      return wikiImageResponse(c, imageId, (withData) =>
        publicWikiImage(shareId, imageId, withData),
      );
    },
  );

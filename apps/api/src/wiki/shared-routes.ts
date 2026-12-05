import { HTTPException } from "hono/http-exception";
import { hasWorkspacePermission } from "../utils/require-workspace-permission";
import {
  apiRouter,
  createRoute,
  errorResponse,
  jsonResponse,
  z,
} from "../openapi";
import {
  memberWikiLocation,
  publicWikiPage,
  readWorkspaceWikiImage,
} from "./workspace-pages";

const id = z.string().min(1).max(128);
const params = z.object({ shareId: id });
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
      },
    }),
    async (c) => {
      c.header("Cache-Control", "no-store");
      return c.json(await publicWikiPage(c.req.valid("param").shareId), 200);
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
        404: missing,
      },
    }),
    async (c) => {
      const { shareId, imageId } = c.req.valid("param");
      const page = await publicWikiPage(shareId);
      const { pageId } = page;
      const reference = `/wiki/pages/${pageId}/images/${imageId}`;
      if (page.coverId !== imageId && !page.content.includes(reference))
        throw new HTTPException(404);
      const image = await readWorkspaceWikiImage(
        page.workspaceId,
        pageId,
        imageId,
      );
      return new Response(new Uint8Array(image.data), {
        headers: {
          "Content-Type": image.mimeType,
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    },
  );

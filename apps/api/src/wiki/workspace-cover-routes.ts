import {
  apiRouter,
  type BaseVariables,
  createRoute,
  errorResponse,
  jsonResponse,
  z,
} from "../openapi";
import { workspaceIdParam } from "../workspace/schema";
import { downloadUnsplashCover, searchUnsplashPhotos } from "./unsplash";
import { addWorkspaceWikiImage } from "./workspace-images";
import {
  childrenPlacement,
  childrenSort,
  failures,
  id,
  page,
  params,
  write,
} from "./workspace-page-contract";
import { setWikiPresentation } from "./workspace-presentation";
import { assertWikiReadable } from "./workspace-wiki-access";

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
      await assertWikiReadable(c.get("workspaceId"));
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
        413: errorResponse("Photo or page images exceed the size limit"),
        502: errorResponse("Unsplash is unavailable"),
        ...failures,
      },
    }),
    async (c) => {
      const workspaceId = c.get("workspaceId");
      const { pageId } = c.req.valid("param");
      await assertWikiReadable(workspaceId, pageId);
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
  );

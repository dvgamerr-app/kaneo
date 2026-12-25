import { HTTPException } from "hono/http-exception";
import {
  apiRouter,
  type BaseVariables,
  createRoute,
  errorResponse,
  jsonResponse,
  z,
} from "../openapi";
import { hasMagicBytes } from "../user/avatar";
import { boundedRequestBody } from "../utils/bounded-request-body";
import { wikiImageResponse } from "./image-response";
import {
  addWorkspaceWikiImage,
  readWorkspaceWikiImage,
} from "./workspace-images";
import { failures, id, params, read, write } from "./workspace-page-contract";

export default apiRouter<BaseVariables & { workspaceId: string }>()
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
        413: errorResponse("Image exceeds 5 MiB, or the page 200 MiB"),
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
        304: { description: "The image matches If-None-Match" },
        ...failures,
      },
    }),
    async (c) => {
      const { pageId, imageId } = c.req.valid("param");
      return wikiImageResponse(c, imageId, (withData) =>
        readWorkspaceWikiImage(c.get("workspaceId"), pageId, imageId, withData),
      );
    },
  );

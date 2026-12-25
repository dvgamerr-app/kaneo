import { and, eq, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import {
  workspaceWikiPageTable as pages,
  workspaceWikiImageTable as images,
} from "../database/schema";
import type { DbOrTx } from "../project-access/db-or-tx";
import { findParentId, scope, withWiki } from "./workspace-wiki-access";

// Images stay in the database until their page is deleted.
const MAX_PAGE_IMAGE_BYTES = 200 * 1024 * 1024;

export function addWorkspaceWikiImage(
  workspaceId: string,
  pageId: string,
  mimeType: string,
  data: Buffer,
) {
  return withWiki(workspaceId, "write", async (tx) => {
    await findParentId(tx, workspaceId, pageId);
    const [stored] = await tx
      .select({
        bytes:
          sql<number>`coalesce(sum(octet_length(${images.data})), 0)`.mapWith(
            Number,
          ),
      })
      .from(images)
      .where(eq(images.pageId, pageId));
    if ((stored?.bytes ?? 0) + data.length > MAX_PAGE_IMAGE_BYTES)
      throw new HTTPException(413, {
        message: "This page has reached its 200 MiB image limit",
      });
    const [image] = await tx
      .insert(images)
      .values({ pageId, mimeType, data })
      .returning({ id: images.id });
    return image;
  });
}

export function readWorkspaceWikiImage(
  workspaceId: string,
  pageId: string,
  imageId: string,
  withData: boolean,
) {
  return withWiki(workspaceId, "read", async (tx) => {
    const [image] = await tx
      .select({
        mimeType: images.mimeType,
        data: withData ? images.data : sql<null>`null`,
      })
      .from(images)
      .innerJoin(pages, eq(images.pageId, pages.id))
      .where(and(scope(workspaceId, pageId), eq(images.id, imageId)));
    if (!image)
      throw new HTTPException(404, { message: "Wiki image not found" });
    return image;
  });
}

// Deletes a replaced cover, unless page text in the workspace still shows it.
export async function dropReplacedCover(
  tx: DbOrTx,
  workspaceId: string,
  pageId: string,
  coverId: string,
) {
  const [used] = await tx
    .select({ id: pages.id })
    .from(pages)
    .where(
      and(
        eq(pages.workspaceId, workspaceId),
        sql`strpos(${pages.content}, ${coverId}) > 0`,
      ),
    )
    .limit(1);
  if (!used)
    await tx
      .delete(images)
      .where(and(eq(images.pageId, pageId), eq(images.id, coverId)));
}

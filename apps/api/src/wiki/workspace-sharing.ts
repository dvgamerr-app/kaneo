import { randomInt } from "node:crypto";
import { and, eq, isNull, or, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../database";
import {
  workspaceTable,
  workspaceUserTable,
  workspaceWikiPageTable as pages,
  workspaceWikiImageTable as images,
} from "../database/schema";
import { getInstanceSettings } from "../instance-settings/get-instance-settings";
import type { DbOrTx } from "../project-access/db-or-tx";

const shareAlphabet =
  "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

export async function newShareId(tx: DbOrTx) {
  for (let attempt = 0; attempt < 20; attempt++) {
    const candidate = Array.from(
      { length: 4 },
      () => shareAlphabet[randomInt(shareAlphabet.length)],
    ).join("");
    const [taken] = await tx
      .select({ id: pages.id })
      .from(pages)
      .where(eq(pages.shareId, candidate));
    if (!taken) return candidate;
  }
  throw new HTTPException(503, { message: "Could not allocate a share link" });
}

export async function memberWikiLocation(shareId: string, userId: string) {
  const [row] = await db
    .select({ workspaceId: pages.workspaceId, pageId: pages.id })
    .from(pages)
    .innerJoin(
      workspaceUserTable,
      and(
        eq(pages.workspaceId, workspaceUserTable.workspaceId),
        eq(workspaceUserTable.userId, userId),
      ),
    )
    .where(and(eq(pages.shareId, shareId), eq(pages.isPublic, true)));
  if (!row) throw new HTTPException(404);
  return row;
}

export async function publicWikiPage(shareId: string) {
  if (!(await getInstanceSettings()).wikiEnabled) throw new HTTPException(404);
  const [row] = await db
    .select({
      pageId: pages.id,
      title: pages.title,
      content: pages.content,
      icon: pages.icon,
      coverId: pages.coverId,
      coverPosition: pages.coverPosition,
      workspaceId: pages.workspaceId,
    })
    .from(pages)
    .innerJoin(workspaceTable, eq(workspaceTable.id, pages.workspaceId))
    .where(
      and(
        eq(pages.shareId, shareId),
        eq(pages.isPublic, true),
        eq(workspaceTable.wikiEnabled, true),
        isNull(workspaceTable.archivedAt),
      ),
    );
  if (!row) throw new HTTPException(404);
  return row;
}

// Only the cover and images the published content links to are public.
export async function publicWikiImage(
  shareId: string,
  imageId: string,
  withData: boolean,
) {
  if (!(await getInstanceSettings()).wikiEnabled) throw new HTTPException(404);
  const [image] = await db
    .select({
      mimeType: images.mimeType,
      data: withData ? images.data : sql<null>`null`,
    })
    .from(images)
    .innerJoin(pages, eq(images.pageId, pages.id))
    .innerJoin(workspaceTable, eq(workspaceTable.id, pages.workspaceId))
    .where(
      and(
        eq(images.id, imageId),
        eq(pages.shareId, shareId),
        eq(pages.isPublic, true),
        eq(workspaceTable.wikiEnabled, true),
        isNull(workspaceTable.archivedAt),
        or(
          eq(pages.coverId, images.id),
          sql`strpos(${pages.content}, '/wiki/pages/' || ${pages.id} || '/images/' || ${images.id}) > 0`,
        ),
      ),
    );
  if (!image) throw new HTTPException(404);
  return image;
}

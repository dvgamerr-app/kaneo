import { and, eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import {
  workspaceWikiPageTable as pages,
  workspaceWikiImageTable as images,
} from "../database/schema";
import { dropReplacedCover } from "./workspace-images";
import { newShareId } from "./workspace-sharing";
import { announce, findPage, scope, withWiki } from "./workspace-wiki-access";

export async function setWikiPresentation(
  workspaceId: string,
  pageId: string,
  input: {
    coverId?: string | null;
    coverPosition?: number;
    childrenLabel?: string | null;
    childrenPlacement?: "top" | "bottom" | "left" | "right";
    childrenSort?: "manual" | "updated" | "title";
    isPublic?: boolean;
  },
) {
  const saved = await withWiki(workspaceId, "write", async (tx) => {
    if (input.coverId) {
      const [cover] = await tx
        .select({ id: images.id })
        .from(images)
        .where(and(eq(images.pageId, pageId), eq(images.id, input.coverId)));
      if (!cover)
        throw new HTTPException(404, { message: "Unknown page image" });
    }
    const current = await findPage(tx, workspaceId, pageId);
    // A fresh link is issued each time sharing starts; unsharing retires it.
    const share =
      input.isPublic === undefined
        ? {}
        : input.isPublic
          ? { shareId: current.shareId ?? (await newShareId(tx)) }
          : { shareId: null };
    // A different cover starts centered unless the caller picks a position.
    const position =
      input.coverPosition !== undefined
        ? { coverPosition: input.coverPosition }
        : input.coverId !== undefined && input.coverId !== current.coverId
          ? { coverPosition: 50 }
          : {};
    const [page] = await tx
      .update(pages)
      .set({
        ...input,
        ...(input.childrenLabel !== undefined && {
          childrenLabel: input.childrenLabel?.trim() || null,
        }),
        ...share,
        ...position,
        updatedAt: new Date(),
      })
      .where(scope(workspaceId, pageId))
      .returning();
    if (!page) throw new HTTPException(404, { message: "Wiki page not found" });
    if (current.coverId && current.coverId !== page.coverId)
      await dropReplacedCover(tx, workspaceId, pageId, current.coverId);
    return page;
  });
  await announce(workspaceId, saved, false);
  return saved;
}

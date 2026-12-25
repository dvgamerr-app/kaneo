import { randomInt } from "node:crypto";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../database";
import {
  workspaceTable,
  workspaceUserTable,
  workspaceWikiPageTable as pages,
  workspaceWikiImageTable as images,
} from "../database/schema";
import { ApiError } from "../errors/api-error";
import { getInstanceSettings } from "../instance-settings/get-instance-settings";
import type { DbOrTx } from "../project-access/db-or-tx";
import { wikiDisabled } from "./wiki-disabled";

type Entry = {
  title: string;
  kind: "page" | "folder";
  parentId?: string | null;
};

function scope(workspaceId: string, pageId: string) {
  return and(eq(pages.workspaceId, workspaceId), eq(pages.id, pageId));
}

const shareAlphabet =
  "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

async function newShareId(tx: DbOrTx) {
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

function siblings(workspaceId: string, parentId: string | null) {
  return and(
    eq(pages.workspaceId, workspaceId),
    parentId ? eq(pages.parentId, parentId) : isNull(pages.parentId),
  );
}

function changed() {
  return new ApiError(409, {
    code: "WIKI_PAGE_CHANGED",
    message: "This wiki page was edited elsewhere",
  });
}

async function findPage(tx: DbOrTx, workspaceId: string, id: string) {
  const [page] = await tx.select().from(pages).where(scope(workspaceId, id));
  if (!page) throw new HTTPException(404, { message: "Wiki page not found" });
  return page;
}

// Serializes tree changes and keeps access tied to the workspace's current setting.
async function withWiki<T>(
  workspaceId: string,
  treeChange: boolean,
  work: (tx: DbOrTx) => Promise<T>,
) {
  if (!(await getInstanceSettings()).wikiEnabled) throw wikiDisabled();
  return db.transaction(async (tx) => {
    const [workspace] = await tx
      .select({
        enabled: workspaceTable.wikiEnabled,
        archivedAt: workspaceTable.archivedAt,
      })
      .from(workspaceTable)
      .where(eq(workspaceTable.id, workspaceId))
      .for(treeChange ? "update" : "share");
    if (!workspace)
      throw new HTTPException(404, { message: "Workspace not found" });
    if (!workspace.enabled || workspace.archivedAt) throw wikiDisabled();
    return work(tx);
  });
}

export function listWorkspacePages(workspaceId: string) {
  return withWiki(workspaceId, false, async (tx) =>
    tx
      .select({
        id: pages.id,
        parentId: pages.parentId,
        title: pages.title,
        kind: pages.kind,
        icon: pages.icon,
        tags: pages.tags,
        updatedAt: pages.updatedAt,
      })
      .from(pages)
      .where(eq(pages.workspaceId, workspaceId))
      .orderBy(asc(pages.position), asc(pages.createdAt), asc(pages.id)),
  );
}

export function readWorkspacePage(workspaceId: string, id: string) {
  return withWiki(workspaceId, false, (tx) => findPage(tx, workspaceId, id));
}

export function setWikiPresentation(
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
  return withWiki(workspaceId, false, async (tx) => {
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
    return page;
  });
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

export function addWorkspaceWikiImage(
  workspaceId: string,
  pageId: string,
  mimeType: string,
  data: Buffer,
) {
  return withWiki(workspaceId, false, async (tx) => {
    await findPage(tx, workspaceId, pageId);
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
) {
  return withWiki(workspaceId, false, async (tx) => {
    const [image] = await tx
      .select({ mimeType: images.mimeType, data: images.data })
      .from(images)
      .innerJoin(pages, eq(images.pageId, pages.id))
      .where(and(scope(workspaceId, pageId), eq(images.id, imageId)));
    if (!image)
      throw new HTTPException(404, { message: "Wiki image not found" });
    return image;
  });
}

async function wikiMember(tx: DbOrTx, workspaceId: string, userId: string) {
  const [member] = await tx
    .select({ id: workspaceUserTable.id })
    .from(workspaceUserTable)
    .where(
      and(
        eq(workspaceUserTable.workspaceId, workspaceId),
        eq(workspaceUserTable.userId, userId),
      ),
    )
    .limit(1);
  return Boolean(member);
}

export function createWorkspacePage(
  workspaceId: string,
  entry: Entry,
  actorId: string,
) {
  return withWiki(workspaceId, true, async (tx) => {
    if (entry.parentId) await findPage(tx, workspaceId, entry.parentId);
    const ownerId = (await wikiMember(tx, workspaceId, actorId))
      ? actorId
      : null;
    const [last] = await tx
      .select({ position: sql<number>`max(${pages.position})` })
      .from(pages)
      .where(siblings(workspaceId, entry.parentId ?? null));
    const [page] = await tx
      .insert(pages)
      .values({
        workspaceId,
        ...entry,
        ownerId,
        position: last?.position == null ? 0 : last.position + 1,
      })
      .returning();
    if (!page) throw new Error("Wiki page insert returned no row");
    return page;
  });
}

export function setWorkspaceWikiProperties(
  workspaceId: string,
  id: string,
  input: { icon?: string | null; ownerId?: string | null; tags?: string[] },
) {
  return withWiki(workspaceId, false, async (tx) => {
    if (input.ownerId && !(await wikiMember(tx, workspaceId, input.ownerId))) {
      throw new HTTPException(400, {
        message: "The Wiki owner must be a workspace member",
      });
    }
    const tags = input.tags && [
      ...new Map(input.tags.map((tag) => [tag.toLowerCase(), tag])).values(),
    ];
    const [page] = await tx
      .update(pages)
      .set({ ...input, tags, updatedAt: new Date() })
      .where(scope(workspaceId, id))
      .returning();
    if (!page) throw new HTTPException(404, { message: "Wiki page not found" });
    return page;
  });
}

export function saveWorkspacePage(
  workspaceId: string,
  id: string,
  draft: { title: string; content: string; revision: number },
) {
  return withWiki(workspaceId, false, async (tx) => {
    const [saved] = await tx
      .update(pages)
      .set({
        title: draft.title,
        content: draft.content,
        revision: sql`${pages.revision} + 1`,
        updatedAt: new Date(),
      })
      .where(and(scope(workspaceId, id), eq(pages.revision, draft.revision)))
      .returning();
    if (saved) return saved;
    const page = await findPage(tx, workspaceId, id);
    if (page.title === draft.title && page.content === draft.content)
      return page;
    throw changed();
  });
}

// `beforeId`: undefined keeps the current spot when the parent is unchanged,
// null puts the page last, and a sibling id inserts the page just before it.
export function moveWorkspacePage(
  workspaceId: string,
  id: string,
  parentId: string | null,
  beforeId?: string | null,
) {
  return withWiki(workspaceId, true, async (tx) => {
    const page = await findPage(tx, workspaceId, id);
    if (page.parentId === parentId && beforeId === undefined) return page;
    let parent = parentId;
    while (parent) {
      if (parent === id)
        throw new HTTPException(400, {
          message: "A Wiki page cannot contain itself",
        });
      const ancestor = await findPage(tx, workspaceId, parent);
      parent = ancestor.parentId;
    }
    const order = (
      await tx
        .select({ id: pages.id, position: pages.position })
        .from(pages)
        .where(siblings(workspaceId, parentId))
        .orderBy(asc(pages.position), asc(pages.createdAt), asc(pages.id))
    ).filter((sibling) => sibling.id !== id);
    let index = order.length;
    if (beforeId) {
      index = order.findIndex((sibling) => sibling.id === beforeId);
      if (index < 0)
        throw new HTTPException(400, {
          message: "The target page is not in the destination",
        });
    }
    order.splice(index, 0, { id, position: -1 });
    let moved = page;
    for (const [position, entry] of order.entries()) {
      if (entry.id !== id && entry.position === position) continue;
      const [updated] = await tx
        .update(pages)
        .set(entry.id === id ? { parentId, position } : { position })
        .where(scope(workspaceId, entry.id))
        .returning();
      if (updated && entry.id === id) moved = updated;
    }
    return moved;
  });
}

export function deleteWorkspacePage(workspaceId: string, id: string) {
  return withWiki(workspaceId, true, async (tx) => {
    const [child] = await tx
      .select({ id: pages.id })
      .from(pages)
      .where(and(eq(pages.workspaceId, workspaceId), eq(pages.parentId, id)))
      .limit(1);
    if (child)
      throw new ApiError(409, {
        code: "WIKI_HAS_CHILDREN",
        message: "Move or delete the nested pages first",
      });
    const [removed] = await tx
      .delete(pages)
      .where(scope(workspaceId, id))
      .returning({ id: pages.id });
    if (!removed)
      throw new HTTPException(404, { message: "Wiki page not found" });
    return removed;
  });
}

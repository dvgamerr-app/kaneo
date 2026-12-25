import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import {
  workspaceUserTable,
  workspaceWikiPageTable as pages,
} from "../database/schema";
import { ApiError } from "../errors/api-error";
import type { DbOrTx } from "../project-access/db-or-tx";
import {
  announce,
  findPage,
  findParentId,
  scope,
  withWiki,
} from "./workspace-wiki-access";

type Entry = {
  title: string;
  kind: "page" | "folder";
  parentId?: string | null;
};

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

export function listWorkspacePages(workspaceId: string) {
  return withWiki(workspaceId, "read", async (tx) =>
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
  return withWiki(workspaceId, "read", (tx) => findPage(tx, workspaceId, id));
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

export async function createWorkspacePage(
  workspaceId: string,
  entry: Entry,
  actorId: string,
) {
  const created = await withWiki(workspaceId, "tree", async (tx) => {
    if (entry.parentId) await findParentId(tx, workspaceId, entry.parentId);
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
  await announce(workspaceId, created, true);
  return created;
}

export async function setWorkspaceWikiProperties(
  workspaceId: string,
  id: string,
  input: { icon?: string | null; ownerId?: string | null; tags?: string[] },
) {
  const saved = await withWiki(workspaceId, "write", async (tx) => {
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
  await announce(workspaceId, saved, true);
  return saved;
}

export async function saveWorkspacePage(
  workspaceId: string,
  id: string,
  draft: { title: string; content: string; revision: number },
) {
  const { page, renamed } = await withWiki(workspaceId, "write", async (tx) => {
    const [before] = await tx
      .select({ title: pages.title })
      .from(pages)
      .where(scope(workspaceId, id));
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
    if (saved) return { page: saved, renamed: before?.title !== saved.title };
    const current = await findPage(tx, workspaceId, id);
    if (current.title === draft.title && current.content === draft.content)
      return { page: current, renamed: false };
    throw changed();
  });
  await announce(workspaceId, page, renamed);
  return page;
}

// `beforeId`: undefined keeps the current spot when the parent is unchanged,
// null puts the page last, and a sibling id inserts the page just before it.
export async function moveWorkspacePage(
  workspaceId: string,
  id: string,
  parentId: string | null,
  beforeId?: string | null,
) {
  const result = await withWiki(workspaceId, "tree", async (tx) => {
    const page = await findPage(tx, workspaceId, id);
    if (page.parentId === parentId && beforeId === undefined) return page;
    let parent = parentId;
    while (parent) {
      if (parent === id)
        throw new HTTPException(400, {
          message: "A Wiki page cannot contain itself",
        });
      parent = await findParentId(tx, workspaceId, parent);
    }
    const order = (
      await tx
        .select({ id: pages.id })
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
    order.splice(index, 0, { id });
    // One statement: a long list would otherwise need one round trip per page.
    const ids = JSON.stringify(order.map((entry) => entry.id));
    await tx.execute(sql`
      update ${pages} set position = ordered.n - 1
      from jsonb_array_elements_text(${ids}::jsonb) with ordinality as ordered(id, n)
      where ${pages.workspaceId} = ${workspaceId}
        and ${pages.id} = ordered.id
        and ${pages.position} <> ordered.n - 1
    `);
    const [moved] = await tx
      .update(pages)
      .set({ parentId })
      .where(scope(workspaceId, id))
      .returning();
    if (!moved)
      throw new HTTPException(404, { message: "Wiki page not found" });
    return moved;
  });
  await announce(workspaceId, result, true);
  return result;
}

export async function deleteWorkspacePage(workspaceId: string, id: string) {
  const deleted = await withWiki(workspaceId, "tree", async (tx) => {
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
  await announce(workspaceId, deleted, true);
  return deleted;
}

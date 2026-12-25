import { and, asc, eq, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../database";
import {
  projectTable,
  wikiPageTable,
  workspaceTable,
} from "../database/schema";
import { ApiError } from "../errors/api-error";
import { getInstanceSettings } from "../instance-settings/get-instance-settings";
import type { DbOrTx } from "../project-access/db-or-tx";
import { wikiDisabled } from "./wiki-disabled";

type ProjectScope = { projectId: string; workspaceId: string };

async function assertWikiAccess(
  scope: ProjectScope,
  database: DbOrTx,
  mode: "read" | "write" | "tree" = "read",
) {
  const query = database
    .select({
      enabled: workspaceTable.wikiEnabled,
      archivedAt: projectTable.archivedAt,
    })
    .from(projectTable)
    .innerJoin(workspaceTable, eq(workspaceTable.id, projectTable.workspaceId))
    .where(
      and(
        eq(projectTable.id, scope.projectId),
        eq(workspaceTable.id, scope.workspaceId),
      ),
    );
  // Readers take no lock: a row lock is a disk write. "tree" writers (move,
  // delete) exclude every other writer, so a page cannot gain a child or end up
  // inside itself halfway through.
  const [project] = await (mode === "read"
    ? query
    : mode === "tree"
      ? query.for("no key update", { of: projectTable })
      : query.for("share"));
  if (!project) throw new HTTPException(404, { message: "Project not found" });
  if (!project.enabled) throw wikiDisabled();
  if (mode !== "read" && project.archivedAt) {
    throw new HTTPException(403, {
      message: "Archived projects are read-only",
    });
  }
  return project;
}

const summaries = {
  id: wikiPageTable.id,
  title: wikiPageTable.title,
  parentId: wikiPageTable.parentId,
};

export async function listWikiPages(scope: ProjectScope) {
  if (!(await getInstanceSettings()).wikiEnabled) throw wikiDisabled();
  return db.transaction(async (tx) => {
    const project = await assertWikiAccess(scope, tx);
    const pages = await tx
      .select(summaries)
      .from(wikiPageTable)
      .where(eq(wikiPageTable.projectId, scope.projectId))
      .orderBy(asc(wikiPageTable.createdAt), asc(wikiPageTable.id));
    return { pages, archived: project.archivedAt !== null };
  });
}

function pageScope(projectId: string, pageId: string) {
  return and(
    eq(wikiPageTable.projectId, projectId),
    eq(wikiPageTable.id, pageId),
  );
}

async function findPage(database: DbOrTx, projectId: string, pageId: string) {
  const [page] = await database
    .select()
    .from(wikiPageTable)
    .where(pageScope(projectId, pageId));
  if (!page) throw new HTTPException(404, { message: "Wiki page not found" });
  return page;
}

export async function readWikiPage(scope: ProjectScope, pageId: string) {
  if (!(await getInstanceSettings()).wikiEnabled) throw wikiDisabled();
  return db.transaction(async (tx) => {
    await assertWikiAccess(scope, tx);
    return findPage(tx, scope.projectId, pageId);
  });
}

export async function createWikiPage(
  scope: ProjectScope,
  input: { title: string; parentId?: string | null },
) {
  if (!(await getInstanceSettings()).wikiEnabled) throw wikiDisabled();
  return db.transaction(async (tx) => {
    await assertWikiAccess(scope, tx, "write");
    if (input.parentId) await findPage(tx, scope.projectId, input.parentId);
    const [page] = await tx
      .insert(wikiPageTable)
      .values({
        projectId: scope.projectId,
        title: input.title,
        parentId: input.parentId,
      })
      .returning();
    if (!page) throw new Error("Wiki page insert returned no row");
    return page;
  });
}

export async function updateWikiPage(
  scope: ProjectScope,
  pageId: string,
  input: { title: string; content: string; revision: number },
) {
  if (!(await getInstanceSettings()).wikiEnabled) throw wikiDisabled();
  return db.transaction(async (tx) => {
    await assertWikiAccess(scope, tx, "write");
    const { title, content, revision } = input;
    const [page] = await tx
      .update(wikiPageTable)
      .set({
        title,
        content,
        revision: sql`${wikiPageTable.revision} + 1`,
        updatedAt: new Date(),
      })
      .where(
        and(
          pageScope(scope.projectId, pageId),
          eq(wikiPageTable.revision, revision),
        ),
      )
      .returning();
    if (page) return page;
    const current = await findPage(tx, scope.projectId, pageId);
    if (current.title === title && current.content === content) return current;
    throw new ApiError(409, {
      code: "WIKI_PAGE_CHANGED",
      message: "This wiki page was edited elsewhere",
    });
  });
}

export async function moveWikiPage(
  scope: ProjectScope,
  pageId: string,
  parentId: string | null,
) {
  if (!(await getInstanceSettings()).wikiEnabled) throw wikiDisabled();
  return db.transaction(async (tx) => {
    await assertWikiAccess(scope, tx, "tree");
    await findPage(tx, scope.projectId, pageId);
    let ancestor = parentId;
    while (ancestor) {
      if (ancestor === pageId)
        throw new HTTPException(400, {
          message: "A Wiki page cannot contain itself",
        });
      const [parent] = await tx
        .select({ parentId: wikiPageTable.parentId })
        .from(wikiPageTable)
        .where(pageScope(scope.projectId, ancestor));
      if (!parent)
        throw new HTTPException(404, { message: "Wiki page not found" });
      ancestor = parent.parentId;
    }
    const [moved] = await tx
      .update(wikiPageTable)
      .set({ parentId })
      .where(pageScope(scope.projectId, pageId))
      .returning();
    if (!moved) throw new Error("Wiki page move returned no row");
    return moved;
  });
}

export async function deleteWikiPage(scope: ProjectScope, pageId: string) {
  if (!(await getInstanceSettings()).wikiEnabled) throw wikiDisabled();
  return db.transaction(async (tx) => {
    await assertWikiAccess(scope, tx, "tree");
    const [child] = await tx
      .select({ id: wikiPageTable.id })
      .from(wikiPageTable)
      .where(
        and(
          eq(wikiPageTable.projectId, scope.projectId),
          eq(wikiPageTable.parentId, pageId),
        ),
      )
      .limit(1);
    if (child)
      throw new ApiError(409, {
        code: "WIKI_HAS_CHILDREN",
        message: "Move or delete the nested pages first",
      });
    const [removed] = await tx
      .delete(wikiPageTable)
      .where(pageScope(scope.projectId, pageId))
      .returning({ id: wikiPageTable.id });
    if (!removed)
      throw new HTTPException(404, { message: "Wiki page not found" });
    return removed;
  });
}

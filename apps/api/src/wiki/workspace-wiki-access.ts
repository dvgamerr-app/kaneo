import { and, eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../database";
import {
  workspaceTable,
  workspaceWikiPageTable as pages,
} from "../database/schema";
import { publishEvent } from "../events";
import { getInstanceSettings } from "../instance-settings/get-instance-settings";
import type { DbOrTx } from "../project-access/db-or-tx";
import { wikiDisabled } from "./wiki-disabled";

export function scope(workspaceId: string, pageId: string) {
  return and(eq(pages.workspaceId, workspaceId), eq(pages.id, pageId));
}

export async function findParentId(
  tx: DbOrTx,
  workspaceId: string,
  id: string,
) {
  const [page] = await tx
    .select({ parentId: pages.parentId })
    .from(pages)
    .where(scope(workspaceId, id));
  if (!page) throw new HTTPException(404, { message: "Wiki page not found" });
  return page.parentId;
}

export async function findPage(tx: DbOrTx, workspaceId: string, id: string) {
  const [page] = await tx.select().from(pages).where(scope(workspaceId, id));
  if (!page) throw new HTTPException(404, { message: "Wiki page not found" });
  return page;
}

// Writers hold the workspace row so the setting cannot change under them, and
// "tree" writers also exclude each other. "no key update" leaves inserts that
// reference the workspace (projects, members) free to proceed. Readers take no
// lock: a row lock is a disk write.
const lockStrength = {
  read: null,
  write: "share",
  tree: "no key update",
} as const;

export async function withWiki<T>(
  workspaceId: string,
  mode: keyof typeof lockStrength,
  work: (tx: DbOrTx) => Promise<T>,
) {
  if (!(await getInstanceSettings()).wikiEnabled) throw wikiDisabled();
  return db.transaction(async (tx) => {
    const query = tx
      .select({
        enabled: workspaceTable.wikiEnabled,
        archivedAt: workspaceTable.archivedAt,
      })
      .from(workspaceTable)
      .where(eq(workspaceTable.id, workspaceId));
    const strength = lockStrength[mode];
    const [workspace] = await (strength ? query.for(strength) : query);
    if (!workspace)
      throw new HTTPException(404, { message: "Workspace not found" });
    if (!workspace.enabled || workspace.archivedAt) throw wikiDisabled();
    return work(tx);
  });
}

// Tells other open windows about a change. `tree` marks changes the page list
// shows; other edits only move the page's `updatedAt`.
export function announce(
  workspaceId: string,
  page: { id: string; updatedAt?: Date },
  tree: boolean,
) {
  return publishEvent("workspace_wiki.updated", {
    workspaceId,
    pageId: page.id,
    tree,
    updatedAt: page.updatedAt?.toISOString(),
  });
}

// Checked before calling Unsplash, so a disabled Wiki or unknown page costs
// nothing there.
export function assertWikiReadable(workspaceId: string, pageId?: string) {
  return withWiki(workspaceId, "read", async (tx) => {
    if (pageId) await findParentId(tx, workspaceId, pageId);
  });
}

import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../database";
import { workspaceTable } from "../database/schema";
import { publishEvent } from "../events";
import { getInstanceSettings } from "../instance-settings/get-instance-settings";
import { isUnsplashEnabled } from "./unsplash";
import { wikiDisabled } from "./wiki-disabled";

export async function readWikiSettings(workspaceId: string) {
  const [instance, [workspace]] = await Promise.all([
    getInstanceSettings(),
    db
      .select({ enabled: workspaceTable.wikiEnabled })
      .from(workspaceTable)
      .where(eq(workspaceTable.id, workspaceId)),
  ]);
  if (!workspace)
    throw new HTTPException(404, { message: "Workspace not found" });
  return {
    instanceEnabled: instance.wikiEnabled,
    workspaceEnabled: workspace.enabled,
    unsplashEnabled: isUnsplashEnabled(),
  };
}

export async function updateWorkspaceWiki(
  workspaceId: string,
  enabled: boolean,
) {
  const instance = await getInstanceSettings();
  if (!instance.wikiEnabled) throw wikiDisabled();
  const [workspace] = await db
    .update(workspaceTable)
    .set({ wikiEnabled: enabled })
    .where(eq(workspaceTable.id, workspaceId))
    .returning({ enabled: workspaceTable.wikiEnabled });
  if (!workspace)
    throw new HTTPException(404, { message: "Workspace not found" });
  await publishEvent("workspace_wiki.updated", { workspaceId, tree: true });
  return {
    instanceEnabled: true,
    workspaceEnabled: workspace.enabled,
    unsplashEnabled: isUnsplashEnabled(),
  };
}

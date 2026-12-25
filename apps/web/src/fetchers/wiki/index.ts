import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";

const projectWiki = client.project[":projectId"].wiki;
const wikiPage = projectWiki[":pageId"];
const workspaceWiki = client.workspace[":workspaceId"].wiki;

export async function getWikiSettings(workspaceId: string) {
  const response = await workspaceWiki.$get({ param: { workspaceId } });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json();
}

export async function updateWikiSettings(
  workspaceId: string,
  enabled: boolean,
) {
  const response = await workspaceWiki.$patch({
    param: { workspaceId },
    json: { enabled },
  });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json();
}

export async function listWikiPages(projectId: string) {
  const response = await projectWiki.$get({ param: { projectId } });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json();
}

export async function createWikiPage(
  projectId: string,
  title: string,
  parentId?: string,
) {
  const response = await projectWiki.$post({
    param: { projectId },
    json: { title, parentId },
  });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json();
}

export async function getWikiPage(projectId: string, pageId: string) {
  const response = await wikiPage.$get({ param: { projectId, pageId } });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json();
}

export async function saveWikiPage(
  projectId: string,
  pageId: string,
  json: { title: string; content: string; revision: number },
) {
  const response = await wikiPage.$put({ param: { projectId, pageId }, json });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json();
}

export async function moveWikiPage(
  projectId: string,
  pageId: string,
  parentId: string | null,
) {
  const response = await wikiPage.$patch({
    param: { projectId, pageId },
    json: { parentId },
  });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json();
}

export async function removeWikiPage(projectId: string, pageId: string) {
  const response = await wikiPage.$delete({ param: { projectId, pageId } });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json();
}

export type WikiPage = Awaited<ReturnType<typeof getWikiPage>>;
export type WikiPageSummary = Awaited<
  ReturnType<typeof listWikiPages>
>["pages"][number];

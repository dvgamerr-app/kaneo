import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import { getImageAltText } from "@/lib/upload-task-image";
import { getApiUrl } from "@/fetchers/get-api-url";

const pages = client.workspace[":workspaceId"].wiki.pages;
const page = pages[":pageId"];

export async function uploadWorkspaceWikiImage(
  workspaceId: string,
  pageId: string,
  file: File,
) {
  const url = getApiUrl(
    `workspace/${encodeURIComponent(workspaceId)}/wiki/pages/${encodeURIComponent(pageId)}/images`,
  );
  const response = await fetch(url, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/octet-stream" },
    body: file,
  });
  if (!response.ok) throw await HttpError.fromResponse(response);
  const { id } = await response.json();
  if (typeof id !== "string" || !id)
    throw new Error("Invalid Wiki image response");
  return {
    id,
    url: `${url}/${encodeURIComponent(id)}`,
    kind: "image" as const,
    alt: getImageAltText(file.name),
    filename: file.name,
    mimeType: file.type,
    size: file.size,
  };
}

export async function listWorkspaceWiki(workspaceId: string) {
  const response = await pages.$get({ param: { workspaceId } });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json();
}

export async function setWikiPresentation(
  workspaceId: string,
  pageId: string,
  json: Parameters<(typeof page.appearance)["$patch"]>[0]["json"],
) {
  const response = await page.appearance.$patch({
    param: { workspaceId, pageId },
    json,
  });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json();
}

export async function searchWikiUnsplash(
  workspaceId: string,
  query: string,
  pageNumber: number,
) {
  const response = await client.workspace[
    ":workspaceId"
  ].wiki.unsplash.photos.$get({
    param: { workspaceId },
    query: { query: query || undefined, page: String(pageNumber) },
  });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return (await response.json()).photos;
}

export async function setWikiCoverFromUnsplash(
  workspaceId: string,
  pageId: string,
  photoId: string,
) {
  const response = await page.cover.unsplash.$post({
    param: { workspaceId, pageId },
    json: { photoId },
  });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json();
}

export async function createWorkspaceWikiPage(
  workspaceId: string,
  json: { title: string; kind: "page" | "folder"; parentId?: string },
) {
  const response = await pages.$post({ param: { workspaceId }, json });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json();
}

export async function getWorkspaceWikiPage(
  workspaceId: string,
  pageId: string,
) {
  const response = await page.$get({ param: { workspaceId, pageId } });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json();
}

export async function saveWorkspaceWikiPage(
  workspaceId: string,
  pageId: string,
  json: { title: string; content: string; revision: number },
) {
  const response = await page.$put({ param: { workspaceId, pageId }, json });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json();
}

export async function moveWorkspaceWikiPage(
  workspaceId: string,
  pageId: string,
  parentId: string | null,
  beforeId?: string | null,
) {
  const response = await page.$patch({
    param: { workspaceId, pageId },
    json: { parentId, beforeId },
  });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json();
}

export async function removeWorkspaceWikiPage(
  workspaceId: string,
  pageId: string,
) {
  const response = await page.$delete({ param: { workspaceId, pageId } });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json();
}

export type WorkspaceWikiEntry = Awaited<
  ReturnType<typeof listWorkspaceWiki>
>["pages"][number];
export async function saveWorkspaceWikiProperties(
  workspaceId: string,
  pageId: string,
  json: Parameters<(typeof page.properties)["$put"]>[0]["json"],
) {
  const response = await page.properties.$put({
    param: { workspaceId, pageId },
    json,
  });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json();
}

export type WorkspaceWikiPage = Awaited<
  ReturnType<typeof getWorkspaceWikiPage>
>;

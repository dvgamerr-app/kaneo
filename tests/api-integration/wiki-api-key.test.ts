import { beforeEach, expect, it } from "vite-plus/test";
import { eq, and } from "drizzle-orm";
import db, { schema } from "../../apps/api/src/database";
import { createApp } from "../../apps/api/src/index";
import { signUpWithSession } from "./helpers/auth-session";
import { resetTestDatabase } from "./helpers/database";
import { createProjectFixture } from "./helpers/fixtures";

beforeEach(resetTestDatabase);

async function wikiClient() {
  const { app } = createApp();
  const { cookies, userId } = await signUpWithSession(app, {
    name: "Wiki author",
    email: "wiki@example.com",
    role: "user",
  });
  const [workspace] = await db
    .insert(schema.workspaceTable)
    .values({
      name: "Handbook",
      slug: "handbook",
      createdAt: new Date(),
    })
    .returning();
  await db.insert(schema.workspaceUserTable).values({
    workspaceId: workspace.id,
    userId,
    role: "owner",
    joinedAt: new Date(),
  });
  const issued = await app.request("/api/auth/api-key/create", {
    method: "POST",
    headers: { cookie: cookies, "content-type": "application/json" },
    body: JSON.stringify({ name: "Wiki integration" }),
  });
  expect(issued.status).toBe(200);
  const { key, id: keyId } = await issued.json();
  const headers = { authorization: `Bearer ${key}` };
  async function json(
    path: string,
    method = "GET",
    body?: unknown,
    status = 200,
  ) {
    const response = await app.request(path, {
      method,
      headers: { ...headers, "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    expect(response.status, method + " " + path).toBe(status);
    return response.json();
  }
  return { app, workspace, userId, keyId, key, cookies, headers, json };
}

it("manages the workspace Wiki with an account-issued key and no session cookie", async () => {
  const { app, workspace, userId, headers, json, key, keyId, cookies } =
    await wikiClient();
  const wiki = `/api/workspace/${workspace.id}/wiki`;
  const pages = wiki + "/pages";
  expect(await json(wiki, "PATCH", { enabled: true })).toMatchObject({
    workspaceEnabled: true,
  });
  expect(await json(wiki)).toMatchObject({ instanceEnabled: true });
  const folder = await json(
    pages,
    "POST",
    { title: "Guides", kind: "folder" },
    201,
  );
  const page = await json(pages, "POST", { title: "Setup", kind: "page" }, 201);
  const path = pages + "/" + page.id;
  expect(page.ownerId).toBe(userId);
  expect((await json(pages)).pages).toHaveLength(2);
  expect(await json(path, "PATCH", { parentId: folder.id })).toMatchObject({
    parentId: folder.id,
  });
  const content = "## Build\n\n- **Install**";
  await json(path, "PUT", {
    title: page.title,
    content,
    revision: page.revision,
  });
  const read = await app.request(path, { headers: { "x-api-key": key } });
  expect(read.status).toBe(200);
  expect(await read.json()).toMatchObject({ content });
  expect(
    await json(path + "/properties", "PUT", { tags: ["Dev"] }),
  ).toMatchObject({ tags: ["Dev"] });
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRFsAAAAASUVORK5CYII=",
    "base64",
  );
  const upload = await app.request(path + "/images", {
    method: "POST",
    headers: { ...headers, "content-type": "application/octet-stream" },
    body: new Uint8Array(png),
  });
  expect(upload.status).toBe(201);
  const image = await upload.json();
  const published = await json(path + "/appearance", "PATCH", {
    coverId: image.id,
    isPublic: true,
  });
  expect(published).toMatchObject({ coverId: image.id, isPublic: true });
  expect(published.shareId).toMatch(/^[a-zA-Z0-9]{4}$/);
  expect(await json("/api/wiki-location/" + published.shareId)).toEqual({
    workspaceId: workspace.id,
    pageId: page.id,
  });
  const publicPath = "/api/public/wiki/" + published.shareId;
  expect(await json(publicPath)).toMatchObject({ content });
  for (const base of [path, publicPath]) {
    const download = await app.request(base + "/images/" + image.id, {
      headers,
    });
    expect(download.status).toBe(200);
    expect(Buffer.from(await download.arrayBuffer())).toEqual(png);
  }
  await json(path + "/appearance", "PATCH", { isPublic: false });
  expect((await app.request(publicPath)).status).toBe(404);
  expect(await json(path, "DELETE")).toEqual({ id: page.id });
  await json(pages + "/" + folder.id, "DELETE");
  const revoked = await app.request("/api/auth/api-key/delete", {
    method: "POST",
    headers: { cookie: cookies, "content-type": "application/json" },
    body: JSON.stringify({ keyId }),
  });
  expect(revoked.status).toBe(200);
  expect((await app.request(pages, { headers })).status).toBe(401);
});

it("lists, creates, reads and saves project Wiki pages using the same account key", async () => {
  const { json, workspace } = await wikiClient();
  const { project } = await createProjectFixture({ workspaceId: workspace.id });
  const wiki = `/api/project/${project.id}/wiki`;
  const page = await json(wiki, "POST", { title: "Project handbook" }, 201);
  expect((await json(wiki)).pages).toContainEqual(
    expect.objectContaining({ id: page.id }),
  );
  const path = wiki + "/" + page.id;
  const content = "- First task";
  await json(path, "PUT", {
    title: page.title,
    content,
    revision: page.revision,
  });
  expect(await json(path)).toMatchObject({ content });
});

it("uses the key owner's current Wiki permissions when the account becomes a viewer", async () => {
  const { app, workspace, userId, headers, json } = await wikiClient();
  const pages = `/api/workspace/${workspace.id}/wiki/pages`;
  const page = await json(
    pages,
    "POST",
    { title: "Handbook", kind: "page" },
    201,
  );
  await db
    .update(schema.workspaceUserTable)
    .set({ role: "viewer" })
    .where(
      and(
        eq(schema.workspaceUserTable.workspaceId, workspace.id),
        eq(schema.workspaceUserTable.userId, userId),
      ),
    );
  expect(await json(pages)).toMatchObject({ canEdit: false });
  expect(
    (await app.request(pages + "/" + page.id, { method: "DELETE", headers }))
      .status,
  ).toBe(403);
  expect(await json(pages + "/" + page.id)).toMatchObject({ id: page.id });
});

import { beforeEach, expect, it } from "vite-plus/test";
import { createApp } from "../../apps/api/src/index";
import { createWorkspacePage } from "../../apps/api/src/wiki/workspace-pages";
import { mockAuthenticatedSession, mockAnonymousSession } from "./helpers/auth";
import { resetTestDatabase } from "./helpers/database";
import { createWorkspaceMember } from "./helpers/fixtures";

const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRFsAAAAASUVORK5CYII=",
  "base64",
);
beforeEach(resetTestDatabase);

it("serves only explicitly published pages and their cover, and revokes both public URLs", async () => {
  const { app, path, page, upload, user } = await fixture();
  const image = await (await upload(png)).json();
  const inline = await (await upload(png)).json();
  const unused = await (await upload(png)).json();
  const saved = await app.request(path, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      title: page.title,
      revision: page.revision,
      content: `![diagram](${path}/images/${inline.id})`,
    }),
  });
  expect(saved.status).toBe(200);
  const change = (isPublic: boolean) =>
    app.request(path + "/appearance", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ isPublic, coverId: image.id }),
    });
  expect((await app.request("/api/public/wiki/" + page.id)).status).toBe(404);
  const shared = await change(true);
  expect(shared.status).toBe(200);
  const { shareId } = await shared.json();
  expect(shareId).toMatch(/^[a-zA-Z0-9]{4}$/);
  const publicPath = "/api/public/wiki/" + shareId;
  mockAnonymousSession();
  expect((await (await app.request(publicPath)).json()).title).toBe(page.title);
  expect((await app.request(publicPath + "/images/" + image.id)).status).toBe(
    200,
  );
  expect((await change(false)).status).toBe(401);
  expect((await app.request(publicPath + "/images/" + inline.id)).status).toBe(
    200,
  );
  expect((await app.request(publicPath + "/images/" + unused.id)).status).toBe(
    404,
  );
  mockAuthenticatedSession(user);
  expect((await change(false)).status).toBe(200);
  expect((await app.request(publicPath)).status).toBe(404);
  expect((await app.request(publicPath + "/images/" + inline.id)).status).toBe(
    404,
  );
  expect((await app.request(publicPath + "/images/" + image.id)).status).toBe(
    404,
  );
});

async function fixture() {
  const { user, workspace } = await createWorkspaceMember({ role: "owner" });
  mockAuthenticatedSession(user);
  const page = await createWorkspacePage(
    workspace.id,
    { kind: "page", title: "Images" },
    user.id,
  );
  const app = createApp().app;
  const path = `/api/workspace/${workspace.id}/wiki/pages/${page.id}`;
  const upload = (data: Buffer) =>
    app.request(path + "/images", {
      method: "POST",
      headers: { "content-type": "application/octet-stream" },
      body: new Uint8Array(data),
    });
  return { app, path, page, upload, user };
}

it("saves and reloads a Wiki image with its page and restricts access to that workspace", async () => {
  const { app, path, page, upload } = await fixture();
  const uploaded = await upload(png);
  expect(uploaded.status, await uploaded.clone().text()).toBe(201);
  const url = path + "/images/" + (await uploaded.json()).id;
  const content = `![Screenshot](${url})`;
  const saved = await app.request(path, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      title: page.title,
      content,
      revision: page.revision,
    }),
  });
  expect(saved.status).toBe(200);
  expect((await (await app.request(path)).json()).content).toBe(content);
  const image = await app.request(url);
  expect(image.headers.get("content-type")).toBe("image/png");
  expect(Buffer.from(await image.arrayBuffer())).toEqual(png);
  mockAuthenticatedSession((await createWorkspaceMember()).user);
  expect([403, 404]).toContain((await app.request(url)).status);
});

it("rejects unsupported bytes and oversized uploads", async () => {
  const { upload } = await fixture();
  expect((await upload(Buffer.from("not an image"))).status).toBe(415);
  expect((await upload(Buffer.alloc(5 * 1024 * 1024 + 1))).status).toBe(413);
});

it("deletes a replaced cover but keeps one the page text shows", async () => {
  const { app, path, page, upload } = await fixture();
  const ids: string[] = [];
  for (let count = 0; count < 3; count++)
    ids.push((await (await upload(png)).json()).id);
  const [plain, shown, last] = ids;
  const send = (url: string, method: string, body: unknown) =>
    app.request(url, {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  await send(path, "PUT", {
    title: page.title,
    revision: page.revision,
    content: `![shown](${path}/images/${shown})`,
  });
  for (const coverId of [plain, shown, last])
    expect(
      (await send(path + "/appearance", "PATCH", { coverId })).status,
    ).toBe(200);
  const status = async (id?: string) =>
    (await app.request(path + "/images/" + id)).status;
  expect(await status(plain)).toBe(404);
  expect(await status(shown)).toBe(200);
  expect(await status(last)).toBe(200);
});

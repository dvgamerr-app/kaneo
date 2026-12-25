import type { WSContext } from "hono/ws";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { createApp } from "../../apps/api/src/index";
import { addUserConnection } from "../../apps/api/src/ws";
import { mockAuthenticatedSession } from "./helpers/auth";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";

beforeEach(resetTestDatabase);

async function wiki() {
  const { user, workspace } = await createWorkspaceMember({ role: "owner" });
  mockAuthenticatedSession(user);
  const { app } = createApp();
  const root = `/api/workspace/${workspace.id}/wiki/pages`;
  const send = (path: string, method = "GET", body?: unknown) =>
    app.request(path, {
      method,
      headers: {
        "content-type": "application/json",
        "X-Kaneo-Window-Id": "window-a",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  const create = async (title: string, parentId?: string) =>
    (await (
      await send(root, "POST", { title, kind: "page", parentId })
    ).json()) as { id: string; revision: number };
  const write = (page: { id: string }, title: string, content: string) =>
    send(`${root}/${page.id}`, "PUT", { title, content, revision: 1 });
  const titles = async (parentId: string | null = null) =>
    (await (await send(root)).json()).pages
      .filter((page: { parentId: string | null }) => page.parentId === parentId)
      .map((page: { title: string }) => page.title);
  const search = async (query: Record<string, string>) =>
    (
      await (
        await send(
          `/api/search?${new URLSearchParams({ workspaceId: workspace.id, type: "wiki", ...query })}`,
        )
      ).json()
    ).results;
  return { user, workspace, root, send, create, write, titles, search };
}

describe("page order", () => {
  it("moves a page before a sibling, to the end, and under another page", async () => {
    const { root, send, create, titles } = await wiki();
    const a = await create("A");
    const b = await create("B");
    const c = await create("C");
    const move = (id: string, body: unknown) =>
      send(`${root}/${id}`, "PATCH", body);

    const moved = await move(c.id, { parentId: null, beforeId: a.id });
    expect(await moved.json()).toMatchObject({ id: c.id, title: "C" });
    expect(await titles()).toEqual(["C", "A", "B"]);

    await move(c.id, { parentId: null, beforeId: null });
    expect(await titles()).toEqual(["A", "B", "C"]);

    await move(a.id, { parentId: b.id });
    expect(await titles()).toEqual(["B", "C"]);
    expect(await titles(b.id)).toEqual(["A"]);
  });

  it("rejects a cycle, a foreign sibling, and deleting a page with children", async () => {
    const { root, send, create, titles } = await wiki();
    const parent = await create("Parent");
    const child = await create("Child", parent.id);
    const cycle = await send(`${root}/${parent.id}`, "PATCH", {
      parentId: child.id,
    });
    expect(cycle.status).toBe(400);
    const wrongSibling = await send(`${root}/${parent.id}`, "PATCH", {
      parentId: null,
      beforeId: child.id,
    });
    expect(wrongSibling.status).toBe(400);
    expect((await send(`${root}/${parent.id}`, "DELETE")).status).toBe(409);
    expect(await titles()).toEqual(["Parent"]);
  });
});

describe("search", () => {
  it("finds pages by title and by content, title matches first, with a short excerpt", async () => {
    const { create, write, search } = await wiki();
    const body = await create("Runbook");
    await write(
      body,
      "Runbook",
      `${"x".repeat(5000)} deploy ${"y".repeat(5000)}`,
    );
    await create("Deploy guide");
    const results = await search({ q: "DEPLOY" });
    expect(results.map((hit: { title: string }) => hit.title)).toEqual([
      "Deploy guide",
      "Runbook",
    ]);
    expect(results[1]).toMatchObject({ type: "wiki", id: body.id });
    expect(results[1].content).toContain("deploy");
    expect(results[1].content.length).toBeLessThanOrEqual(160);
  });

  it("treats LIKE wildcards in the query as plain text", async () => {
    const { create, search } = await wiki();
    await create("Discounts 100%");
    await create("Discounts 1000");
    const results = await search({ q: "100%" });
    expect(results).toHaveLength(1);
  });

  it("hides pages from other workspaces, project searches, and a disabled Wiki", async () => {
    const { workspace, send, create, search } = await wiki();
    await create("Payroll");
    const { project } = await createProjectFixture({
      workspaceId: workspace.id,
    });
    expect(await search({ q: "Payroll" })).toHaveLength(1);
    expect(
      await search({ q: "Payroll", type: "all", projectId: project.id }),
    ).toEqual([]);

    const settings = `/api/workspace/${workspace.id}/wiki`;
    expect((await send(settings, "PATCH", { enabled: false })).status).toBe(
      200,
    );
    expect(await search({ q: "Payroll" })).toEqual([]);
    await send(settings, "PATCH", { enabled: true });

    const outsider = await createWorkspaceMember();
    mockAuthenticatedSession(outsider.user);
    const own = await send(
      `/api/search?${new URLSearchParams({ q: "Payroll", type: "wiki", workspaceId: outsider.workspace.id })}`,
    );
    expect((await own.json()).results).toEqual([]);
    const foreign = await send(
      `/api/search?${new URLSearchParams({ q: "Payroll", type: "wiki", workspaceId: workspace.id })}`,
    );
    expect([403, 404]).toContain(foreign.status);
  });
});

it("revalidates images with 304 but still checks access first", async () => {
  const { root, send, create } = await wiki();
  const page = await create("Images");
  const { app } = createApp();
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRFsAAAAASUVORK5CYII=",
    "base64",
  );
  const uploaded = await app.request(`${root}/${page.id}/images`, {
    method: "POST",
    headers: { "content-type": "application/octet-stream" },
    body: new Uint8Array(png),
  });
  const { id } = await uploaded.json();
  const shared = await (
    await send(`${root}/${page.id}/appearance`, "PATCH", {
      coverId: id,
      isPublic: true,
    })
  ).json();
  const member = `${root}/${page.id}/images/${id}`;
  const open = `/api/public/wiki/${shared.shareId}/images/${id}`;
  for (const url of [member, open]) {
    const first = await app.request(url);
    expect(first.status).toBe(200);
    const headers = { "If-None-Match": first.headers.get("etag") ?? "" };
    const second = await app.request(url, { headers });
    expect(second.status).toBe(304);
    expect((await second.arrayBuffer()).byteLength).toBe(0);
  }
  const headers = { "If-None-Match": `"${id}"` };
  await send(`${root}/${page.id}/appearance`, "PATCH", { isPublic: false });
  expect((await app.request(open, { headers })).status).toBe(404);
  mockAuthenticatedSession((await createWorkspaceMember()).user);
  expect([403, 404]).toContain((await app.request(member, { headers })).status);
});

it("tells workspace members about changes without sending page text", async () => {
  const { user, workspace, create, write } = await wiki();
  const outsider = await createWorkspaceMember();
  const connect = (userId: string) => {
    const messages: Record<string, unknown>[] = [];
    addUserConnection(userId, {
      send: (data: string) => messages.push(JSON.parse(data)),
      close: () => {},
      readyState: 1,
    } as unknown as WSContext);
    return messages;
  };
  const mine = connect(user.id);
  const theirs = connect(outsider.user.id);
  const page = await create("Plans");
  await write(page, "Plans", "secret text");
  await vi.waitFor(() => expect(mine).toHaveLength(2));
  const base = {
    type: "WORKSPACE_WIKI_UPDATED",
    workspaceId: workspace.id,
    pageId: page.id,
    windowId: "window-a",
  };
  const updatedAt = expect.any(String);
  expect(mine).toEqual([
    { ...base, tree: true, updatedAt },
    { ...base, tree: false, updatedAt },
  ]);
  expect(theirs).toEqual([]);
});

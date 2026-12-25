import { beforeEach, expect, it } from "vite-plus/test";
import db, { schema } from "../../apps/api/src/database";
import { createApp } from "../../apps/api/src/index";
import { mockAuthenticatedSession } from "./helpers/auth";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";

beforeEach(resetTestDatabase);

async function fixture() {
  const { user, workspace } = await createWorkspaceMember({ role: "owner" });
  mockAuthenticatedSession(user);
  const { project } = await createProjectFixture({ workspaceId: workspace.id });
  const { app } = createApp();
  const root = `/api/project/${project.id}/wiki`;
  const send = (path: string, method = "GET", body?: unknown) =>
    app.request(root + path, {
      method,
      headers: { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  const create = async (title: string, parentId?: string) =>
    (await (await send("", "POST", { title, parentId })).json()) as {
      id: string;
    };
  return { workspace, send, create };
}

it("moves a page, rejects cycles, and refuses to delete a page with children", async () => {
  const { send, create } = await fixture();
  const a = await create("A");
  const b = await create("B");
  const moved = await send(`/${b.id}`, "PATCH", { parentId: a.id });
  expect(await moved.json()).toMatchObject({ id: b.id, parentId: a.id });
  expect((await send(`/${a.id}`, "PATCH", { parentId: b.id })).status).toBe(
    400,
  );
  expect(
    (await send(`/${a.id}`, "PATCH", { parentId: "missing" })).status,
  ).toBe(404);
  const blocked = await send(`/${a.id}`, "DELETE");
  expect(blocked.status).toBe(409);
  expect(await blocked.json()).toMatchObject({ code: "WIKI_HAS_CHILDREN" });
  expect((await send(`/${b.id}`, "DELETE")).status).toBe(200);
  expect((await send(`/${a.id}`, "DELETE")).status).toBe(200);
  expect((await (await send("")).json()).pages).toEqual([]);
});

it("keeps readers and outsiders from moving or deleting pages", async () => {
  const { workspace, send, create } = await fixture();
  const page = await create("A");
  const viewer = await createWorkspaceMember();
  await db.insert(schema.workspaceUserTable).values({
    workspaceId: workspace.id,
    userId: viewer.user.id,
    role: "viewer",
    joinedAt: new Date(),
  });
  for (const member of [viewer, await createWorkspaceMember()]) {
    mockAuthenticatedSession(member.user);
    expect([403, 404]).toContain(
      (await send(`/${page.id}`, "PATCH", { parentId: null })).status,
    );
    expect([403, 404]).toContain((await send(`/${page.id}`, "DELETE")).status);
  }
});

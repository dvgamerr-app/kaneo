import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { SidebarProvider } from "@/components/ui/sidebar";
import { NavWiki } from "./nav-wiki";

vi.mock("react-i18next", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-i18next")>()),
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));
vi.mock("@/hooks/queries/workspace/use-active-workspace", () => ({
  default: () => ({ data: { id: "workspace-1" } }),
}));

const create = vi.hoisted(() => vi.fn());
vi.mock("@/fetchers/wiki/workspace", () => ({
  createWorkspaceWikiPage: create,
  listWorkspaceWiki: () => new Promise(() => {}),
  getWorkspaceWikiPage: vi.fn(),
}));

const homePath = "/dashboard/workspace/workspace-1";
const wikiLabel = "common:wiki.title";
const updatedAt = "2026-01-01T00:00:00Z";

function renderSidebar(instanceEnabled: boolean, workspaceEnabled: boolean) {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  client.setQueryData(["wiki-settings", "workspace-1"], {
    instanceEnabled,
    workspaceEnabled,
  });
  client.setQueryData(["workspace-wiki", "workspace-1"], {
    canEdit: true,
    pages: [
      {
        id: "handbook",
        title: "Team handbook",
        kind: "folder",
        parentId: null,
        updatedAt,
      },
      {
        id: "onboarding",
        title: "Onboarding",
        kind: "page",
        parentId: "handbook",
        updatedAt,
      },
    ],
  });
  const root = createRootRoute({
    component: () => (
      <SidebarProvider>
        <NavWiki />
      </SidebarProvider>
    ),
  });
  const home = createRoute({
    getParentRoute: () => root,
    path: "/dashboard/workspace/$workspaceId",
  });
  const wiki = createRoute({
    getParentRoute: () => root,
    path: "/dashboard/workspace/$workspaceId/wiki",
  });
  const wikiPage = createRoute({
    getParentRoute: () => root,
    path: "/dashboard/workspace/$workspaceId/wiki/$pageId",
  });
  const router = createRouter({
    routeTree: root.addChildren([home, wiki, wikiPage]),
    history: createMemoryHistory({ initialEntries: [homePath] }),
  });
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Workspace Wiki sidebar", () => {
  it("opens the Wiki tree from one header button, then navigates to a nested page", async () => {
    renderSidebar(true, true);
    const header = await screen.findByRole("button", { name: wikiLabel });
    expect(header).toHaveAttribute("aria-expanded", "false");
    expect(
      screen.queryByRole("button", { name: "common:wiki.wikiActions" }),
    ).toBeNull();
    fireEvent.click(header);
    expect(header).toHaveAttribute("aria-expanded", "true");
    const nav = await screen.findByRole("navigation", { name: wikiLabel });
    const parent = within(nav).getByRole("link", { name: "Team handbook" });
    const branch = parent.closest("li");
    if (!branch) throw Error("Missing folder branch");
    const toggle = within(branch).getByRole("button", {
      name: "common:wiki.collapsePage",
    });
    expect(
      within(branch).getByRole("link", { name: "Onboarding" }),
    ).toBeVisible();
    fireEvent.click(toggle);
    expect(
      within(branch).queryByRole("link", { name: "Onboarding" }),
    ).toBeNull();
    fireEvent.click(toggle);
    const row = within(branch).getByRole("link", { name: "Onboarding" });
    expect(row).toHaveAttribute(
      "href",
      "/dashboard/workspace/workspace-1/wiki/onboarding",
    );
    fireEvent.click(row);
    expect(
      await screen.findByRole("link", { name: "Onboarding", current: "page" }),
    ).toBeVisible();
  });

  it("creates a root page from the Wiki actions menu", async () => {
    create.mockResolvedValueOnce({
      id: "new-page",
      workspaceId: "workspace-1",
      title: "common:wiki.untitled",
      kind: "page",
      parentId: null,
      updatedAt,
      content: "",
      revision: 1,
    });
    renderSidebar(true, true);
    fireEvent.click(await screen.findByRole("button", { name: wikiLabel }));
    fireEvent.click(
      await screen.findByRole("button", { name: "common:wiki.wikiActions" }),
    );
    fireEvent.click(
      await screen.findByRole("menuitem", { name: "common:wiki.newPage" }),
    );
    expect(
      await screen.findByRole("link", {
        name: "common:wiki.untitled",
        current: "page",
      }),
    ).toBeVisible();
    expect(create).toHaveBeenCalledWith("workspace-1", {
      title: "common:wiki.untitled",
      kind: "page",
      parentId: undefined,
    });
  });

  it.each([
    [true, false],
    [false, true],
  ])(
    "hides Wiki when either switch is off (%s, %s)",
    async (instanceEnabled, workspaceEnabled) => {
      renderSidebar(instanceEnabled, workspaceEnabled);
      expect(screen.queryByRole("button", { name: wikiLabel })).toBeNull();
    },
  );
});

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vite-plus/test";
import type { WorkspaceWikiPage } from "@/fetchers/wiki/workspace";
import { isMacPlatform } from "@/lib/shortcuts/platform";
import { ShortcutTestWrapper } from "@/lib/shortcuts/shortcut-test-wrapper";
import { WorkspaceWikiActions } from "./workspace-wiki-actions";

const { clipboard, remove } = vi.hoisted(() => ({
  clipboard: vi.fn(async () => {}),
  remove: vi.fn(async () => {}),
}));

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => vi.fn(),
  useRouter: () => ({ buildLocation: () => ({ href: "/wiki?page=page-1" }) }),
}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@/fetchers/wiki/workspace", () => ({
  removeWorkspaceWikiPage: remove,
}));
vi.mock("@/lib/toast", () => ({ toast: { message: vi.fn(), error: vi.fn() } }));

const page: WorkspaceWikiPage = {
  id: "page-1",
  workspaceId: "workspace-1",
  kind: "page",
  title: "Saved title",
  parentId: null,
  updatedAt: "2026-01-01T00:00:00Z",
  createdAt: "2026-01-01T00:00:00Z",
  icon: null,
  tags: [],
  content: "",
  revision: 1,
  ownerId: null,
  coverId: null,
  coverPosition: 50,
  isPublic: false,
  shareId: null,
  childrenLabel: null,
  childrenPlacement: "bottom",
  childrenSort: "manual",
};

const deleteShortcut = {
  key: "Backspace",
  code: "Backspace",
  ctrlKey: !isMacPlatform(),
  metaKey: isMacPlatform(),
};
const clipboardDescriptor = Object.getOwnPropertyDescriptor(
  navigator,
  "clipboard",
);

function renderActions(canEdit: boolean) {
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText: clipboard },
  });
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <ShortcutTestWrapper>
        <WorkspaceWikiActions
          canEdit={canEdit}
          workspaceId="workspace-1"
          page={page}
          pages={[page]}
          draft={{ title: "Draft title", content: "- Draft text", revision: 2 }}
        />
      </ShortcutTestWrapper>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  if (clipboardDescriptor)
    Object.defineProperty(navigator, "clipboard", clipboardDescriptor);
  else Reflect.deleteProperty(navigator, "clipboard");
  vi.clearAllMocks();
});

it("copies the current draft as Markdown from the menu", async () => {
  renderActions(true);
  fireEvent.click(
    screen.getByRole("button", { name: "common:wiki.pageActions" }),
  );
  fireEvent.click(
    await screen.findByRole("menuitem", { name: /copyAsMarkdown/ }),
  );
  expect(clipboard).toHaveBeenCalledWith("# Draft title\n\n- Draft text");
});

it("opens a confirmation using the delete shortcut before removing the page", async () => {
  renderActions(true);
  fireEvent.keyDown(document.body, deleteShortcut);
  expect(await screen.findByRole("alertdialog")).toBeVisible();
  expect(remove).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getByRole("button", { name: "common:actions.delete" }),
  );
  await waitFor(() =>
    expect(remove).toHaveBeenCalledWith("workspace-1", "page-1"),
  );
});

it("offers copy actions to readers without displaying or enabling deletion", async () => {
  renderActions(false);
  fireEvent.keyDown(document.body, deleteShortcut);
  expect(screen.queryByRole("alertdialog")).toBeNull();
  fireEvent.click(
    screen.getByRole("button", { name: "common:wiki.pageActions" }),
  );
  const copyId = await screen.findByRole("menuitem", { name: /copyPageId/ });
  expect(
    screen.queryByRole("menuitem", { name: /deletePageAction/ }),
  ).toBeNull();
  fireEvent.click(copyId);
  expect(clipboard).toHaveBeenCalledWith("page-1");
});

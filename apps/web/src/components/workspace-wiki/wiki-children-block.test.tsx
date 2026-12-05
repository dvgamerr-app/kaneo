import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vite-plus/test";
import type { WorkspaceWikiPage } from "@/fetchers/wiki/workspace";
import { WikiChildrenBlock } from "./wiki-children-block";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => (
    <a href="/">{children}</a>
  ),
}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: "en" },
  }),
}));
vi.mock("@/fetchers/wiki/workspace", () => ({ setWikiPresentation: vi.fn() }));

const page = {
  id: "p1",
  workspaceId: "w1",
  kind: "folder",
  childrenLabel: null,
  childrenPlacement: "bottom",
  childrenSort: "manual",
} as WorkspaceWikiPage;

afterEach(cleanup);

it("opens the options menu with sort and position choices", async () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <WikiChildrenBlock
        page={page}
        entries={[]}
        canEdit
        onDragStart={() => {}}
        onDragEnd={() => {}}
      />
    </QueryClientProvider>,
  );
  fireEvent.click(
    screen.getByRole("button", { name: "common:wiki.children.options" }),
  );
  expect(
    await screen.findByRole("menuitemradio", {
      name: "common:wiki.children.sortUpdated",
    }),
  ).toBeVisible();
  expect(
    screen.getByRole("menuitemradio", { name: "common:wiki.children.left" }),
  ).toBeVisible();
});

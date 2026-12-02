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
import { WikiCoverImage } from "./wiki-cover";

const { setPresentation, searchUnsplash, useUnsplash } = vi.hoisted(() => ({
  setPresentation: vi.fn(async () => ({})),
  searchUnsplash: vi.fn(async () => [
    {
      id: "photo-123",
      thumbUrl: "https://images.unsplash.com/photo-123?w=400",
      description: "Beach",
      authorName: "Aldo",
      authorUrl: "https://unsplash.com/@aldo",
    },
  ]),
  useUnsplash: vi.fn(async () => ({})),
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, values?: { name?: string }) =>
      values?.name ? `${key}:${values.name}` : key,
  }),
}));
vi.mock("@/fetchers/get-api-url", () => ({
  getApiUrl: (path: string) => path,
}));
vi.mock("@/fetchers/wiki/workspace", () => ({
  setWikiPresentation: setPresentation,
  searchWikiUnsplash: searchUnsplash,
  setWikiCoverFromUnsplash: useUnsplash,
  uploadWorkspaceWikiImage: vi.fn(),
}));
vi.mock("@/lib/toast", () => ({ toast: { message: vi.fn(), error: vi.fn() } }));

const page = {
  id: "page-1",
  workspaceId: "workspace-1",
  coverId: "cover-1",
  coverPosition: 50,
} as WorkspaceWikiPage;

function renderCover(unsplashEnabled: boolean) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  client.setQueryData(["wiki-settings", "workspace-1"], {
    instanceEnabled: true,
    workspaceEnabled: true,
    unsplashEnabled,
  });
  render(
    <QueryClientProvider client={client}>
      <WikiCoverImage page={page} canEdit />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it("opens Upload and Unsplash tabs from the Change button and picks a photo", async () => {
  renderCover(true);
  fireEvent.click(
    screen.getByRole("button", { name: "common:wiki.coverPicker.change" }),
  );
  expect(
    await screen.findByRole("tab", { name: "common:wiki.coverPicker.upload" }),
  ).toBeVisible();
  fireEvent.click(
    screen.getByRole("tab", { name: "common:wiki.coverPicker.unsplash" }),
  );
  expect(
    await screen.findByText("common:wiki.coverPicker.by:Aldo"),
  ).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Beach" }));
  await waitFor(() =>
    expect(useUnsplash).toHaveBeenCalledWith(
      "workspace-1",
      "page-1",
      "photo-123",
    ),
  );
});

it("hides the Unsplash tab when the server has no key", async () => {
  renderCover(false);
  fireEvent.click(
    screen.getByRole("button", { name: "common:wiki.coverPicker.change" }),
  );
  await screen.findByRole("tab", { name: "common:wiki.coverPicker.upload" });
  expect(
    screen.queryByRole("tab", { name: "common:wiki.coverPicker.unsplash" }),
  ).toBeNull();
});

it("enters and leaves reposition mode without saving when nothing moved", () => {
  renderCover(false);
  fireEvent.click(
    screen.getByRole("button", { name: "common:wiki.coverPicker.reposition" }),
  );
  expect(screen.getByText("common:wiki.coverPicker.dragHint")).toBeVisible();
  fireEvent.click(
    screen.getByRole("button", {
      name: "common:wiki.coverPicker.savePosition",
    }),
  );
  expect(setPresentation).not.toHaveBeenCalled();
  expect(screen.queryByText("common:wiki.coverPicker.dragHint")).toBeNull();
});

it("removes the cover from the picker", async () => {
  renderCover(false);
  fireEvent.click(
    screen.getByRole("button", { name: "common:wiki.coverPicker.change" }),
  );
  fireEvent.click(
    await screen.findByRole("button", {
      name: "common:wiki.coverPicker.remove",
    }),
  );
  await waitFor(() =>
    expect(setPresentation).toHaveBeenCalledWith("workspace-1", "page-1", {
      coverId: null,
      isPublic: undefined,
    }),
  );
});

import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";
import { refreshWiki } from "./refresh-wiki";

const list = ["workspace-wiki", "w1"];
let client: QueryClient;
let stops: (() => void)[];

beforeEach(() => {
  client = new QueryClient({
    defaultOptions: { queries: { refetchOnMount: false } },
  });
  stops = [];
});
afterEach(() => {
  for (const stop of stops) stop();
  client.clear();
});

function watch(queryKey: string[]) {
  const queryFn = vi.fn(async () => "fresh");
  client.setQueryData(queryKey, "cached");
  stops.push(
    new QueryObserver(client, { queryKey, queryFn }).subscribe(() => {}),
  );
  return queryFn;
}

it("refetches only the edited page when the page list is unaffected", () => {
  const listFetch = watch(list);
  const pageFetch = watch([...list, "p1"]);
  const otherFetch = watch([...list, "p2"]);
  refreshWiki(client, { workspaceId: "w1", pageId: "p1", tree: false });
  expect(pageFetch).toHaveBeenCalledOnce();
  expect(listFetch).not.toHaveBeenCalled();
  expect(otherFetch).not.toHaveBeenCalled();
});

it("moves an edited page in the list without refetching it", () => {
  client.setQueryData(list, {
    canEdit: true,
    pages: [
      { id: "p1", updatedAt: "2026-01-01" },
      { id: "p2", updatedAt: "2026-01-02" },
    ],
  });
  const updatedAt = "2026-01-03";
  refreshWiki(client, { workspaceId: "w1", pageId: "p1", updatedAt });
  expect(client.getQueryData(list)).toEqual({
    canEdit: true,
    pages: [
      { id: "p1", updatedAt },
      { id: "p2", updatedAt: "2026-01-02" },
    ],
  });
});

it("refetches the list for tree changes and leaves other workspaces alone", () => {
  const listFetch = watch(list);
  const otherFetch = watch(["workspace-wiki", "w2"]);
  refreshWiki(client, { workspaceId: "w1", pageId: "p1", tree: true });
  expect(listFetch).toHaveBeenCalledOnce();
  expect(otherFetch).not.toHaveBeenCalled();
});

it("drops an unused copy so reopening the page cannot show old text", () => {
  client.setQueryData([...list, "p1"], "old");
  refreshWiki(client, { workspaceId: "w1", pageId: "p1", tree: false });
  expect(client.getQueryData([...list, "p1"])).toBeUndefined();
});

it("keeps a page that is on screen while the Wiki is off", () => {
  const queryKey = [...list, "p1"];
  client.setQueryData(queryKey, "open");
  stops.push(
    new QueryObserver(client, { queryKey, enabled: false }).subscribe(() => {}),
  );
  refreshWiki(client, { workspaceId: "w1", tree: true });
  expect(client.getQueryData(queryKey)).toBe("open");
});

it("refreshes the switch and every page when the Wiki setting changes", () => {
  const settingsFetch = watch(["wiki-settings", "w1"]);
  const pageFetch = watch([...list, "p1"]);
  refreshWiki(client, { workspaceId: "w1", tree: true });
  expect(settingsFetch).toHaveBeenCalledOnce();
  expect(pageFetch).toHaveBeenCalledOnce();
});

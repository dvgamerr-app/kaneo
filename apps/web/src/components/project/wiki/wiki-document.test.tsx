import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";
import { useState } from "react";
import { type WikiDraft, WikiDocument } from "./wiki-document";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@tanstack/react-router", () => ({ useBlocker: () => {} }));
vi.mock("@/components/activity/comment-editor", () => ({
  default: () => null,
}));

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function open(save: (draft: WikiDraft) => Promise<WikiDraft>) {
  function Page() {
    const [page, setPage] = useState({ title: "A", content: "", revision: 1 });
    return (
      <WikiDocument
        page={page}
        canEdit
        focusTitle={false}
        reload={async () => {}}
        save={async (draft) => {
          const saved = await save(draft);
          setPage(saved);
          return saved;
        }}
      />
    );
  }
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Page />
    </QueryClientProvider>,
  );
  const title = screen.getByRole<HTMLInputElement>("textbox");
  const type = (value: string) =>
    fireEvent.change(title, { target: { value } });
  const pause = () => act(() => vi.advanceTimersByTimeAsync(2000));
  return { title, type, pause };
}

it("keeps a space typed at the end of the title after autosave trims it", async () => {
  const save = vi.fn(async (draft: WikiDraft) => ({
    ...draft,
    title: draft.title.trim(),
    revision: draft.revision + 1,
  }));
  const { title, type, pause } = open(save);
  type("Hello ");
  await pause();
  expect(save).toHaveBeenCalledOnce();
  expect(title.value).toBe("Hello ");
});

it("saves again after the next edit when a save failed, but does not loop", async () => {
  const save = vi
    .fn(async (draft: WikiDraft) => ({ ...draft, revision: 2 }))
    .mockRejectedValueOnce(new Error("offline"));
  const { type, pause } = open(save);
  type("B");
  await pause();
  await pause();
  expect(save).toHaveBeenCalledOnce();
  type("BC");
  await pause();
  expect(save).toHaveBeenCalledTimes(2);
  expect(screen.queryByRole("alert")).toBeNull();
});

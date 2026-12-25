import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { WikiPageDialog } from "./wiki-page-dialog";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
afterEach(cleanup);

it("offers only pages outside the moved branch and returns the choice", () => {
  const onConfirm = vi.fn();
  const page = { id: "a", parentId: null, title: "A" };
  render(
    <WikiPageDialog
      kind="move"
      page={page}
      pages={[
        page,
        { id: "b", parentId: "a", title: "B" },
        { id: "c", parentId: null, title: "C" },
      ]}
      rootLabel="Root"
      pending={false}
      onClose={() => {}}
      onConfirm={onConfirm}
    />,
  );
  const options = screen.getAllByRole("option").map((o) => o.textContent);
  expect(options).toEqual(["Root", "C"]);
  const move = screen.getByRole("button", { name: "common:wiki.move" });
  expect(move).toBeDisabled();
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "c" } });
  fireEvent.click(move);
  expect(onConfirm).toHaveBeenCalledWith({ kind: "move", parentId: "c" });
});

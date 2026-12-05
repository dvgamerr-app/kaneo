import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { WikiBlockControls } from "./wiki-block-controls";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: "en" },
  }),
}));

const editors: Editor[] = [];

afterEach(() => {
  for (const editor of editors.splice(0)) editor.destroy();
  document.body.replaceChildren();
});

function setup(content: string) {
  const element = document.createElement("div");
  document.body.append(element);
  const editor = new Editor({
    element,
    extensions: [StarterKit],
    content,
  });
  editors.push(editor);
  const { rerender } = render(<WikiBlockControls editor={editor} />);
  return {
    editor,
    rerender: () => rerender(<WikiBlockControls editor={editor} />),
  };
}

function hover(element: Element) {
  act(() => {
    element.dispatchEvent(new MouseEvent("mousemove", { bubbles: true }));
  });
}

describe("WikiBlockControls", () => {
  it("drops its block when the document is replaced without an update", () => {
    const { editor, rerender } = setup(
      `<p>${"one ".repeat(40)}</p><p>${"two ".repeat(40)}</p>`,
    );
    const second = editor.view.dom.children[1];
    if (!second) throw new Error("missing block");
    hover(second);
    expect(screen.getByLabelText("common:wiki.addBlock")).toBeTruthy();

    // A newly loaded page: much shorter, and no "update" event.
    expect(() =>
      act(() => {
        editor.commands.setContent("<p></p>", { emitUpdate: false });
      }),
    ).not.toThrow();
    // The page around it renders again, as it does in the app.
    expect(rerender).not.toThrow();
    expect(screen.queryByLabelText("common:wiki.addBlock")).toBeNull();
  });

  it("ignores the plugin preview under a code block", () => {
    const { editor } = setup("<p>text</p>");
    const widget = document.createElement("div");
    widget.className = "kaneo-code-block-widget";
    editor.view.dom.append(widget);

    hover(widget);

    expect(screen.queryByLabelText("common:wiki.addBlock")).toBeNull();
  });
});

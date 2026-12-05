import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { afterEach, describe, expect, it } from "vite-plus/test";
import { createCodeBlockRegistry } from "./code-block-registry";
import { PluginCodeBlocks } from "./plugin-code-blocks";

const editors: Editor[] = [];

function setup(content: string, languages: string[] = ["mermaid"]) {
  const registry = createCodeBlockRegistry();
  registry.setLanguages(languages);
  const element = document.createElement("div");
  // Attached, so the editor can take focus.
  document.body.append(element);
  const editor = new Editor({
    element,
    extensions: [StarterKit, PluginCodeBlocks.configure({ registry })],
    content,
  });
  editors.push(editor);
  return { editor, registry };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

afterEach(() => {
  for (const editor of editors.splice(0)) editor.destroy();
  document.body.replaceChildren();
});

describe("PluginCodeBlocks", () => {
  it("leaves a widget under each block in a plugin's language", async () => {
    const { editor, registry } = setup(
      '<pre><code class="language-mermaid">graph TD</code></pre><pre><code class="language-js">x</code></pre>',
    );
    await settle();

    const widgets = registry.widgets();
    expect(widgets).toHaveLength(1);
    expect(widgets[0]).toMatchObject({ language: "mermaid", code: "graph TD" });
    expect(editor.view.dom.contains(widgets[0]?.element ?? null)).toBe(true);
    expect(widgets[0]?.element.contentEditable).toBe("false");
  });

  it("keeps the widget while the block is edited", async () => {
    const { editor, registry } = setup(
      '<pre><code class="language-mermaid">graph TD</code></pre>',
    );
    await settle();
    const [before] = registry.widgets();

    editor.commands.insertContentAt(
      editor.state.doc.content.size - 1,
      "\nA-->B",
    );
    await settle();

    const [after] = registry.widgets();
    expect(after?.element).toBe(before?.element);
    expect(after?.code).toBe("graph TD\nA-->B");
  });

  it("follows the languages the enabled plugins draw", async () => {
    const { registry } = setup(
      '<pre><code class="language-mermaid">graph TD</code></pre>',
      [],
    );
    await settle();
    expect(registry.widgets()).toHaveLength(0);

    registry.setLanguages(["Mermaid"]);
    await settle();
    expect(registry.widgets()).toHaveLength(1);

    registry.setLanguages([]);
    await settle();
    expect(registry.widgets()).toHaveLength(0);
  });

  it("shows only the drawing until the caret enters the block", async () => {
    const { editor } = setup(
      '<p>intro</p><pre><code class="language-mermaid">graph TD</code></pre>',
    );
    await settle();
    const pre = () => editor.view.dom.querySelector("pre");
    expect(pre()?.classList.contains("kaneo-code-block-drawn")).toBe(true);

    editor.view.focus();
    editor.commands.setTextSelection(10);
    expect(pre()?.classList.contains("kaneo-code-block-drawn")).toBe(false);

    editor.commands.setTextSelection(1);
    expect(pre()?.classList.contains("kaneo-code-block-drawn")).toBe(true);
  });

  it("hides the source again once the editor loses focus", async () => {
    const { editor } = setup(
      '<p>intro</p><pre><code class="language-mermaid">graph TD</code></pre>',
    );
    await settle();
    const pre = () => editor.view.dom.querySelector("pre");

    editor.view.focus();
    editor.commands.setTextSelection(10);
    expect(pre()?.classList.contains("kaneo-code-block-drawn")).toBe(false);

    // Render leaves the caret in the block and blurs the editor.
    editor.view.dom.blur();
    expect(pre()?.classList.contains("kaneo-code-block-drawn")).toBe(true);
  });

  it("shows a block switched to its source as plain code", async () => {
    const { editor, registry } = setup(
      '<p>intro</p><pre><code class="language-mermaid">graph TD</code></pre>',
    );
    await settle();
    const key = registry.keyAt(7);
    expect(key).toBe("mermaid:0");

    const [preview] = registry.widgets();
    registry.setRaw(key ?? "", true);
    await settle();
    // The preview stays mounted, so Render brings it back without redrawing.
    expect(registry.widgets()[0]?.element).toBe(preview?.element);
    expect(preview?.element.hidden).toBe(true);
    expect(registry.takeRevealed()).toBe(7);
    expect(
      editor.view.dom
        .querySelector("pre")
        ?.classList.contains("kaneo-code-block-drawn"),
    ).toBe(false);

    registry.setRaw(key ?? "", false);
    await settle();
    expect(preview?.element.hidden).toBe(false);
    expect(
      editor.view.dom
        .querySelector("pre")
        ?.classList.contains("kaneo-code-block-drawn"),
    ).toBe(true);
  });
});

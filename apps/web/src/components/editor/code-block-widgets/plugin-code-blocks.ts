import { Extension, findChildren } from "@tiptap/core";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import type { EditorState, Transaction } from "@tiptap/pm/state";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import type { CodeBlockRegistry, CodeBlockSource } from "./code-block-registry";

const REFRESH_META = "plugin-code-blocks-refresh";
/** Hides the source of a block a plugin draws, see index.css. */
export const DRAWN_CODE_BLOCK_CLASS = "kaneo-code-block-drawn";

type PluginState = {
  decorations: DecorationSet;
  /** The code block holding the caret while the editor is editable and focused. */
  editing: number | null;
};

const pluginKey = new PluginKey<PluginState>("plugin-code-blocks");

type PluginCodeBlocksOptions = {
  registry: CodeBlockRegistry | null;
};

function createWidget(registry: CodeBlockRegistry, key: string) {
  return () => {
    const element = document.createElement("div");
    element.className = "kaneo-code-block-widget";
    element.contentEditable = "false";
    element.dataset.codeBlockWidget = key;
    registry.attach(key, element);
    return element;
  };
}

function editingBlock(state: EditorState, editable: boolean): number | null {
  if (!editable) return null;
  const { $from } = state.selection;
  for (let depth = $from.depth; depth > 0; depth -= 1) {
    if ($from.node(depth).type.name === "codeBlock") return $from.before(depth);
  }
  return null;
}

function getDecorations(
  doc: ProseMirrorNode,
  registry: CodeBlockRegistry,
  editing: number | null,
) {
  const languages = registry.languages();
  const counts = new Map<string, number>();
  const sources: CodeBlockSource[] = [];
  const decorations: Decoration[] = [];

  for (const { node, pos } of findChildren(
    doc,
    (child) => child.type.name === "codeBlock",
  )) {
    const language = String(node.attrs.language ?? "").toLowerCase();
    if (!languages.has(language)) continue;

    // Keyed by position among the blocks of the language, not by text, so
    // editing a block keeps its widget and only changes the code it shows.
    const index = counts.get(language) ?? 0;
    counts.set(language, index + 1);
    const key = `${language}:${index}`;
    const code = node.textContent;
    sources.push({ key, language, code, pos });

    const end = pos + node.nodeSize;
    decorations.push(
      Decoration.widget(end, createWidget(registry, key), {
        key,
        side: 1,
        ignoreSelection: true,
        stopEvent: () => true,
        destroy: (element) => registry.detach(key, element as HTMLElement),
      }),
    );
    // The preview stays mounted while the block shows its source, hidden by
    // PluginCodeBlockPortals, so switching back is instant. The source stays
    // in view while someone types in it, or there is none yet.
    if (!registry.isRaw(key) && editing !== pos && code.trim()) {
      decorations.push(
        Decoration.node(pos, end, { class: DRAWN_CODE_BLOCK_CLASS }),
      );
    }
  }

  registry.setSources(sources);
  return DecorationSet.create(doc, decorations);
}

/** Leaves room under each code block a plugin draws, see CodeBlockRegistry. */
export const PluginCodeBlocks = Extension.create<PluginCodeBlocksOptions>({
  name: "pluginCodeBlocks",

  addOptions() {
    return { registry: null };
  },

  addProseMirrorPlugins() {
    const { registry } = this.options;
    if (!registry) return [];
    const editor = this.editor;
    // The source shows only while someone is editing it: a caret left in a
    // block after the editor lost focus (or after Render) is not editing.
    let focused = false;
    const isEditing = () => editor.isEditable && focused;

    const build = (state: EditorState): PluginState => {
      const editing = editingBlock(state, isEditing());
      return {
        editing,
        decorations: getDecorations(state.doc, registry, editing),
      };
    };

    return [
      new Plugin<PluginState>({
        key: pluginKey,
        state: {
          init: (_config: unknown, state: EditorState) => build(state),
          apply: (
            transaction: Transaction,
            value: PluginState,
            _old: EditorState,
            state: EditorState,
          ) => {
            if (
              transaction.docChanged ||
              transaction.getMeta(REFRESH_META) ||
              editingBlock(state, isEditing()) !== value.editing
            ) {
              return build(state);
            }
            return value;
          },
        },
        view: (view) => {
          focused = view.hasFocus();
          return {
            destroy: registry.onViewChange(() => {
              if (view.isDestroyed) return;
              view.dispatch(view.state.tr.setMeta(REFRESH_META, true));
            }),
          };
        },
        props: {
          handleDOMEvents: {
            focus: (view) => {
              focused = true;
              // Redraws only if that changes which block is being edited.
              view.dispatch(view.state.tr.setMeta("addToHistory", false));
              return false;
            },
            blur: (view) => {
              focused = false;
              view.dispatch(view.state.tr.setMeta("addToHistory", false));
              return false;
            },
          },
          decorations: (state: EditorState) =>
            pluginKey.getState(state)?.decorations,
        },
      }),
    ];
  },
});

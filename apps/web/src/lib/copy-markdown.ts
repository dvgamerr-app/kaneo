import type { TiptapEditorHTMLElement } from "@tiptap/core";
import { TextSelection } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";

export function copyMarkdown(view: EditorView, event: ClipboardEvent): boolean {
  const { selection } = view.state;
  const editor = (view.dom as TiptapEditorHTMLElement).editor;
  if (!event.clipboardData || !editor?.markdown) return false;
  if (
    event.target instanceof Element &&
    event.target.closest("input, textarea")
  )
    return false;
  let slice = selection.content();
  // The browser can dispatch copy before ProseMirror receives selectionchange.
  const native = view.dom.ownerDocument.getSelection();
  if (
    selection instanceof TextSelection &&
    native?.rangeCount &&
    !native.isCollapsed
  ) {
    const range = native.getRangeAt(0);
    if (!view.dom.contains(range.commonAncestorContainer)) return false;
    const from = view.posAtDOM(range.startContainer, range.startOffset);
    const to = view.posAtDOM(range.endContainer, range.endOffset);
    slice = view.state.doc.slice(from, to, true);
  }
  if (!slice.size) return false;
  const text = editor.markdown.serialize({
    type: "doc",
    content: slice.content.toJSON(),
  });
  event.clipboardData.setData("text/plain", text);
  event.clipboardData.setData("text/markdown", text);
  event.preventDefault();
  return true;
}

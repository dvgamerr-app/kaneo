import type { TiptapEditorHTMLElement } from "@tiptap/core";
import type { EditorView } from "@tiptap/pm/view";

export function pasteMarkdown(
  view: EditorView,
  event: ClipboardEvent,
  preferMarkdown = false,
): boolean {
  // useEditor callbacks can retain a destroyed instance after recreation.
  const editor = (view.dom as TiptapEditorHTMLElement).editor;
  const clipboard = event.clipboardData;
  if (
    !editor ||
    !editor.isEditable ||
    !clipboard ||
    !editor.markdown ||
    editor.isActive("codeBlock") ||
    editor.isActive("code")
  ) {
    return false;
  }
  const html = clipboard.getData("text/html");
  if (html && !preferMarkdown) return false;
  const markdown = preferMarkdown ? clipboard.getData("text/markdown") : "";
  const text = markdown || clipboard.getData("text/plain");
  if (!text) return false;
  // Leave single URLs to the issue-link and video-embed paste handlers.
  if (!markdown && /^https?:\/\/\S+$/i.test(text.trim())) return false;
  let document = editor.markdown.parse(text);
  const onlyBlock =
    document.content?.length === 1 ? document.content[0] : undefined;
  const markdownFence =
    preferMarkdown &&
    onlyBlock?.type === "codeBlock" &&
    /^(md|markdown)$/i.test(onlyBlock.attrs?.language ?? "");
  if (markdownFence) {
    // An outer Markdown example may contain its own quotes and code fences.
    document = editor.markdown.parse(
      onlyBlock.content?.map((node) => node.text).join("") ?? "",
    );
  }
  const soleParagraph =
    document.content?.length === 1 && document.content[0].type === "paragraph"
      ? document.content[0]
      : undefined;
  const soleInline =
    soleParagraph?.content?.length === 1 ? soleParagraph.content[0] : undefined;
  // GFM autolinks such as www.youtube.com must reach specialized URL handlers.
  if (
    !markdown &&
    soleInline?.text === text.trim() &&
    soleInline.marks?.some((mark) => mark.type === "link")
  )
    return false;
  const hasFormatting = (nodes: typeof document.content): boolean =>
    (nodes ?? []).some(
      (node) =>
        (node.type !== "paragraph" &&
          node.type !== "text" &&
          !(html && node.type === "hardBreak")) ||
        Boolean(node.marks?.length) ||
        hasFormatting(node.content),
    );
  if (
    !document.content?.length ||
    (!markdown && !markdownFence && !hasFormatting(document.content))
  )
    return false;
  const inserted = editor.commands.insertContent(
    soleParagraph?.content ?? document.content ?? [],
  );
  if (inserted) event.preventDefault();
  return inserted;
}

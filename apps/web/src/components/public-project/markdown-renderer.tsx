import CommentEditor from "@/components/activity/comment-editor";

type MarkdownRendererProps = {
  content: string;
  wiki?: boolean;
};

export function MarkdownRenderer({ content, wiki }: MarkdownRendererProps) {
  return (
    <CommentEditor
      value={content}
      readOnly
      markdownClipboard={wiki}
      showBlockInsertButton={wiki}
      showBubbleMenu={false}
      proseClassName="kaneo-tiptap-prose"
      contentClassName="kaneo-tiptap-content"
      className="[&_.kaneo-tiptap-content_.ProseMirror]:max-h-none [&_.kaneo-tiptap-content_.ProseMirror]:overflow-visible [&_.kaneo-tiptap-content_.ProseMirror]:px-0 [&_.kaneo-tiptap-content_.ProseMirror]:py-0"
    />
  );
}

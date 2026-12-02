import { createBaseExtensions } from "@kaneo/editor";
import type { AnyExtension } from "@tiptap/core";
import type { Highlighter } from "shiki";
import { AttachmentCard } from "@/components/task/extensions/attachment-card";
import { EmbedBlock } from "@/components/task/extensions/embed-block";
import { KaneoIssueLink } from "@/components/task/extensions/kaneo-issue-link";
import { ShikiCodeBlock } from "@/components/task/extensions/shiki-code-block";
import { TaskItemWithCheckbox } from "@/components/task/extensions/task-item-with-checkbox";
import type { CodeBlockRegistry } from "./code-block-widgets/code-block-registry";
import { PluginCodeBlocks } from "./code-block-widgets/plugin-code-blocks";
import { EditorKeymap } from "./editor-keymap";
import { detectCodeLanguage } from "./detect-code-language";

export function createEditorExtensions({
  placeholder,
  highlighter,
  resolveLanguage,
  image,
  wikiTables,
  extra = [],
  codeBlocks,
}: {
  placeholder: string;
  highlighter: () => Highlighter | null;
  resolveLanguage: (language: string) => string;
  image: AnyExtension;
  wikiTables?: boolean;
  extra?: AnyExtension[];
  /** Where plugins draw previews of the code blocks they know. */
  codeBlocks?: CodeBlockRegistry;
}) {
  return createBaseExtensions({
    placeholder,
    wikiTables,
    keymap: [EditorKeymap],
    decorations: [
      ShikiCodeBlock.configure({
        highlighter,
        resolveLanguage,
        detectLanguage: detectCodeLanguage,
        themeDark: "github-dark",
        themeLight: "github-light",
      }),
      PluginCodeBlocks.configure({ registry: codeBlocks ?? null }),
    ],
    extra,
    nodes: {
      embedBlock: EmbedBlock,
      attachmentCard: AttachmentCard,
      kaneoIssueLink: KaneoIssueLink,
      image,
      taskItem: TaskItemWithCheckbox,
    },
  });
}

import type { CodeBlockProps } from "@kaneo/plugin-sdk/web";
import { defineWeb } from "@kaneo/plugin-sdk/web";
import { DiagramBlock } from "./web/diagram-block.js";
import { translations } from "./web/translations/index.js";
import "./web.css";

export default defineWeb({
  codeBlocks: [
    {
      id: "diagram",
      title: "codeBlock.title",
      language: "mermaid",
      component: (props: CodeBlockProps) => (
        <DiagramBlock kind="mermaid" {...props} />
      ),
    },
    {
      id: "dbml",
      title: "codeBlock.dbmlTitle",
      language: "dbml",
      component: (props: CodeBlockProps) => (
        <DiagramBlock kind="dbml" {...props} />
      ),
    },
  ],
  translations,
});

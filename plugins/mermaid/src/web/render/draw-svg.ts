import DOMPurify from "dompurify";
import { c4 } from "../nimbus/c4.js";
import { dbml } from "../nimbus/dbml.js";
import { gantt } from "../nimbus/gantt.js";
import { gitgraph } from "../nimbus/gitgraph.js";
import { journey } from "../nimbus/journey.js";
import { mindmap } from "../nimbus/mindmap.js";
import { pie } from "../nimbus/pie.js";
import { quadrant } from "../nimbus/quadrant.js";
import { requirement } from "../nimbus/requirement.js";
import { timeline } from "../nimbus/timeline.js";
import { mono, sans } from "../nimbus/tokens.js";
import { renderWithOndine } from "./ondine-compiler.js";

export type DiagramTokens = Record<string, unknown>;

/** What a block holds: Mermaid source, or a DBML schema. */
export type DiagramKind = "mermaid" | "dbml";

type Drawer = {
  render: (
    source: string,
    tokens: DiagramTokens,
    fonts: { sans: string; mono: string },
    id: string,
    fit: number,
  ) => string;
};

// Journeys, timelines, gantt, pie, quadrant, requirement, git, C4 and mindmaps
// draw themselves in the diagram-design skin; Ondine draws everything else and
// whatever they hand back.
const drawers: Drawer[] = [
  journey,
  timeline,
  gantt,
  pie,
  quadrant,
  requirement,
  gitgraph,
  c4,
  mindmap,
];

function sanitize(svg: string): string {
  return DOMPurify.sanitize(svg, {
    USE_PROFILES: { svg: true, svgFilters: true },
    ADD_TAGS: ["style", "metadata"],
  });
}

// Zero-width characters and a byte order mark ride along when text is copied
// from chats and web pages, and hide the diagram type from the parser.
const INVISIBLE = /[​-‍⁠﻿]/g;
// A DBML schema pasted into a ```mermaid block.
const DBML_START = /^\s*(?:Table|Ref|Enum|Project|TableGroup)\b/i;

export async function drawSvg(
  raw: string,
  tokens: DiagramTokens,
  id: string,
  fit: number,
  kind: DiagramKind = "mermaid",
): Promise<string> {
  const source = raw.replace(INVISIBLE, "");
  if (kind === "dbml" || DBML_START.test(source)) {
    return sanitize(dbml.render(source, tokens, { sans, mono }, id));
  }
  const drawn = drawers.reduce(
    (svg, drawer) =>
      svg || drawer.render(source, tokens, { sans, mono }, id, fit),
    "",
  );
  const svg =
    drawn ||
    (await renderWithOndine(source, {
      idPrefix: id,
      fontSize: 13,
      maxWidth: fit > 0 ? fit : undefined,
    }));
  return sanitize(svg);
}

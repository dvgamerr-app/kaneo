import Panzoom from "@panzoom/panzoom";
import { gantt } from "../nimbus/gantt.js";
import {
  cardinalize,
  highlightMembers,
  straighten,
} from "../nimbus/post-process.js";
import { ondineVars, tokens } from "../nimbus/tokens.js";
import { setFullscreen, toolbar } from "../nimbus/toolbar.js";
import type { CodeBlockAction } from "@kaneo/plugin-sdk/web";
import type { DiagramLabels } from "./diagram-labels.js";
import { type DiagramKind, drawSvg } from "./draw-svg.js";

type DiagramPre = HTMLPreElement & { _mmdDispose?: () => void };

let sequence = 0;

/** The room the diagram has: the content box of its <pre>. */
function fitOf(pre: HTMLElement): number {
  const style = getComputedStyle(pre);
  return (
    pre.clientWidth -
    Number.parseFloat(style.paddingLeft || "0") -
    Number.parseFloat(style.paddingRight || "0")
  );
}

function setVars(element: HTMLElement, vars: Record<string, string>) {
  for (const [name, value] of Object.entries(vars)) {
    element.style.setProperty(name, value);
  }
}

function addControls(
  pre: DiagramPre,
  svg: SVGSVGElement,
  labels: DiagramLabels,
  actions: readonly CodeBlockAction[],
) {
  if (svg.getAttribute("aria-roledescription") === "gantt") gantt.bind(svg);
  // Panzoom only matters in fullscreen, so the toolbar makes it on the way in.
  const createPanzoom = () =>
    Panzoom(svg as unknown as HTMLElement, {
      canvas: true,
      maxScale: 20,
      minScale: 0.2,
      touchAction: "auto",
      pinchAndPan: true,
      noBind: true,
      cursor: "",
    });
  toolbar(pre, createPanzoom, labels, [...actions]);
}

/**
 * Draws `source` into `pre` the way nimbus-markdown does: `<pre><code
 * class="mermaid"><svg/></code></pre>` with the diagram-design tokens, then the
 * toolbar, fullscreen, zoom and motion. Resolves to a function that takes it
 * all down again.
 */
export async function mountDiagram(
  pre: DiagramPre,
  source: string,
  dark: boolean,
  labels: DiagramLabels,
  actions: readonly CodeBlockAction[] = [],
  kind: DiagramKind = "mermaid",
): Promise<() => void> {
  const t = dark ? tokens.dark : tokens.light;
  const vars = ondineVars(t) as Record<string, string>;
  const code = document.createElement("code");
  code.className = "mermaid";
  setVars(code, vars);
  // The toolbar, the player and the card sit beside the diagram, not in it.
  setVars(
    pre,
    Object.fromEntries(
      Object.entries(vars).filter(([name]) => name.startsWith("--mmd-")),
    ),
  );
  pre.classList.toggle("mmd-dark", dark);
  pre.replaceChildren(code);
  delete pre.dataset.state;

  sequence += 1;
  code.innerHTML = await drawSvg(
    source,
    t,
    `mmd-${sequence}`,
    fitOf(pre),
    kind,
  );

  const compiled = code.querySelector<SVGSVGElement>("svg.ondine");
  if (compiled) {
    straighten(compiled);
    cardinalize(compiled);
    highlightMembers(compiled);
  }
  code.setAttribute("data-processed", "true");

  const svg = code.querySelector<SVGSVGElement>(":scope > svg");
  if (svg) addControls(pre, svg, labels, actions);

  return () => {
    setFullscreen(pre, false);
    pre._mmdDispose?.();
    pre._mmdDispose = undefined;
    pre.replaceChildren();
  };
}

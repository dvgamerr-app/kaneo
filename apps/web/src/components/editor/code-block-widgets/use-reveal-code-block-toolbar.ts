import type { Editor } from "@tiptap/core";
import { useEffect, useRef } from "react";
import type { CodeBlockRegistry } from "./code-block-registry";

/**
 * Shows the code block toolbar as soon as a preview switches its block to the
 * source, so Render sits under the pointer without moving it first.
 */
export function useRevealCodeBlockToolbar(
  editor: Editor | null,
  registry: CodeBlockRegistry,
  reveal: (element: HTMLElement) => void,
) {
  const latest = useRef(reveal);
  latest.current = reveal;

  useEffect(
    () =>
      registry.onViewChange(() => {
        // After the editor has shown the source again.
        requestAnimationFrame(() => {
          const pos = registry.takeRevealed();
          if (pos === null || !editor || editor.isDestroyed) return;
          const element = editor.view.nodeDOM(pos);
          if (element instanceof HTMLElement) latest.current(element);
        });
      }),
    [editor, registry],
  );
}

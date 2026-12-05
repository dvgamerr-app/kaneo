import type { CodeBlockAction, CodeBlockProps } from "@kaneo/plugin-sdk/web";
import { useT } from "@kaneo/plugin-sdk/web";
import { useEffect, useMemo, useRef, useState } from "react";
import type { DiagramLabels } from "./render/diagram-labels.js";
import type { DiagramKind } from "./render/draw-svg.js";
import { mountDiagram } from "./render/mount-diagram.js";
import { enqueue, whenVisible } from "./render/render-queue.js";

type Status = "waiting" | "done" | "error";
type Drawn = { pre: HTMLPreElement; dispose: () => void };

function useLabels(): DiagramLabels {
  const t = useT();
  return useMemo(
    () => ({
      zoomIn: t("toolbar.zoomIn"),
      zoomOut: t("toolbar.zoomOut"),
      reset: t("toolbar.reset"),
      resetZoom: t("toolbar.resetZoom"),
      fullscreen: t("toolbar.fullscreen"),
      exitFullscreen: t("toolbar.exitFullscreen"),
      play: t("player.play"),
      pause: t("player.pause"),
      replay: t("player.replay"),
      previous: t("player.previous"),
      next: t("player.next"),
      close: t("player.close"),
      complete: t("player.complete"),
    }),
    [t],
  );
}

function takeDown(drawn: Drawn | null) {
  drawn?.dispose();
  drawn?.pre.remove();
}

type DiagramBlockProps = CodeBlockProps & { kind: DiagramKind };

/** A Mermaid or DBML block drawn the way nimbus-markdown draws it. */
export function DiagramBlock({
  kind,
  code,
  theme,
  actions,
}: DiagramBlockProps) {
  const t = useT();
  const labels = useLabels();
  const host = useRef<HTMLDivElement>(null);
  const shown = useRef<Drawn | null>(null);
  const latestActions = useRef(actions);
  latestActions.current = actions;
  const [status, setStatus] = useState<Status>("waiting");
  const [error, setError] = useState("");

  useEffect(() => {
    const element = host.current;
    if (!element || !code.trim()) return;
    let active = true;

    // The toolbar calls whatever the editor handed over last.
    const actionsNow: CodeBlockAction[] = latestActions.current.map(
      ({ id, label }) => ({
        id,
        label,
        run: () => latestActions.current.find((a) => a.id === id)?.run(),
      }),
    );

    // Draws out of sight once the block nears the viewport, one diagram at a
    // time, and only then takes the place of the diagram drawn before.
    const stopWatching = whenVisible(element, () => {
      void enqueue(async () => {
        if (!active) return;
        const pre = document.createElement("pre");
        pre.className = "mermaid-diagram";
        pre.dataset.pending = "";
        element.append(pre);
        try {
          const dispose = await mountDiagram(
            pre,
            code,
            theme === "dark",
            labels,
            actionsNow,
            kind,
          );
          if (!active) return takeDown({ pre, dispose });
          delete pre.dataset.pending;
          takeDown(shown.current);
          shown.current = { pre, dispose };
          setStatus("done");
        } catch (failure: unknown) {
          pre.remove();
          if (!active) return;
          takeDown(shown.current);
          shown.current = null;
          setError(
            failure instanceof Error ? failure.message : String(failure),
          );
          setStatus("error");
        }
      });
    });

    return () => {
      active = false;
      stopWatching();
    };
  }, [code, theme, labels, kind]);

  useEffect(
    () => () => {
      takeDown(shown.current);
      shown.current = null;
    },
    [],
  );

  return (
    <div
      className="mermaid-block"
      data-theme={theme}
      data-state={status}
      aria-busy={status === "waiting"}
    >
      {status === "waiting" && (
        <div className="mermaid-loading">{t("rendering")}</div>
      )}
      <div
        ref={host}
        role="group"
        aria-label={t(
          kind === "dbml" ? "codeBlock.dbmlTitle" : "codeBlock.title",
        )}
      />
      {status === "error" && (
        <div className="mermaid-error" role="alert">
          <div className="mermaid-error-head">
            <strong>{t("renderFailed")}</strong>
            {/* The source is hidden while a preview stands in for it, so the
                way back to it has to be here when there is no preview. */}
            <span className="mermaid-error-actions">
              {actions.map((action) => (
                <button
                  key={action.id}
                  type="button"
                  onClick={() => void action.run()}
                >
                  {action.label}
                </button>
              ))}
            </span>
          </div>
          <pre>{error}</pre>
        </div>
      )}
    </div>
  );
}

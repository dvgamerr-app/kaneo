import { CodeBlockIcon } from "./code-block-icon";
import { useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import type { CodeBlockRegistry } from "./code-block-registry";

type CodeBlockRenderButtonProps = {
  registry: CodeBlockRegistry;
  /** Where the hovered code block starts. */
  nodePos: number;
  /** The block turns back into a drawing, so its code toolbar goes away. */
  onRender: () => void;
};

/** Draws a block that was switched to its source again. */
export function CodeBlockRenderButton({
  registry,
  nodePos,
  onRender,
}: CodeBlockRenderButtonProps) {
  const { t } = useTranslation();
  useSyncExternalStore(
    registry.onViewChange,
    registry.viewVersion,
    registry.viewVersion,
  );
  const key = registry.keyAt(nodePos);
  if (!key || !registry.isRaw(key)) return null;

  return (
    <button
      type="button"
      className="kaneo-codeblock-language-trigger kaneo-codeblock-icon-button"
      aria-label={t("common:editor.codeBlock.render")}
      title={t("common:editor.codeBlock.render")}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => {
        registry.setRaw(key, false);
        onRender();
      }}
    >
      <CodeBlockIcon name="render" />
    </button>
  );
}

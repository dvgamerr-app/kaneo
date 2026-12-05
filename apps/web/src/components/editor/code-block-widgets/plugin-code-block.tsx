import type { CodeBlockAction, CodeBlockProps } from "@kaneo/plugin-sdk/web";
import { type ComponentType, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import type { CodeBlockRegistry } from "./code-block-registry";

// Typing in a block redraws its preview once the typing pauses.
const CODE_DEBOUNCE_MS = 250;

type PluginCodeBlockProps = {
  component: ComponentType<CodeBlockProps>;
  registry: CodeBlockRegistry;
  blockKey: string;
  code: string;
  theme: CodeBlockProps["theme"];
};

/** One plugin preview, with the copy and show-source actions Kaneo owns. */
export function PluginCodeBlock({
  component: Block,
  registry,
  blockKey,
  code,
  theme,
}: PluginCodeBlockProps) {
  const { t } = useTranslation();
  const settled = useDebouncedValue(code, CODE_DEBOUNCE_MS);
  const latest = useRef(code);
  latest.current = code;

  // Stable between edits, so a preview does not redraw for new callbacks.
  const actions = useMemo<CodeBlockAction[]>(
    () => [
      {
        id: "copy",
        label: t("common:editor.codeBlock.copy"),
        run: () => navigator.clipboard.writeText(latest.current),
      },
      {
        id: "source",
        label: t("common:editor.codeBlock.showSource"),
        run: () => registry.setRaw(blockKey, true),
      },
    ],
    [t, registry, blockKey],
  );

  return <Block code={settled} theme={theme} actions={actions} />;
}

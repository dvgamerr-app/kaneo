import { useEffect, useMemo, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { PluginBoundary } from "@/components/plugins/plugin-boundary";
import { useIsDarkTheme } from "@/hooks/use-is-dark-theme";
import { usePlugins } from "@/lib/plugins/runtime/plugins-context";
import { selectContributions } from "@/lib/plugins/runtime/select-contributions";
import type { CodeBlockRegistry } from "./code-block-registry";
import { PluginCodeBlock } from "./plugin-code-block";

/** Draws the plugin previews of one editor's code blocks into their widgets. */
export function PluginCodeBlockPortals({
  registry,
}: {
  registry: CodeBlockRegistry;
}) {
  const { plugins } = usePlugins();
  const blocks = useMemo(
    () => selectContributions(plugins, "codeBlocks"),
    [plugins],
  );
  const languageKey = blocks.map(({ item }) => item.language).join("\n");
  const widgets = useSyncExternalStore(
    registry.subscribe,
    registry.widgets,
    registry.widgets,
  );
  const theme = useIsDarkTheme() ? "dark" : "light";

  useEffect(() => {
    registry.setLanguages(languageKey ? languageKey.split("\n") : []);
  }, [registry, languageKey]);

  return widgets.map((widget) => {
    // The first plugin that draws a language wins.
    const block = blocks.find(({ item }) => item.language === widget.language);
    if (!block) return null;
    return createPortal(
      <PluginBoundary
        scope={block.scope}
        resetKey={`${block.item.id}:${widget.key}`}
      >
        <PluginCodeBlock
          component={block.item.component}
          registry={registry}
          blockKey={widget.key}
          code={widget.code}
          theme={theme}
        />
      </PluginBoundary>,
      widget.element,
      widget.key,
    );
  });
}

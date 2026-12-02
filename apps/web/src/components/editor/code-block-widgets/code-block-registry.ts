export type CodeBlockWidget = {
  key: string;
  language: string;
  code: string;
  element: HTMLElement;
};

export type CodeBlockSource = {
  key: string;
  language: string;
  code: string;
  /** Where the code block starts in the document. */
  pos: number;
};

type Listener = () => void;

/**
 * Connects one editor's code block widgets to the React tree. The editor reports
 * which blocks a plugin draws and the empty element ProseMirror gives each one;
 * React portals the plugin's component into those elements.
 *
 * It also holds the view state the editor and the toolbars share: which
 * languages a plugin draws, and which blocks someone switched to their source.
 */
export type CodeBlockRegistry = {
  languages: () => ReadonlySet<string>;
  setLanguages: (languages: readonly string[]) => void;
  /** Shows a drawn block as its source text, or draws it again. */
  setRaw: (key: string, raw: boolean) => void;
  isRaw: (key: string) => boolean;
  /** Where the block last switched to its source starts, once. */
  takeRevealed: () => number | null;
  /** The key of the drawn-language block that starts at `pos`. */
  keyAt: (pos: number) => string | null;
  /** Bumps whenever the languages or a block's raw state change. */
  viewVersion: () => number;
  onViewChange: (listener: Listener) => () => void;
  setSources: (sources: readonly CodeBlockSource[]) => void;
  attach: (key: string, element: HTMLElement) => void;
  detach: (key: string, element: HTMLElement) => void;
  widgets: () => readonly CodeBlockWidget[];
  subscribe: (listener: Listener) => () => void;
};

function sameSources(
  a: ReadonlyMap<string, CodeBlockSource>,
  b: readonly CodeBlockSource[],
): boolean {
  if (a.size !== b.length) return false;
  return b.every((source) => {
    const current = a.get(source.key);
    return (
      current?.code === source.code && current.language === source.language
    );
  });
}

export function createCodeBlockRegistry(): CodeBlockRegistry {
  let languages: ReadonlySet<string> = new Set();
  let sources = new Map<string, CodeBlockSource>();
  let keyByPos = new Map<number, string>();
  const raw = new Set<string>();
  let revealed: string | null = null;
  const elements = new Map<string, HTMLElement>();
  const viewListeners = new Set<Listener>();
  const widgetListeners = new Set<Listener>();
  let snapshot: readonly CodeBlockWidget[] = [];
  let version = 0;
  let queued = false;

  const listen = (listeners: Set<Listener>, listener: Listener) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  };

  const viewChanged = () => {
    version += 1;
    for (const listener of viewListeners) listener();
  };

  // ProseMirror reports widgets while it applies a transaction; React hears
  // about them once the editor is done.
  const publish = () => {
    if (queued) return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      snapshot = [...sources.values()].flatMap(({ key, language, code }) => {
        const element = elements.get(key);
        return element ? [{ key, language, code, element }] : [];
      });
      for (const listener of widgetListeners) listener();
    });
  };

  return {
    languages: () => languages,
    setLanguages: (next) => {
      const normalized = new Set(
        next.map((language) => language.toLowerCase()),
      );
      if (
        normalized.size === languages.size &&
        [...normalized].every((language) => languages.has(language))
      ) {
        return;
      }
      languages = normalized;
      viewChanged();
    },
    setRaw: (key, value) => {
      if (raw.has(key) === value) return;
      if (value) raw.add(key);
      else raw.delete(key);
      // The preview stays mounted while its block shows the source, hidden,
      // so Render brings it back at once instead of drawing it again.
      const element = elements.get(key);
      if (element) element.hidden = value;
      revealed = value ? key : null;
      viewChanged();
    },
    isRaw: (key) => raw.has(key),
    takeRevealed: () => {
      const key = revealed;
      revealed = null;
      if (key === null) return null;
      for (const [pos, candidate] of keyByPos) {
        if (candidate === key) return pos;
      }
      return null;
    },
    keyAt: (pos) => keyByPos.get(pos) ?? null,
    viewVersion: () => version,
    onViewChange: (listener) => listen(viewListeners, listener),
    setSources: (next) => {
      keyByPos = new Map(next.map((source) => [source.pos, source.key]));
      if (sameSources(sources, next)) return;
      sources = new Map(next.map((source) => [source.key, source]));
      publish();
    },
    attach: (key, element) => {
      element.hidden = raw.has(key);
      elements.set(key, element);
      publish();
    },
    detach: (key, element) => {
      if (elements.get(key) !== element) return;
      elements.delete(key);
      publish();
    },
    widgets: () => snapshot,
    subscribe: (listener) => listen(widgetListeners, listener),
  };
}

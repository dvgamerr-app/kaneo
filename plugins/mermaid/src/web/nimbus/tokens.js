// Copied from nimbus-markdown content/mermaid.js: the diagram-design style guide tokens and the custom
// properties an Ondine svg reads, see https://ondine.sh/docs/guides/theming

// diagram-design style guide tokens
export const tokens = {
  light: {
    paper: "#f5f5f5",
    paper2: "#ececec",
    node: "#ffffff",
    ink: "#2d3142",
    muted: "#4f5d75",
    soft: "#7a8399",
    rule: "rgba(45,49,66,0.12)",
    ruleSolid: "#bfc0c0",
    accent: "#eb6c36",
    accentTint: "rgba(235,108,54,0.08)",
    link: "#2e5aa8",
    accentText: "#bf4520",
    danger: "#c0401f",
    dark: false,
    // links out of the focused node, links into it, and the lift under a floating control
    flowOut: "#eb6c36",
    flowIn: "#2e5aa8",
    shadow: "rgba(45,49,66,0.14)",
    caption: "#5a6580",
    series: ["#7c8f6f", "#5e7a9b", "#b8915a", "#9c6b50", "#6e6479"],
    inkRgb: "45,49,66",
    accentRgb: "235,108,54",
    mutedRgb: "79,93,117",
    syn: {
      vis: "#9a6e3a",
      fn: "#dd4a68",
      type: "#dd4a68",
      keyword: "#07a",
      punct: "#999",
      constant: "#905",
    },
  },
  dark: {
    paper: "#020202",
    paper2: "#0f0f0f",
    node: "#0f0f0f",
    ink: "#f5f5f5",
    muted: "#dedede",
    soft: "#a3a3a3",
    rule: "rgba(245,245,245,0.12)",
    ruleSolid: "#404040",
    accent: "#79b1f9",
    accentTint: "rgba(121,177,249,0.10)",
    link: "#dcaf61",
    accentText: "#a8cdfc",
    danger: "#f07f77",
    dark: true,
    flowOut: "#79b1f9",
    flowIn: "#dcaf61",
    shadow: "rgba(0,0,0,0.6)",
    caption: "#a3a3a3",
    series: ["#69ba7c", "#79b1f9", "#dcaf61", "#f07f77", "#a3a3a3"],
    inkRgb: "245,245,245",
    accentRgb: "121,177,249",
    mutedRgb: "222,222,222",
    syn: {
      vis: "#f8f8f2",
      fn: "#e6db74",
      type: "#e6db74",
      keyword: "#66d9ef",
      punct: "#f8f8f2",
      constant: "#f92672",
    },
  },
};

export const sans =
  "'Geist', 'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif";
export const mono =
  "'Geist Mono', ui-monospace, 'SFMono-Regular', Consolas, monospace";

// the custom properties of an Ondine svg, see https://ondine.sh/docs/guides/theming
export const ondineVars = (t) => ({
  "--ondine-bg": t.paper,
  "--ondine-fg": t.ink,
  "--ondine-muted": t.muted,
  "--ondine-line": t.muted,
  "--ondine-surface": t.node,
  "--ondine-surface-alt": t.paper2,
  "--ondine-border": t.ink,
  "--ondine-accent": t.accent,
  "--ondine-critical": t.danger,
  "--ondine-stroke": "1px",
  "--ondine-radius": "6px",
  "--ondine-font": sans,
  // the design skin in content/index.css reads the rest of the tokens from here
  "--mmd-mono": mono,
  "--mmd-soft": t.soft,
  "--mmd-paper2": t.paper2,
  "--mmd-rule": t.ruleSolid,
  "--mmd-ink-rgb": t.inkRgb,
  "--mmd-accent-tint": t.accentTint,
  "--mmd-accent": t.accent,
  "--mmd-accent-rgb": t.accentRgb,
  "--mmd-accent-text": t.accentText,
  "--mmd-link": t.link,
  "--mmd-danger": t.danger,
  "--mmd-flow-out": t.flowOut,
  "--mmd-flow-in": t.flowIn,
  "--mmd-ink": t.ink,
  "--mmd-muted": t.muted,
  "--mmd-node": t.node,
  "--mmd-caption": t.caption,
  "--mmd-shadow": t.shadow,
  ...Object.keys(t.syn).reduce(
    (all, key) => ((all[`--mmd-syn-${key}`] = t.syn[key]), all),
    {},
  ),
  ...[t.accent, ...t.series, t.muted, t.soft].reduce(
    (all, color, i) => ((all[`--ondine-series-${i + 1}`] = color), all),
    {},
  ),
});

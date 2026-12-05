// Mirrors apps/api/src/wiki/wiki-icon.ts, which validates stored values.
export const wikiIconColors = [
  "gray",
  "brown",
  "orange",
  "yellow",
  "green",
  "blue",
  "purple",
  "pink",
  "red",
] as const;

export type WikiIconColor = (typeof wikiIconColors)[number];

export type ParsedWikiIcon =
  | { kind: "emoji"; emoji: string }
  | { kind: "lucide"; name: string; color: WikiIconColor };

export const wikiIconColorClass: Record<WikiIconColor, string> = {
  gray: "text-muted-foreground",
  brown: "text-amber-800 dark:text-amber-600",
  orange: "text-orange-500",
  yellow: "text-yellow-500",
  green: "text-emerald-500",
  blue: "text-sky-500",
  purple: "text-violet-500",
  pink: "text-pink-500",
  red: "text-red-500",
};

export function parseWikiIcon(value: string | null): ParsedWikiIcon | null {
  if (!value) return null;
  if (!value.startsWith("lucide:")) return { kind: "emoji", emoji: value };
  const [, name, color] = value.split(":");
  if (!name) return null;
  return {
    kind: "lucide",
    name,
    color: wikiIconColors.includes(color as WikiIconColor)
      ? (color as WikiIconColor)
      : "gray",
  };
}

export function lucideIconValue(name: string, color: WikiIconColor) {
  return `lucide:${name}:${color}`;
}

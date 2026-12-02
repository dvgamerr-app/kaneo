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

// Built at runtime: the `v` flag needs ES2024, newer than the API's TS target.
const emoji = new RegExp("^\\p{RGI_Emoji}$", "v");
const lucide = new RegExp(
  `^lucide:[a-z0-9]+(?:-[a-z0-9]+)*:(?:${wikiIconColors.join("|")})$`,
);

// A page icon is one emoji, or a Lucide icon name with a palette color.
export function isWikiIcon(value: string) {
  return emoji.test(value) || lucide.test(value);
}

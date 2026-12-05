import { describe, expect, it } from "vite-plus/test";
import { lucideIconValue, parseWikiIcon } from "./wiki-icon-value";
import { wikiIconSet } from "./wiki-icon-set";

describe("wiki icon values", () => {
  it("reads emoji and Lucide icons", () => {
    expect(parseWikiIcon(null)).toBeNull();
    expect(parseWikiIcon("🚀")).toEqual({ kind: "emoji", emoji: "🚀" });
    expect(parseWikiIcon("lucide:book-open:blue")).toEqual({
      kind: "lucide",
      name: "book-open",
      color: "blue",
    });
  });

  it("round-trips a Lucide value", () => {
    expect(parseWikiIcon(lucideIconValue("rocket", "red"))).toEqual({
      kind: "lucide",
      name: "rocket",
      color: "red",
    });
  });

  it("keeps every curated icon name in the format the API accepts", () => {
    for (const name of Object.keys(wikiIconSet))
      expect(name).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  });
});

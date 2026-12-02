import { describe, expect, it } from "vite-plus/test";
import {
  addWikiTag,
  cleanWikiTag,
  wikiTagColor,
  wikiTagColorCount,
  wikiTagSuggestions,
} from "./wiki-tags";

describe("wiki tags", () => {
  it("adds a trimmed tag once, ignoring case", () => {
    expect(addWikiTag(["React"], "  Docs ")).toEqual(["React", "Docs"]);
    expect(addWikiTag(["React"], "react")).toEqual(["React"]);
    expect(addWikiTag(["React"], "   ")).toEqual(["React"]);
  });

  it("keeps tags within the API limits", () => {
    expect(cleanWikiTag("a,b")).toBe("a b");
    expect(cleanWikiTag("x".repeat(50))).toHaveLength(36);
    const full = Array.from({ length: 16 }, (_, index) => `t${index}`);
    expect(addWikiTag(full, "extra")).toBe(full);
  });

  it("gives a tag the same color regardless of case", () => {
    expect(wikiTagColor("Codebase")).toBe(wikiTagColor("codebase"));
    for (const tag of ["a", "React", "ภาษาไทย", "🚀"]) {
      expect(wikiTagColor(tag)).toBeGreaterThanOrEqual(0);
      expect(wikiTagColor(tag)).toBeLessThan(wikiTagColorCount);
    }
  });

  it("suggests workspace tags by use", () => {
    expect(
      wikiTagSuggestions([
        { tags: ["Docs", "React"] },
        { tags: ["react"] },
        { tags: [] },
      ]),
    ).toEqual(["React", "Docs"]);
  });
});

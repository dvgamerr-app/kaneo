import { describe, expect, it } from "vite-plus/test";
import { isWikiIcon } from "./wiki-icon";

describe("isWikiIcon", () => {
  it.each([
    "📄",
    "🛠️",
    "👩🏽‍💻",
    "🇹🇭",
    "lucide:book-open:blue",
    "lucide:a11y:gray",
  ])("accepts %s", (value) => expect(isWikiIcon(value)).toBe(true));

  it.each([
    "",
    "a",
    "📄📄",
    "📄 ",
    "lucide:book-open",
    "lucide:Book:blue",
    "lucide:book-open:teal",
    "lucide:../x:blue",
    "<svg>",
  ])("rejects %j", (value) => expect(isWikiIcon(value)).toBe(false));
});

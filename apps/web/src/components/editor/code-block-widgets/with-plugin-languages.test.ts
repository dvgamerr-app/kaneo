import { describe, expect, it } from "vite-plus/test";
import { withPluginLanguages } from "./with-plugin-languages";

describe("withPluginLanguages", () => {
  it("adds the plugin languages the list does not have", () => {
    expect(
      withPluginLanguages(
        [{ value: "mermaid", label: "Mermaid" }],
        new Set(["mermaid", "dbml"]),
      ),
    ).toEqual([
      { value: "mermaid", label: "Mermaid" },
      { value: "dbml", label: "DBML" },
    ]);
  });
});

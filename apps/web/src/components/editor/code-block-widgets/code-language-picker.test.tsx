import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vite-plus/test";
import { CodeLanguagePicker } from "./code-language-picker";

vi.mock("react-i18next", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-i18next")>()),
  useTranslation: () => ({ t: (key: string) => key }),
}));

const languages = [
  { value: "javascript", label: "JavaScript" },
  { value: "mermaid", label: "Mermaid" },
  { value: "markdown", label: "Markdown" },
];

function Picker({ onChange }: { onChange: (language: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <CodeLanguagePicker
      value="javascript"
      languages={languages}
      autoDetectLabel="Auto detect"
      open={open}
      onOpenChange={setOpen}
      onChange={onChange}
    />
  );
}

describe("CodeLanguagePicker", () => {
  it("turns into a search box that filters the languages", async () => {
    const onChange = vi.fn();
    render(<Picker onChange={onChange} />);

    fireEvent.click(screen.getByRole("button", { name: /JavaScript/ }));
    const search = screen.getByLabelText(
      "common:editor.codeBlock.searchLanguage",
    );
    expect(document.activeElement).toBe(search);

    fireEvent.change(search, { target: { value: "mer" } });
    const option = await screen.findByRole("option", { name: "Mermaid" });
    expect(screen.queryByRole("option", { name: "JavaScript" })).toBeNull();

    fireEvent.click(option);
    expect(onChange).toHaveBeenCalledWith("mermaid");
  });

  it("shows a language it does not list by its name", () => {
    render(
      <CodeLanguagePicker
        value="zig"
        languages={languages}
        autoDetectLabel="Auto detect"
        open={false}
        onOpenChange={() => {}}
        onChange={() => {}}
      />,
    );
    expect(screen.getByRole("button", { name: /zig/ })).toBeTruthy();
  });
});

import { Check, ChevronDown } from "lucide-react";
import { type KeyboardEvent, useId, useState } from "react";
import { useTranslation } from "react-i18next";

export type CodeLanguageOption = { value: string; label: string };

type CodeLanguagePickerProps = {
  /** The block's language, or `auto` for none. */
  value: string;
  languages: readonly CodeLanguageOption[];
  autoDetectLabel: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChange: (language: string) => void;
};

/**
 * The language of a code block: a button that turns into a search box. The list
 * sits inside the code block toolbar rather than in a portal, so a sheet or
 * dialog around the editor cannot cover it.
 */
export function CodeLanguagePicker({
  value,
  languages,
  autoDetectLabel,
  open,
  onOpenChange,
  onChange,
}: CodeLanguagePickerProps) {
  const { t } = useTranslation();
  const listId = useId();
  const [query, setQuery] = useState("");
  const [highlighted, setHighlighted] = useState(0);
  const options: CodeLanguageOption[] = [
    { value: "auto", label: autoDetectLabel },
    ...languages,
  ];
  const selected = options.find((option) => option.value === value) ?? {
    value,
    label: value,
  };

  if (!open) {
    return (
      <button
        type="button"
        className="kaneo-codeblock-language-trigger"
        aria-haspopup="listbox"
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => {
          setQuery("");
          setHighlighted(0);
          onOpenChange(true);
        }}
      >
        <span className="truncate">{selected.label}</span>
        <ChevronDown className="size-3.5 opacity-70" />
      </button>
    );
  }

  const needle = query.trim().toLowerCase();
  const matches = options.filter(
    (option) =>
      !needle ||
      option.label.toLowerCase().includes(needle) ||
      option.value.includes(needle),
  );
  const active = Math.min(highlighted, Math.max(matches.length - 1, 0));
  const choose = (option: CodeLanguageOption | undefined) => {
    if (option) onChange(option.value);
    onOpenChange(false);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setHighlighted(
        (active + step + matches.length) % Math.max(matches.length, 1),
      );
    } else if (event.key === "Enter") {
      event.preventDefault();
      choose(matches[active]);
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onOpenChange(false);
    }
  };

  return (
    <div className="kaneo-codeblock-language-picker">
      <input
        // The search box only exists once someone opens the picker.
        // oxlint-disable-next-line jsx-a11y/no-autofocus
        autoFocus
        role="combobox"
        aria-expanded
        aria-controls={listId}
        aria-activedescendant={
          matches[active] ? `${listId}-${matches[active].value}` : undefined
        }
        aria-label={t("common:editor.codeBlock.searchLanguage")}
        placeholder={selected.label}
        className="kaneo-codeblock-language-trigger kaneo-codeblock-language-search"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setHighlighted(0);
        }}
        onKeyDown={onKeyDown}
        onBlur={() => onOpenChange(false)}
      />
      <div id={listId} role="listbox" className="kaneo-codeblock-language-list">
        {matches.length === 0 && (
          <div className="kaneo-codeblock-language-empty">
            {t("common:editor.codeBlock.noLanguage")}
          </div>
        )}
        {matches.map((option, index) => (
          <div
            key={option.value}
            id={`${listId}-${option.value}`}
            role="option"
            aria-selected={option.value === selected.value}
            data-highlighted={index === active ? "" : undefined}
            className="kaneo-codeblock-language-option"
            // Keeps focus in the search box, so blur does not close the list first.
            onMouseDown={(event) => event.preventDefault()}
            onMouseEnter={() => setHighlighted(index)}
            onClick={() => choose(option)}
            // Arrow keys move through the list from the search box; an option
            // that does get focus still picks with Enter.
            tabIndex={-1}
            onKeyDown={(event) => {
              if (event.key === "Enter") choose(option);
            }}
          >
            <span className="truncate">{option.label}</span>
            {option.value === selected.value && <Check className="size-3.5" />}
          </div>
        ))}
      </div>
    </div>
  );
}

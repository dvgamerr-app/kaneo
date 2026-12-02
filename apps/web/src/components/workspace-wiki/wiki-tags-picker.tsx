import { Plus, X } from "lucide-react";
import { type ReactElement, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/cn";
import {
  addWikiTag,
  cleanWikiTag,
  maxWikiTags,
  wikiTagColor,
} from "./wiki-tags";

const row =
  "flex h-8 w-full min-w-0 items-center gap-2 rounded-md px-2 text-start text-[13px] hover:bg-accent focus-visible:bg-accent focus-visible:outline-none";

// Muted chip colors that keep readable contrast in light and dark themes.
const tagColors = [
  "bg-sky-100 text-sky-900 dark:bg-sky-900/70 dark:text-sky-100",
  "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/70 dark:text-emerald-100",
  "bg-amber-100 text-amber-900 dark:bg-amber-900/70 dark:text-amber-100",
  "bg-orange-100 text-orange-900 dark:bg-orange-900/70 dark:text-orange-100",
  "bg-rose-100 text-rose-900 dark:bg-rose-900/70 dark:text-rose-100",
  "bg-violet-100 text-violet-900 dark:bg-violet-900/70 dark:text-violet-100",
  "bg-pink-100 text-pink-900 dark:bg-pink-900/70 dark:text-pink-100",
  "bg-stone-200 text-stone-800 dark:bg-stone-700 dark:text-stone-100",
];

export function tagColorClass(tag: string) {
  return tagColors[wikiTagColor(tag)] ?? tagColors[0];
}

export function WikiTag({ tag }: { tag: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 max-w-full items-center truncate rounded px-1.5 text-sm",
        tagColorClass(tag),
      )}
    >
      {tag}
    </span>
  );
}

export function WikiTagsPicker({
  tags,
  suggestions,
  onChange,
  trigger,
}: {
  tags: string[];
  suggestions: string[];
  onChange: (tags: string[]) => void;
  trigger: ReactElement;
}) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const needle = cleanWikiTag(query).toLowerCase();
  const chosen = new Set(tags.map((tag) => tag.toLowerCase()));
  const options = suggestions.filter(
    (tag) =>
      !chosen.has(tag.toLowerCase()) && tag.toLowerCase().includes(needle),
  );
  const canCreate =
    needle &&
    !chosen.has(needle) &&
    !suggestions.some((tag) => tag.toLowerCase() === needle);
  const full = tags.length >= maxWikiTags;
  const add = (text: string) => {
    const next = addWikiTag(tags, text);
    if (next !== tags) onChange(next);
    setQuery("");
  };

  return (
    <Popover onOpenChange={(open) => !open && setQuery("")}>
      <PopoverTrigger render={trigger} />
      <PopoverContent align="start" className="w-72 p-0">
        <div className="flex flex-wrap items-center gap-1 border-b border-border p-2">
          {tags.map((tag) => (
            <span
              key={tag}
              className={cn(
                "inline-flex h-6 max-w-full items-center gap-0.5 rounded ps-1.5 text-sm",
                tagColorClass(tag),
              )}
            >
              <span className="truncate">{tag}</span>
              <button
                type="button"
                aria-label={t("common:wiki.removeTag", { tag })}
                className="inline-flex size-5 items-center justify-center rounded opacity-60 hover:bg-black/10 hover:opacity-100 dark:hover:bg-white/10"
                onClick={() => onChange(tags.filter((entry) => entry !== tag))}
              >
                <X aria-hidden="true" className="size-3" />
              </button>
            </span>
          ))}
          <input
            autoFocus
            aria-label={t("common:wiki.searchTags")}
            placeholder={tags.length ? "" : t("common:wiki.searchTags")}
            disabled={full}
            className="h-6 min-w-16 flex-1 bg-transparent px-1 text-[13px] outline-none placeholder:text-muted-foreground"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && needle) {
                event.preventDefault();
                add(
                  suggestions.find((tag) => tag.toLowerCase() === needle) ??
                    query,
                );
              }
              if (event.key === "Backspace" && !query && tags.length)
                onChange(tags.slice(0, -1));
            }}
          />
        </div>
        <div className="max-h-64 overflow-y-auto p-1">
          {full ? (
            <p className="px-2 py-1.5 text-[13px] text-muted-foreground">
              {t("common:wiki.tagLimit")}
            </p>
          ) : (
            <>
              <p className="px-2 pt-1 pb-1.5 text-xs text-muted-foreground">
                {t("common:wiki.selectOrCreateTag")}
              </p>
              <ul>
                {options.map((tag) => (
                  <li key={tag}>
                    <button
                      type="button"
                      className={row}
                      onClick={() => add(tag)}
                    >
                      <WikiTag tag={tag} />
                    </button>
                  </li>
                ))}
                {canCreate && (
                  <li>
                    <button
                      type="button"
                      className={row}
                      onClick={() => add(query)}
                    >
                      <Plus
                        aria-hidden="true"
                        className="size-4 text-muted-foreground"
                      />
                      <span className="text-muted-foreground">
                        {t("common:wiki.createTag")}
                      </span>
                      <WikiTag tag={cleanWikiTag(query)} />
                    </button>
                  </li>
                )}
              </ul>
              {!options.length && !canCreate && (
                <p className="px-2 pb-2 text-[13px] text-muted-foreground">
                  {t("common:wiki.noTagOptions")}
                </p>
              )}
            </>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

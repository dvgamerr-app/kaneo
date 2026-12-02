import { useQuery } from "@tanstack/react-query";
import { Search, Shuffle } from "lucide-react";
import { type ReactElement, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@/components/ui/tabs";
import { cn } from "@/lib/cn";
import { wikiEmojiOptions } from "./wiki-emoji-data";
import { wikiIconSet } from "./wiki-icon-set";
import {
  lucideIconValue,
  parseWikiIcon,
  type WikiIconColor,
  wikiIconColorClass,
  wikiIconColors,
} from "./wiki-icon-value";

const iconNames = Object.keys(wikiIconSet);
const cell =
  "inline-flex size-8 items-center justify-center rounded-md hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring";

export function WikiIconPicker({
  value,
  onChange,
  trigger,
}: {
  value: string | null;
  onChange: (icon: string | null) => void;
  trigger: ReactElement;
}) {
  const { t } = useTranslation();
  const current = parseWikiIcon(value);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"emoji" | "icons">(
    current?.kind === "lucide" ? "icons" : "emoji",
  );
  const [filter, setFilter] = useState("");
  const [color, setColor] = useState<WikiIconColor>(
    current?.kind === "lucide" ? current.color : "gray",
  );
  const [choosingColor, setChoosingColor] = useState(false);
  const emojis = useQuery({ ...wikiEmojiOptions, enabled: open });
  const needle = filter.trim().toLowerCase();

  const pick = (icon: string | null) => {
    onChange(icon);
    setOpen(false);
  };
  const shuffle = () => {
    if (tab === "icons") {
      const name = iconNames[Math.floor(Math.random() * iconNames.length)];
      if (name) pick(lucideIconValue(name, color));
      return;
    }
    const all = emojis.data?.flatMap((group) => group.emojis) ?? [];
    const entry = all[Math.floor(Math.random() * all.length)];
    if (entry) pick(entry.emoji);
  };
  const emojiGroups = (emojis.data ?? [])
    .map((group) => ({
      ...group,
      emojis: needle
        ? group.emojis.filter((entry) => entry.search.includes(needle))
        : group.emojis,
    }))
    .filter((group) => group.emojis.length);
  const icons = iconNames.filter((name) =>
    name.replaceAll("-", " ").includes(needle),
  );

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          setFilter("");
          setChoosingColor(false);
        }
      }}
    >
      <PopoverTrigger render={trigger} />
      <PopoverContent align="start" className="w-[26rem] p-0">
        <Tabs
          value={tab}
          onValueChange={(next) => {
            setTab(next as "emoji" | "icons");
            setChoosingColor(false);
          }}
          className="gap-0"
        >
          <div className="flex items-center justify-between border-b border-border px-2 pt-1">
            <TabsList variant="underline" className="gap-1">
              <TabsTab value="emoji" className="grow-0 px-2 text-[13px]">
                {t("common:wiki.iconPicker.emoji")}
              </TabsTab>
              <TabsTab value="icons" className="grow-0 px-2 text-[13px]">
                {t("common:wiki.iconPicker.icons")}
              </TabsTab>
            </TabsList>
            {value && (
              <Button
                variant="ghost"
                size="sm"
                className="text-muted-foreground"
                onClick={() => pick(null)}
              >
                {t("common:wiki.iconPicker.remove")}
              </Button>
            )}
          </div>
          <div className="flex items-center gap-1.5 p-2">
            <label className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-md border border-input bg-background px-2 focus-within:ring-2 focus-within:ring-ring">
              <Search
                aria-hidden="true"
                className="size-4 shrink-0 text-muted-foreground"
              />
              <input
                autoFocus
                aria-label={t("common:wiki.iconPicker.filter")}
                placeholder={t("common:wiki.iconPicker.filter")}
                className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-muted-foreground"
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
              />
            </label>
            <Button
              variant="outline"
              size="icon-sm"
              aria-label={t("common:wiki.iconPicker.random")}
              title={t("common:wiki.iconPicker.random")}
              disabled={tab === "emoji" && !emojis.data}
              onClick={shuffle}
            >
              <Shuffle aria-hidden="true" />
            </Button>
            {tab === "icons" && (
              <Button
                variant="outline"
                size="icon-sm"
                aria-label={t("common:wiki.iconPicker.color")}
                aria-expanded={choosingColor}
                onClick={() => setChoosingColor(!choosingColor)}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "size-3.5 rounded-full bg-current",
                    wikiIconColorClass[color],
                  )}
                />
              </Button>
            )}
          </div>
          {tab === "icons" && choosingColor && (
            <div
              role="radiogroup"
              aria-label={t("common:wiki.iconPicker.color")}
              className="flex flex-wrap gap-1 px-2 pb-2"
            >
              {wikiIconColors.map((option) => (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={option === color}
                  aria-label={t(`common:wiki.iconPicker.colors.${option}`)}
                  title={t(`common:wiki.iconPicker.colors.${option}`)}
                  className={cn(
                    cell,
                    "size-7",
                    option === color && "bg-accent",
                  )}
                  onClick={() => {
                    setColor(option);
                    setChoosingColor(false);
                  }}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "size-4 rounded-full bg-current",
                      wikiIconColorClass[option],
                    )}
                  />
                </button>
              ))}
            </div>
          )}
          <TabsPanel value="emoji" className="h-72 overflow-y-auto px-2 pb-2">
            {emojis.isPending ? (
              <p role="status" className="p-2 text-xs text-muted-foreground">
                {t("common:wiki.loading")}
              </p>
            ) : emojis.isError ? (
              <p role="alert" className="p-2 text-xs text-muted-foreground">
                {t("common:wiki.loadError")}
              </p>
            ) : !emojiGroups.length ? (
              <p className="p-2 text-xs text-muted-foreground">
                {t("common:wiki.iconPicker.noResults")}
              </p>
            ) : (
              emojiGroups.map((group) => (
                <section key={group.key} aria-label={group.label}>
                  <h3 className="px-1 pt-2 pb-1 text-xs font-medium text-muted-foreground capitalize">
                    {group.label}
                  </h3>
                  <div className="grid grid-cols-12">
                    {group.emojis.map((entry) => (
                      <button
                        key={entry.emoji}
                        type="button"
                        aria-label={entry.label}
                        title={entry.label}
                        className={cn(cell, "text-xl")}
                        onClick={() => pick(entry.emoji)}
                      >
                        {entry.emoji}
                      </button>
                    ))}
                  </div>
                </section>
              ))
            )}
          </TabsPanel>
          <TabsPanel value="icons" className="h-72 overflow-y-auto px-2 pb-2">
            {icons.length ? (
              <section aria-label={t("common:wiki.iconPicker.icons")}>
                <h3 className="px-1 pt-2 pb-1 text-xs font-medium text-muted-foreground">
                  {t("common:wiki.iconPicker.icons")}
                </h3>
                <div className="grid grid-cols-12">
                  {icons.map((name) => {
                    const Icon = wikiIconSet[name];
                    if (!Icon) return null;
                    const label = name.replaceAll("-", " ");
                    return (
                      <button
                        key={name}
                        type="button"
                        aria-label={label}
                        title={label}
                        className={cn(cell, wikiIconColorClass[color])}
                        onClick={() => pick(lucideIconValue(name, color))}
                      >
                        <Icon aria-hidden="true" className="size-5" />
                      </button>
                    );
                  })}
                </div>
              </section>
            ) : (
              <p className="p-2 text-xs text-muted-foreground">
                {t("common:wiki.iconPicker.noResults")}
              </p>
            )}
          </TabsPanel>
        </Tabs>
      </PopoverContent>
    </Popover>
  );
}

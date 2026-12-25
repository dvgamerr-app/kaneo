import { FileText, Folder } from "lucide-react";
import { createElement } from "react";
import { cn } from "@/lib/cn";
import { wikiIconSet } from "./wiki-icon-set";
import { parseWikiIcon, wikiIconColorClass } from "./wiki-icon-value";

export function WikiIcon({
  icon,
  kind,
  className,
}: {
  icon: string | null;
  kind: "page" | "folder";
  className?: string;
}) {
  const parsed = parseWikiIcon(icon);
  if (parsed?.kind === "emoji")
    return (
      <span
        aria-hidden="true"
        className={cn(
          "inline-flex shrink-0 items-center justify-center leading-none",
          className,
        )}
      >
        {parsed.emoji}
      </span>
    );
  // The API checks only the name's shape, so "constructor" can get here.
  const custom =
    parsed && Object.hasOwn(wikiIconSet, parsed.name)
      ? wikiIconSet[parsed.name]
      : undefined;
  // Icons come from a fixed module-level map, never created during render.
  return createElement(custom ?? (kind === "folder" ? Folder : FileText), {
    "aria-hidden": true,
    className: cn(
      "shrink-0",
      custom && parsed
        ? wikiIconColorClass[parsed.color]
        : "text-muted-foreground",
      className,
    ),
  });
}

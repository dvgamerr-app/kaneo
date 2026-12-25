import { GripVertical, MoreHorizontal } from "lucide-react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/menu";
import type {
  WorkspaceWikiEntry,
  WorkspaceWikiPage,
} from "@/fetchers/wiki/workspace";
import { useWikiChildrenSettings } from "./use-wiki-children-settings";
import {
  type ChildrenPlacement,
  type ChildrenSort,
  childrenPlacements,
  childrenSorts,
  sortChildren,
} from "./wiki-children-layout";
import { WorkspaceWikiRows } from "./workspace-wiki-rows";

const sortKeys = {
  manual: "sortManual",
  updated: "sortUpdated",
  title: "sortTitle",
} as const;

// The "Pages and folders" list of one page. Editors can rename it, change its
// sort order and move it around the content by dragging the grip.
export function WikiChildrenBlock({
  page,
  entries,
  canEdit,
  onDragStart,
  onDragEnd,
}: {
  page: WorkspaceWikiPage;
  entries: WorkspaceWikiEntry[];
  canEdit: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
}) {
  const { t } = useTranslation();
  const settings = useWikiChildrenSettings(page);
  const fallback = t("common:wiki.pagesAndFolders");
  const title = page.childrenLabel ?? fallback;
  const [draft, setDraft] = useState<string | null>(null);

  // Blur runs before the cleared draft renders, so Escape has to say so.
  const cancelled = useRef(false);

  const commitLabel = () => {
    const next = (draft ?? title).trim();
    setDraft(null);
    if (cancelled.current || next === title) return;
    settings.mutate({ childrenLabel: next === fallback ? null : next });
  };

  return (
    <section className="min-w-0">
      <header className="flex h-8 items-center gap-1 border-b border-border pb-1">
        {canEdit && (
          <span
            draggable
            role="button"
            tabIndex={-1}
            aria-label={t("common:wiki.children.move")}
            title={t("common:wiki.children.move")}
            className="-ml-1 cursor-grab rounded p-0.5 text-muted-foreground hover:bg-accent active:cursor-grabbing"
            onDragStart={(event) => {
              event.dataTransfer.effectAllowed = "move";
              event.dataTransfer.setData("text/plain", "wiki-children");
              onDragStart();
            }}
            onDragEnd={onDragEnd}
          >
            <GripVertical aria-hidden="true" className="size-4" />
          </span>
        )}
        {canEdit ? (
          <input
            aria-label={t("common:wiki.children.label")}
            maxLength={80}
            className="min-w-0 flex-1 rounded bg-transparent px-1 text-sm font-semibold hover:bg-accent focus:bg-accent focus:outline-none"
            value={draft ?? title}
            onFocus={() => {
              cancelled.current = false;
            }}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={commitLabel}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur();
              if (event.key === "Escape") {
                cancelled.current = true;
                event.currentTarget.blur();
              }
            }}
          />
        ) : (
          <h2 className="min-w-0 flex-1 text-sm font-semibold">{title}</h2>
        )}
        {canEdit && (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("common:wiki.children.options")}
                />
              }
            >
              <MoreHorizontal aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuGroup>
                <DropdownMenuLabel>
                  {t("common:wiki.children.sort")}
                </DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={page.childrenSort}
                  onValueChange={(value) =>
                    settings.mutate({ childrenSort: value as ChildrenSort })
                  }
                >
                  {childrenSorts.map((sort) => (
                    <DropdownMenuRadioItem key={sort} value={sort}>
                      {t(`common:wiki.children.${sortKeys[sort]}`)}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuLabel>
                  {t("common:wiki.children.position")}
                </DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={page.childrenPlacement}
                  onValueChange={(value) =>
                    settings.mutate({
                      childrenPlacement: value as ChildrenPlacement,
                    })
                  }
                >
                  {childrenPlacements.map((placement) => (
                    <DropdownMenuRadioItem key={placement} value={placement}>
                      {t(`common:wiki.children.${placement}`)}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </header>
      <WorkspaceWikiRows
        workspaceId={page.workspaceId}
        pages={sortChildren(entries, page.childrenSort)}
      />
    </section>
  );
}

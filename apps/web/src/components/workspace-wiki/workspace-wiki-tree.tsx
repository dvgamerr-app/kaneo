import { Link } from "@tanstack/react-router";
import { ChevronDown, ChevronRight } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import type { WorkspaceWikiEntry } from "@/fetchers/wiki/workspace";
import { cn } from "@/lib/cn";
import { type DropZone, dropZone, moveTarget } from "./wiki-drop";
import { WikiIcon } from "./wiki-icon";
import { wikiPageLink } from "./workspace-wiki-data";

export const wikiDragType = "application/x-kaneo-wiki-page";

// dataTransfer data is unreadable during dragover, so remember what is dragged.
let draggedId: string | null = null;

type TreeContext = {
  workspaceId: string;
  selectedId?: string;
  childrenByParent: Map<string | null, WorkspaceWikiEntry[]>;
  onNavigate: () => void;
  onMove?: (
    pageId: string,
    parentId: string | null,
    beforeId: string | null,
  ) => void;
};

export function WorkspaceWikiTree({
  pages,
  workspaceId,
  selectedId,
  onNavigate,
  onMove,
}: {
  pages: WorkspaceWikiEntry[];
  workspaceId: string;
  selectedId?: string;
  onNavigate: () => void;
  onMove?: TreeContext["onMove"];
}) {
  const childrenByParent = new Map<string | null, WorkspaceWikiEntry[]>();
  for (const page of pages) {
    const children = childrenByParent.get(page.parentId) ?? [];
    children.push(page);
    childrenByParent.set(page.parentId, children);
  }
  const context = {
    workspaceId,
    selectedId,
    childrenByParent,
    onNavigate,
    onMove,
  };
  return (
    <ul className="space-y-0.5">
      {childrenByParent.get(null)?.map((page) => (
        <WikiTreeRow key={page.id} page={page} context={context} />
      ))}
    </ul>
  );
}

function WikiTreeRow({
  page,
  context,
}: {
  page: WorkspaceWikiEntry;
  context: TreeContext;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(true);
  const [drop, setDrop] = useState<DropZone | null>(null);
  const childListId = useId();
  useEffect(() => {
    if (!drop) return;
    const reset = () => setDrop(null);
    window.addEventListener("dragend", reset);
    window.addEventListener("drop", reset);
    return () => {
      window.removeEventListener("dragend", reset);
      window.removeEventListener("drop", reset);
    };
  }, [drop]);
  const children = context.childrenByParent.get(page.id) ?? [];
  return (
    <li className="min-w-0">
      <div
        data-wiki-row
        // Dragging the anchor itself makes Chrome offer Split View for the URL.
        draggable={!!context.onMove}
        onDragStart={
          context.onMove
            ? (event) => {
                draggedId = page.id;
                event.dataTransfer.setData(wikiDragType, page.id);
                event.dataTransfer.effectAllowed = "move";
              }
            : undefined
        }
        onDragEnd={() => {
          draggedId = null;
        }}
        className={cn(
          "group/wiki-row relative flex min-w-0 items-center gap-0.5 rounded-md",
          drop === "inside" && "ring-1 ring-inset ring-ring",
        )}
        onDragOver={
          context.onMove
            ? (event) => {
                if (!event.dataTransfer.types.includes(wikiDragType)) return;
                event.preventDefault();
                event.stopPropagation();
                event.dataTransfer.dropEffect = "move";
                if (draggedId === page.id) return setDrop(null);
                const box = event.currentTarget.getBoundingClientRect();
                setDrop(dropZone(event.clientY - box.top, box.height));
              }
            : undefined
        }
        onDragLeave={(event) => {
          if (
            !(event.relatedTarget instanceof Node) ||
            !event.currentTarget.contains(event.relatedTarget)
          )
            setDrop(null);
        }}
        onDrop={
          context.onMove
            ? (event) => {
                const source = event.dataTransfer.getData(wikiDragType);
                if (!source) return;
                event.preventDefault();
                event.stopPropagation();
                const zone = drop;
                setDrop(null);
                if (source === page.id || !zone) return;
                const target = moveTarget(
                  zone,
                  page,
                  context.childrenByParent.get(page.parentId) ?? [],
                  source,
                );
                context.onMove?.(source, target.parentId, target.beforeId);
                if (zone === "inside") setOpen(true);
              }
            : undefined
        }
      >
        {(drop === "before" || drop === "after") && (
          <span
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute inset-x-1 z-10 h-0.5 rounded-full bg-ring",
              drop === "before" ? "-top-px" : "-bottom-px",
            )}
          />
        )}
        {children.length ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="size-6 shrink-0"
            aria-label={t(
              open ? "common:wiki.collapsePage" : "common:wiki.expandPage",
              { title: page.title },
            )}
            aria-controls={childListId}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {open ? (
              <ChevronDown aria-hidden="true" />
            ) : (
              <ChevronRight aria-hidden="true" />
            )}
          </Button>
        ) : (
          <span className="size-6 shrink-0" />
        )}
        <Link
          {...wikiPageLink(context.workspaceId, page.id)}
          activeOptions={{ exact: true }}
          aria-current={context.selectedId === page.id ? "page" : undefined}
          onClick={context.onNavigate}
          draggable={false}
          className={cn(
            "flex min-h-7 min-w-0 flex-1 items-center gap-2 rounded-md px-1.5 text-sm text-sidebar-foreground hover:bg-sidebar-accent focus-visible:outline-2 focus-visible:outline-sidebar-ring",
            context.selectedId === page.id && "bg-sidebar-accent font-medium",
          )}
        >
          <WikiIcon icon={page.icon} kind={page.kind} className="size-4" />
          <span className="truncate">{page.title}</span>
        </Link>
      </div>
      {children.length > 0 && (
        <ul
          id={childListId}
          hidden={!open}
          className="ms-3 space-y-0.5 border-s border-sidebar-border ps-1"
        >
          {children.map((child) => (
            <WikiTreeRow key={child.id} page={child} context={context} />
          ))}
        </ul>
      )}
    </li>
  );
}

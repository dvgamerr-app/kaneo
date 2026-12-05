import { Link } from "@tanstack/react-router";
import { FileText, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import type { WikiPageSummary } from "@/fetchers/wiki";
import { cn } from "@/lib/cn";

import { projectWikiPath } from "./wiki-location";

export function WikiPageTree({
  workspaceId,
  projectId,
  selectedId,
  pages,
  canEdit,
  onCreate,
  creating,
}: {
  workspaceId: string;
  projectId: string;
  selectedId: string | undefined;
  pages: WikiPageSummary[];
  canEdit: boolean;
  onCreate: (parentId?: string) => void;
  creating: boolean;
}) {
  const { t } = useTranslation();
  const byParent = new Map<string | null, WikiPageSummary[]>();
  for (const page of pages) {
    const siblings = byParent.get(page.parentId) ?? [];
    siblings.push(page);
    byParent.set(page.parentId, siblings);
  }

  function renderChildren(parentId: string | null) {
    const children = byParent.get(parentId);
    if (!children?.length) return null;
    return (
      <ul
        className={cn(
          "space-y-0.5",
          parentId && "ms-3 border-s border-border ps-2",
        )}
      >
        {children.map((page) => (
          <li key={page.id}>
            <div className="flex min-w-0 items-center gap-0.5">
              <Link
                to={projectWikiPath}
                params={{ workspaceId, projectId }}
                search={{ page: page.id }}
                aria-current={selectedId === page.id ? "page" : undefined}
                className={cn(
                  "flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring",
                  selectedId === page.id && "bg-muted font-medium",
                )}
              >
                <FileText
                  aria-hidden="true"
                  className="size-4 shrink-0 text-muted-foreground"
                />
                <span className="min-w-0 break-words">{page.title}</span>
              </Link>
              {canEdit && (
                <Button
                  aria-label={t("common:wiki.addChildTo", {
                    title: page.title,
                  })}
                  title={t("common:wiki.addChild")}
                  variant="ghost"
                  size="icon-sm"
                  disabled={creating}
                  onClick={() => onCreate(page.id)}
                >
                  <Plus aria-hidden="true" />
                </Button>
              )}
            </div>
            {renderChildren(page.id)}
          </li>
        ))}
      </ul>
    );
  }

  return (
    <aside className="min-w-0 border-b border-border bg-muted/25 p-3 md:border-b-0 md:border-e">
      <div className="mb-2 flex items-center justify-between gap-2 px-2">
        <h2 className="text-sm font-medium">{t("common:wiki.pages")}</h2>
        {canEdit && (
          <Button
            variant="ghost"
            size="icon-sm"
            disabled={creating}
            onClick={() => onCreate()}
            title={t("common:wiki.newPage")}
            aria-label={t("common:wiki.newPage")}
          >
            <Plus aria-hidden="true" />
          </Button>
        )}
      </div>
      <nav
        aria-label={t("common:wiki.pages")}
        className="max-h-56 overflow-auto md:max-h-[calc(100dvh-11rem)]"
      >
        {renderChildren(null) ?? (
          <p className="px-2 py-1 text-sm text-muted-foreground">
            {t("common:wiki.noPages")}
          </p>
        )}
      </nav>
    </aside>
  );
}

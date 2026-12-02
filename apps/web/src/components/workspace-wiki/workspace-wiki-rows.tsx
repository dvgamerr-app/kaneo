import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { WorkspaceWikiEntry } from "@/fetchers/wiki/workspace";
import { WikiIcon } from "./wiki-icon";
import { wikiPageLink } from "./workspace-wiki-data";

export function WorkspaceWikiRows({
  workspaceId,
  pages,
}: {
  workspaceId: string;
  pages: WorkspaceWikiEntry[];
}) {
  const { t, i18n } = useTranslation();
  const date = new Intl.DateTimeFormat(i18n.language || "en", {
    month: "short",
    day: "numeric",
  });
  if (!pages.length)
    return (
      <p className="py-4 text-sm text-muted-foreground">
        {t("common:wiki.noPages")}
      </p>
    );
  return (
    <ul className="divide-y divide-border">
      {pages.map((page) => {
        return (
          <li key={page.id}>
            <Link
              {...wikiPageLink(workspaceId, page.id)}
              className="flex min-h-11 min-w-0 items-center gap-3 rounded-md px-2 py-2 text-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
            >
              <WikiIcon icon={page.icon} kind={page.kind} className="size-4" />
              <span className="min-w-0 flex-1 break-words">{page.title}</span>
              <time
                dateTime={page.updatedAt}
                className="shrink-0 text-xs text-muted-foreground"
              >
                {date.format(new Date(page.updatedAt))}
              </time>
              <ChevronRight
                aria-hidden="true"
                className="size-4 shrink-0 text-muted-foreground"
              />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

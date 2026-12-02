import { Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  useCreateWorkspaceWikiPage,
  useWorkspaceWiki,
  workspaceWikiPath,
} from "./workspace-wiki-data";
import { WorkspaceWikiRows } from "./workspace-wiki-rows";

export function HomeWiki({ workspaceId }: { workspaceId: string }) {
  const { t } = useTranslation();
  const { enabled, list } = useWorkspaceWiki(workspaceId);
  const create = useCreateWorkspaceWikiPage(workspaceId);

  if (!enabled || !list.data || list.isError) return null;

  return (
    <section>
      <header className="flex min-h-9 items-center justify-between gap-2 border-b border-border pb-2">
        <h2 className="text-sm font-semibold">
          <Link
            to={workspaceWikiPath}
            params={{ workspaceId }}
            className="hover:underline"
          >
            {t("common:wiki.title")}
          </Link>
        </h2>
        {list.data.canEdit && (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t("common:wiki.newPage")}
            disabled={create.isPending}
            onClick={() => create.mutate({ kind: "page" })}
          >
            <Plus aria-hidden="true" />
          </Button>
        )}
      </header>
      <WorkspaceWikiRows
        workspaceId={workspaceId}
        pages={list.data.pages
          .slice()
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
          .slice(0, 2)}
      />
    </section>
  );
}

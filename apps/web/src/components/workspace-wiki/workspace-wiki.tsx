import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  ChevronDown,
  ChevronRight,
  FileText,
  Folder,
  Plus,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import WorkspaceLayout from "@/components/common/workspace-layout";
import PageTitle from "@/components/page-title";
import { WikiDocument } from "@/components/project/wiki/wiki-document";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/menu";
import {
  saveWorkspaceWikiPage,
  uploadWorkspaceWikiImage,
} from "@/fetchers/wiki/workspace";
import { HttpError } from "@/lib/http-error";
import { WikiProperties } from "./wiki-properties";
import { WikiCover, WikiCoverImage } from "./wiki-cover";
import { WikiPresentationItems } from "./wiki-presentation-items";
import { wikiAncestors } from "./wiki-ancestors";
import { WikiChildrenSection } from "./wiki-children-section";
import { WorkspaceWikiActions } from "./workspace-wiki-actions";
import {
  useCreateWorkspaceWikiPage,
  useWorkspaceWiki,
  storeSavedWikiPage,
  workspaceWikiPageOptions,
  workspaceWikiPath,
  wikiPageLink,
} from "./workspace-wiki-data";
import { WorkspaceWikiRows } from "./workspace-wiki-rows";

export function WorkspaceWiki({
  workspaceId,
  pageId,
}: {
  workspaceId: string;
  pageId?: string;
}) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const [dirty, setDirty] = useState(false);
  const { enabled, settings, list } = useWorkspaceWiki(workspaceId);
  const create = useCreateWorkspaceWikiPage(workspaceId);
  const pageOptions = workspaceWikiPageOptions(workspaceId, pageId ?? "");
  const page = useQuery({ ...pageOptions, enabled: enabled && !!pageId });
  const tree = list.data?.pages ?? [];
  const chosen = page.data;
  const canEdit = list.data?.canEdit ?? false;
  const children = tree.filter((entry) => entry.parentId === (pageId ?? null));
  const error = settings.error ?? list.error ?? (pageId ? page.error : null);
  const disabled =
    (settings.isSuccess && !enabled) ||
    (error instanceof HttpError && error.code === "WIKI_DISABLED");
  const loading =
    settings.isPending || list.isPending || (!!pageId && page.isPending);
  const blocked =
    disabled ||
    (error instanceof HttpError && [403, 404].includes(error.status));
  const failed =
    blocked || (!!error && (!chosen || !!settings.error || !!list.error));
  // Losing the page must not take unsaved text with it.
  const keepDraft = dirty && !!chosen;
  const message = t(
    disabled
      ? "common:wiki.disabled"
      : error instanceof HttpError && error.status === 403
        ? "common:wiki.noAccess"
        : error instanceof HttpError && error.status === 404
          ? "common:wiki.pageMissing"
          : "common:wiki.loadError",
  );

  const newEntry = (parentId?: string) => (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button size="sm" disabled={create.isPending} />}
      >
        <Plus aria-hidden="true" />
        {t("common:wiki.new")}
        <ChevronDown aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem
          onClick={() => create.mutate({ kind: "page", parentId })}
        >
          <FileText aria-hidden="true" />
          {t("common:wiki.newPage")}
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => create.mutate({ kind: "folder", parentId })}
        >
          <Folder aria-hidden="true" />
          {t("common:wiki.newFolder")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <>
      <PageTitle title={chosen?.title ?? t("common:wiki.title")} />
      <WorkspaceLayout title={t("common:wiki.title")}>
        <div className="h-full overflow-y-auto">
          {failed && keepDraft && (
            <p
              role="alert"
              className="border-b border-border px-6 py-3 text-sm text-destructive"
            >
              {message}
            </p>
          )}
          {failed && !keepDraft ? (
            <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-3 p-6">
              <p role="status" className="text-sm text-muted-foreground">
                {message}
              </p>
              {!blocked && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    if (settings.error) void settings.refetch();
                    else if (list.error) void list.refetch();
                    else void page.refetch();
                  }}
                >
                  {t("common:wiki.retry")}
                </Button>
              )}
              {pageId && !disabled && (
                <Link
                  to={workspaceWikiPath}
                  params={{ workspaceId }}
                  className="text-sm underline"
                >
                  {t("common:wiki.title")}
                </Link>
              )}
            </div>
          ) : loading && !keepDraft ? (
            <p role="status" className="p-6 text-sm text-muted-foreground">
              {t("common:wiki.loading")}
            </p>
          ) : chosen ? (
            <>
              <WikiCoverImage page={chosen} canEdit={canEdit} />
              <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-12 sm:py-10 lg:px-20">
                <WikiDocument
                  key={chosen.id}
                  page={chosen}
                  canEdit={canEdit}
                  onDirtyChange={setDirty}
                  showBlockInsertButton
                  uploadImage={(file) =>
                    uploadWorkspaceWikiImage(workspaceId, chosen.id, file)
                  }
                  renderToolbar={(draft) => (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <nav
                        aria-label={t("common:wiki.title")}
                        className="flex min-w-0 flex-wrap items-center gap-1 text-xs text-muted-foreground"
                      >
                        {wikiAncestors(
                          chosen,
                          new Map(tree.map((entry) => [entry.id, entry])),
                        ).map((ancestor, index) => (
                          <span
                            key={ancestor.id}
                            className="inline-flex items-center gap-1"
                          >
                            {index > 0 && (
                              <ChevronRight
                                aria-hidden="true"
                                className="size-3"
                              />
                            )}
                            <Link
                              {...wikiPageLink(workspaceId, ancestor.id)}
                              className="break-all hover:underline"
                            >
                              {ancestor.title}
                            </Link>
                          </span>
                        ))}
                      </nav>
                      <div className="ml-auto flex items-center gap-2">
                        {canEdit && newEntry(chosen.id)}
                        <WorkspaceWikiActions
                          key={chosen.id}
                          workspaceId={workspaceId}
                          page={chosen}
                          pages={tree}
                          draft={draft}
                          canEdit={canEdit}
                          extraItems={<WikiPresentationItems page={chosen} />}
                        />
                      </div>
                    </div>
                  )}
                  renderHeader={(title) => (
                    <>
                      <WikiCover page={chosen} canEdit={canEdit} />
                      <WikiProperties
                        key={chosen.id}
                        page={chosen}
                        canEdit={canEdit}
                      >
                        {title}
                      </WikiProperties>
                    </>
                  )}
                  focusTitle={!chosen.content && chosen.revision === 1}
                  renderBody={(body) => (
                    <WikiChildrenSection
                      page={chosen}
                      entries={children}
                      canEdit={canEdit}
                    >
                      {body}
                    </WikiChildrenSection>
                  )}
                  className="max-w-none px-0 py-3 sm:px-0 sm:py-3"
                  save={async (draft) => {
                    const saved = await saveWorkspaceWikiPage(
                      workspaceId,
                      chosen.id,
                      draft,
                    );
                    await storeSavedWikiPage(client, saved);
                    return saved;
                  }}
                  reload={() => page.refetch({ throwOnError: true })}
                />
              </div>
            </>
          ) : (
            <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-10 sm:py-10">
              <header className="mb-8 flex items-center justify-between gap-3">
                <h1 className="text-3xl font-semibold tracking-tight">
                  {t("common:wiki.title")}
                </h1>
                {canEdit && newEntry()}
              </header>
              <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
                <section>
                  <h2 className="border-b border-border pb-2 text-sm font-semibold">
                    {t("common:wiki.pagesAndFolders")}
                  </h2>
                  <WorkspaceWikiRows
                    workspaceId={workspaceId}
                    pages={children}
                  />
                </section>
                <section>
                  <h2 className="border-b border-border pb-2 text-sm font-semibold">
                    {t("common:wiki.recent")}
                  </h2>
                  <WorkspaceWikiRows
                    workspaceId={workspaceId}
                    pages={tree
                      .slice()
                      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
                      .slice(0, 4)}
                  />
                </section>
              </div>
            </main>
          )}
        </div>
      </WorkspaceLayout>
    </>
  );
}

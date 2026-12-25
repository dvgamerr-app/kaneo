import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { createWikiPage, saveWikiPage } from "@/fetchers/wiki";
import { HttpError } from "@/lib/http-error";
import { ProjectWikiActions } from "./project-wiki-actions";
import { WikiDocument } from "./wiki-document";
import { WikiPageTree } from "./wiki-page-tree";
import {
  wikiPageOptions,
  wikiPagesOptions,
  wikiSettingsOptions,
} from "./wiki-queries";

export function ProjectWiki({
  workspaceId,
  projectId,
  pageId,
  openPage,
}: {
  workspaceId: string;
  projectId: string;
  pageId?: string;
  openPage: (pageId?: string, discardDraft?: boolean) => void;
}) {
  const { t } = useTranslation();
  const [newPageId, setNewPageId] = useState<string>();
  const [dirty, setDirty] = useState(false);
  const queryClient = useQueryClient();
  const settings = useQuery(wikiSettingsOptions(workspaceId));
  const enabled =
    settings.data?.instanceEnabled === true && settings.data.workspaceEnabled;
  const listOptions = wikiPagesOptions(workspaceId, projectId);
  const list = useQuery({ ...listOptions, enabled });
  const page = useQuery({
    ...wikiPageOptions(workspaceId, projectId, pageId ?? ""),
    enabled: enabled && Boolean(pageId),
  });
  const create = useMutation({
    mutationFn: (parentId?: string) =>
      createWikiPage(projectId, t("common:wiki.untitled"), parentId),
    onSuccess: (created) => {
      queryClient.setQueryData(
        wikiPageOptions(workspaceId, projectId, created.id).queryKey,
        created,
      );
      queryClient.invalidateQueries({ queryKey: listOptions.queryKey });
      setNewPageId(created.id);
      openPage(created.id);
    },
  });

  const unavailable = (error: unknown) =>
    error instanceof HttpError && error.code === "WIKI_DISABLED";
  const forbidden = (error: unknown) =>
    error instanceof HttpError && error.status === 403;
  const notFound = page.error instanceof HttpError && page.error.status === 404;
  const disabled =
    (settings.isSuccess && !enabled) ||
    unavailable(list.error) ||
    unavailable(page.error);
  const displayError = settings.error ?? list.error;
  const canEdit = list.data?.canEdit ?? false;

  return (
    <section
      className="relative min-h-full bg-background"
      aria-labelledby="project-wiki-title"
    >
      <header className="flex min-h-12 flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2">
        <h1
          id="project-wiki-title"
          className="flex items-center gap-2 text-sm font-semibold"
        >
          <BookOpen
            aria-hidden="true"
            className="size-4 text-muted-foreground"
          />
          {t("common:wiki.projectTitle")}
        </h1>
        {enabled && !displayError && canEdit && (
          <Button
            size="sm"
            disabled={create.isPending}
            onClick={() => create.mutate(undefined)}
          >
            <Plus aria-hidden="true" />
            {t("common:wiki.newPage")}
          </Button>
        )}
      </header>
      {create.isError && (
        <p
          role="alert"
          className="border-b border-border px-4 py-2 text-sm text-destructive"
        >
          {t("common:wiki.createError")}
        </p>
      )}
      {disabled ? (
        <p className="p-6 text-sm text-muted-foreground">
          {t("common:wiki.disabled")}
        </p>
      ) : displayError ? (
        <div className="flex flex-wrap items-center gap-2 p-6">
          <p role="alert" className="text-sm">
            {t(
              forbidden(displayError)
                ? "common:wiki.noAccess"
                : "common:wiki.loadError",
            )}
          </p>
          {!forbidden(displayError) && (
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                settings.error ? settings.refetch() : list.refetch()
              }
            >
              {t("common:wiki.retry")}
            </Button>
          )}
        </div>
      ) : settings.isPending || list.isPending ? (
        <p role="status" className="p-6 text-sm text-muted-foreground">
          {t("common:wiki.loading")}
        </p>
      ) : (
        <div className="grid min-h-[calc(100dvh-10rem)] content-start md:grid-cols-[14rem_minmax(0,1fr)] md:content-stretch">
          <WikiPageTree
            workspaceId={workspaceId}
            projectId={projectId}
            pages={list.data?.pages ?? []}
            selectedId={pageId}
            canEdit={canEdit}
            creating={create.isPending}
            onCreate={(id) => create.mutate(id)}
          />
          {pageId ? (
            page.isError &&
            !(dirty && page.data) &&
            (!page.data || forbidden(page.error) || notFound) ? (
              <div className="flex flex-wrap items-center gap-2 p-6">
                <p role="alert" className="text-sm">
                  {t(
                    notFound
                      ? "common:wiki.pageMissing"
                      : "common:wiki.loadError",
                  )}
                </p>
                {!notFound && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => page.refetch()}
                  >
                    {t("common:wiki.retry")}
                  </Button>
                )}
              </div>
            ) : page.data ? (
              <WikiDocument
                key={pageId}
                page={page.data}
                save={async (draft) => {
                  const saved = await saveWikiPage(projectId, pageId, draft);
                  queryClient.setQueryData(
                    wikiPageOptions(workspaceId, projectId, pageId).queryKey,
                    saved,
                  );
                  void queryClient.invalidateQueries({
                    queryKey: listOptions.queryKey,
                    exact: true,
                  });
                  return saved;
                }}
                canEdit={canEdit}
                onDirtyChange={setDirty}
                renderToolbar={(draft) =>
                  canEdit && (
                    <ProjectWikiActions
                      workspaceId={workspaceId}
                      page={page.data}
                      pages={list.data?.pages ?? []}
                      title={draft.title}
                      openPage={openPage}
                    />
                  )
                }
                focusTitle={newPageId === pageId}
                reload={() => page.refetch({ throwOnError: true })}
              />
            ) : (
              <p role="status" className="p-6 text-sm text-muted-foreground">
                {t("common:wiki.loading")}
              </p>
            )
          ) : (
            <div className="mx-auto w-full max-w-3xl p-8 sm:p-10">
              <h2 className="text-xl font-semibold">
                {t("common:wiki.pages")}
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                {t(
                  list.data?.pages.length
                    ? "common:wiki.selectPage"
                    : "common:wiki.emptyDescription",
                )}
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

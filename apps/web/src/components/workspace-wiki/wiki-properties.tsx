import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { List, Users } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  saveWorkspaceWikiProperties,
  type WorkspaceWikiPage,
} from "@/fetchers/wiki/workspace";
import useGetFullWorkspace from "@/hooks/queries/workspace/use-get-full-workspace";
import { cn } from "@/lib/cn";
import { WikiIcon } from "./wiki-icon";
import { WikiIconPicker } from "./wiki-icon-picker";
import { WikiOwnerPicker } from "./wiki-owner-picker";
import { WikiPerson } from "./wiki-person";
import { wikiTagSuggestions } from "./wiki-tags";
import { WikiTag, WikiTagsPicker } from "./wiki-tags-picker";
import {
  workspaceWikiListOptions,
  workspaceWikiPageOptions,
} from "./workspace-wiki-data";

const valueButton =
  "-mx-1.5 inline-flex min-h-8 max-w-64 items-center gap-2 rounded-md px-1.5 text-sm hover:bg-accent data-popup-open:bg-accent focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-60";
// Tags can wrap onto several lines; a person stays on one line.
const wrapValue = "flex-wrap gap-1.5 py-1";
const label =
  "flex shrink-0 items-center gap-1.5 text-[13px] font-medium text-muted-foreground";

export function WikiProperties({
  page,
  canEdit,
  children,
}: {
  page: WorkspaceWikiPage;
  canEdit: boolean;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const workspace = useGetFullWorkspace({ workspaceId: page.workspaceId });
  const list = useQuery(workspaceWikiListOptions(page.workspaceId));
  const save = useMutation({
    mutationFn: (change: Parameters<typeof saveWorkspaceWikiProperties>[2]) =>
      saveWorkspaceWikiProperties(page.workspaceId, page.id, change),
    onSuccess: (updated) => {
      const query = workspaceWikiPageOptions(
        page.workspaceId,
        page.id,
      ).queryKey;
      client.setQueryData(query, (latest) =>
        latest
          ? {
              ...latest,
              icon: updated.icon,
              ownerId: updated.ownerId,
              tags: updated.tags,
              updatedAt:
                latest.updatedAt > updated.updatedAt
                  ? latest.updatedAt
                  : updated.updatedAt,
            }
          : updated,
      );
      void client.invalidateQueries({
        queryKey: workspaceWikiListOptions(page.workspaceId).queryKey,
        exact: true,
      });
    },
  });
  const owner = workspace.data?.members.find(
    (member) => member.userId === page.ownerId,
  );
  const ownerValue = page.ownerId ? (
    <WikiPerson
      name={owner?.user.name ?? t("common:wiki.currentOwner")}
      image={owner?.user.image}
    />
  ) : (
    <span className="text-muted-foreground">{t("common:wiki.unassigned")}</span>
  );
  const tagsValue = page.tags.length ? (
    page.tags.map((tag) => <WikiTag key={tag} tag={tag} />)
  ) : (
    <span className="text-muted-foreground">{t("common:wiki.noTags")}</span>
  );
  const icon = (
    <WikiIcon icon={page.icon} kind={page.kind} className="size-9 text-4xl" />
  );

  return (
    <div className="mt-6">
      <div className="flex items-center gap-3">
        {canEdit ? (
          <WikiIconPicker
            value={page.icon}
            onChange={(next) => save.mutate({ icon: next })}
            trigger={
              <button
                type="button"
                aria-label={t("common:wiki.icon")}
                disabled={save.isPending}
                className="inline-flex rounded-md p-1 -m-1 hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
              >
                {icon}
              </button>
            }
          />
        ) : (
          icon
        )}
        <div className="min-w-0 flex-1">{children}</div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-1 border-b border-border pb-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className={label}>
            <Users aria-hidden="true" className="size-4" />
            {t("common:wiki.owner")}
          </span>
          {canEdit ? (
            <WikiOwnerPicker
              workspaceId={page.workspaceId}
              ownerId={page.ownerId}
              onChange={(ownerId) => save.mutate({ ownerId })}
              trigger={
                <button
                  type="button"
                  aria-label={t("common:wiki.owner")}
                  disabled={save.isPending}
                  className={valueButton}
                >
                  {ownerValue}
                </button>
              }
            />
          ) : (
            <span className="flex min-h-8 items-center gap-1.5 text-sm">
              {ownerValue}
            </span>
          )}
        </div>
        <div className="flex min-w-0 items-center gap-2">
          <span className={label}>
            <List aria-hidden="true" className="size-4" />
            {t("common:wiki.tags")}
          </span>
          {canEdit ? (
            <WikiTagsPicker
              tags={page.tags}
              suggestions={wikiTagSuggestions(list.data?.pages ?? [])}
              onChange={(tags) => save.mutate({ tags })}
              trigger={
                <button
                  type="button"
                  aria-label={t("common:wiki.tags")}
                  className={cn(valueButton, wrapValue)}
                >
                  {tagsValue}
                </button>
              }
            />
          ) : (
            <span className="flex min-h-8 flex-wrap items-center gap-1.5">
              {tagsValue}
            </span>
          )}
        </div>
      </div>
      {save.isError && (
        <p role="alert" className="mt-2 text-xs text-destructive">
          {t("common:wiki.actionError")}
        </p>
      )}
    </div>
  );
}

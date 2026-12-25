import { useMutation } from "@tanstack/react-query";
import { useBlocker } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import CommentEditor from "@/components/activity/comment-editor";
import type { uploadWorkspaceWikiImage } from "@/fetchers/wiki/workspace";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { HttpError } from "@/lib/http-error";

export type WikiDraft = { title: string; content: string; revision: number };

export function WikiDocument({
  page,
  save,
  canEdit,
  focusTitle,
  reload,
  onDirtyChange,
  className,
  showBlockInsertButton,
  uploadImage,
  renderHeader,
  renderToolbar,
  renderBody,
}: {
  page: WikiDraft;
  save: (draft: WikiDraft) => Promise<WikiDraft>;
  canEdit: boolean;
  focusTitle: boolean;
  reload: () => Promise<unknown>;
  onDirtyChange?: (dirty: boolean) => void;
  className?: string;
  showBlockInsertButton?: boolean;
  uploadImage?: (file: File) => ReturnType<typeof uploadWorkspaceWikiImage>;
  renderHeader?: (title: ReactNode) => ReactNode;
  renderToolbar?: (draft: WikiDraft) => ReactNode;
  // Wraps everything under the title (save errors and the editor).
  renderBody?: (body: ReactNode) => ReactNode;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<WikiDraft | null>(null);
  // The server trims titles; keep a space typed between two words.
  const [typedTitle, setTypedTitle] = useState<string | null>(null);
  const [reloadFailed, setReloadFailed] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const current = draft ?? {
    title: page.title,
    content: page.content,
    revision: page.revision,
  };
  const dirty = draft !== null;
  const valid =
    Boolean(current.title.trim()) && current.content.length <= 250_000;

  useEffect(() => {
    if (focusTitle) titleRef.current?.select();
  }, [focusTitle]);

  useEffect(() => {
    onDirtyChange?.(dirty);
    return () => onDirtyChange?.(false);
  }, [dirty, onDirtyChange]);

  useBlocker({
    shouldBlockFn: () =>
      dirty && !window.confirm(t("common:wiki.leaveUnsaved")),
    enableBeforeUnload: dirty,
  });

  const { mutate, reset, isPending, error, variables } = useMutation({
    mutationFn: save,
    onSuccess: (saved, submitted) => {
      setDraft((latest) =>
        latest && latest !== submitted
          ? { ...latest, revision: saved.revision }
          : null,
      );
    },
  });

  const conflict =
    error instanceof HttpError && error.code === "WIKI_PAGE_CHANGED";
  // After a failed save, wait for another edit instead of retrying in a loop.
  const stuck = conflict || (error !== null && variables === draft);

  useEffect(() => {
    if (!draft || !valid || !canEdit || isPending || stuck) return;
    const timer = window.setTimeout(() => mutate(draft), 700);
    return () => window.clearTimeout(timer);
  }, [draft, valid, canEdit, isPending, stuck, mutate]);

  const status = isPending
    ? t("common:wiki.saving")
    : dirty
      ? t("common:wiki.unsaved")
      : t("common:wiki.saved");

  const title = canEdit ? (
    <form
      className="relative"
      onSubmit={(event) => {
        event.preventDefault();
        if (draft && valid && !isPending && !conflict) mutate(draft);
      }}
    >
      <div
        className={
          showBlockInsertButton
            ? dirty || error
              ? "absolute bottom-full right-0 flex items-center gap-2"
              : "sr-only"
            : "mb-1 flex items-center justify-end gap-2"
        }
      >
        <span role="status" className="text-xs text-muted-foreground">
          {status}
        </span>
        <Button
          type="submit"
          variant="ghost"
          size="sm"
          disabled={!dirty || !valid || isPending || conflict}
        >
          {t("common:wiki.save")}
        </Button>
      </div>
      <input
        ref={titleRef}
        aria-label={t("common:wiki.pageTitle")}
        className="w-full border-0 bg-transparent py-1 text-4xl font-semibold tracking-tight focus:outline-none"
        maxLength={160}
        required
        value={
          typedTitle?.trim() === current.title.trim()
            ? typedTitle
            : current.title
        }
        onBlur={() => setTypedTitle(null)}
        onChange={(event) => {
          const title = event.target.value;
          setTypedTitle(title);
          setDraft((previous) => ({ ...(previous ?? current), title }));
        }}
      />
    </form>
  ) : (
    <h2 className="break-words text-3xl font-semibold tracking-tight">
      {current.title}
    </h2>
  );

  const body = (
    <>
      {error && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-md border border-border p-3 text-sm">
          <p role="alert">
            {t(
              reloadFailed
                ? "common:wiki.loadError"
                : conflict
                  ? "common:wiki.conflict"
                  : "common:wiki.saveError",
            )}
          </p>
          {conflict && (
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                if (!window.confirm(t("common:wiki.discardDraft"))) return;
                try {
                  await reload();
                  setDraft(null);
                  reset();
                  setReloadFailed(false);
                } catch {
                  setReloadFailed(true);
                }
              }}
            >
              {t("common:wiki.reloadPage")}
            </Button>
          )}
        </div>
      )}
      {current.content.length > 250_000 && (
        <p role="alert" className="mb-3 text-sm text-destructive">
          {t("common:wiki.contentTooLong")}
        </p>
      )}
      <CommentEditor
        markdownClipboard
        value={current.content}
        readOnly={!canEdit}
        placeholder={t("common:wiki.placeholder")}
        uploadAsset={uploadImage}
        fileAccept={
          uploadImage ? "image/png,image/jpeg,image/webp,image/gif" : undefined
        }
        showQuickAttachButton={!!uploadImage}
        showBlockInsertButton={showBlockInsertButton}
        slashMenuPosition="fixed"
        onChange={(content) =>
          setDraft((previous) => ({ ...(previous ?? current), content }))
        }
        className="border-0 bg-transparent shadow-none focus-within:shadow-none"
        contentClassName={cn(
          showBlockInsertButton && "kaneo-tiptap-content",
          "[&_.ProseMirror]:max-h-none [&_.ProseMirror]:overflow-visible",
          showBlockInsertButton
            ? "[&_.ProseMirror]:min-h-12"
            : "[&_.ProseMirror]:min-h-64",
        )}
      />
    </>
  );

  return (
    <article
      className={cn(
        "mx-auto w-full max-w-3xl px-4 py-8 sm:px-10 sm:py-12",
        className,
      )}
    >
      {renderToolbar?.(current)}
      {renderHeader ? renderHeader(title) : <div className="mb-4">{title}</div>}
      {renderBody ? renderBody(body) : body}
    </article>
  );
}

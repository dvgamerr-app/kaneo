import { useQuery } from "@tanstack/react-query";
import { type ReactElement, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { wikiSettingsOptions } from "@/components/project/wiki/wiki-queries";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@/components/ui/tabs";
import type { WorkspaceWikiPage } from "@/fetchers/wiki/workspace";
import { useWikiPresentation } from "./use-wiki-presentation";
import { WikiUnsplashGrid } from "./wiki-unsplash-grid";

export function WikiCoverPicker({
  page,
  trigger,
  onOpenChange,
}: {
  page: WorkspaceWikiPage;
  trigger: ReactElement;
  onOpenChange?: (open: boolean) => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"upload" | "unsplash">("upload");
  const input = useRef<HTMLInputElement>(null);
  const { update, unsplash } = useWikiPresentation(page);
  const settings = useQuery(wikiSettingsOptions(page.workspaceId));
  const hasUnsplash = settings.data?.unsplashEnabled === true;
  const busy = update.isPending || unsplash.isPending;
  const change = (next: boolean) => {
    setOpen(next);
    onOpenChange?.(next);
  };

  return (
    <Popover open={open} onOpenChange={change}>
      <PopoverTrigger render={trigger} />
      <PopoverContent
        align="end"
        className="w-[36rem] max-w-[calc(100vw-2rem)] p-0"
      >
        <Tabs
          value={hasUnsplash ? tab : "upload"}
          onValueChange={(next) => setTab(next as "upload" | "unsplash")}
          className="w-full gap-0"
        >
          <div className="flex items-center justify-between border-b border-border px-2 pt-1">
            <TabsList variant="underline" className="gap-1">
              <TabsTab value="upload" className="grow-0 px-2 text-[13px]">
                {t("common:wiki.coverPicker.upload")}
              </TabsTab>
              {hasUnsplash && (
                <TabsTab value="unsplash" className="grow-0 px-2 text-[13px]">
                  {t("common:wiki.coverPicker.unsplash")}
                </TabsTab>
              )}
            </TabsList>
            {page.coverId && (
              <Button
                variant="ghost"
                size="sm"
                className="text-muted-foreground"
                disabled={busy}
                onClick={() => {
                  update.mutate({ coverId: null });
                  change(false);
                }}
              >
                {t("common:wiki.coverPicker.remove")}
              </Button>
            )}
          </div>
          <TabsPanel value="upload" className="p-3">
            <input
              hidden
              type="file"
              ref={input}
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                if (!file) return;
                update.mutate({ file });
                change(false);
              }}
            />
            <Button
              variant="outline"
              className="w-full"
              disabled={busy}
              onClick={() => input.current?.click()}
            >
              {t("common:wiki.coverPicker.uploadFile")}
            </Button>
            <p className="mt-2 text-center text-xs text-muted-foreground">
              {t("common:wiki.coverPicker.uploadHint")}
            </p>
          </TabsPanel>
          {hasUnsplash && (
            <TabsPanel value="unsplash" className="p-3">
              <WikiUnsplashGrid
                workspaceId={page.workspaceId}
                pending={busy}
                onPick={(photoId) =>
                  unsplash.mutate(photoId, { onSuccess: () => change(false) })
                }
              />
            </TabsPanel>
          )}
        </Tabs>
      </PopoverContent>
    </Popover>
  );
}

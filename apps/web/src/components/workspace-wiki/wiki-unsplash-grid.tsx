import { useInfiniteQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { searchWikiUnsplash } from "@/fetchers/wiki/workspace";

export function WikiUnsplashGrid({
  workspaceId,
  pending,
  onPick,
}: {
  workspaceId: string;
  pending: boolean;
  onPick: (photoId: string) => void;
}) {
  const { t } = useTranslation();
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), 350);
    return () => clearTimeout(timer);
  }, [text]);
  const photos = useInfiniteQuery({
    queryKey: ["wiki-unsplash", workspaceId, query],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      searchWikiUnsplash(workspaceId, query, pageParam),
    getNextPageParam: (last, all) => (last.length ? all.length + 1 : undefined),
    staleTime: 5 * 60_000,
  });
  const items = photos.data?.pages.flat() ?? [];

  return (
    <div className="flex flex-col gap-2">
      <label className="flex h-9 items-center gap-2 rounded-md border border-input bg-background px-2.5 focus-within:ring-2 focus-within:ring-ring">
        <Search
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground"
        />
        <input
          autoFocus
          aria-label={t("common:wiki.coverPicker.search")}
          placeholder={t("common:wiki.coverPicker.search")}
          className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </label>
      <div className="h-80 overflow-y-auto pe-1">
        {photos.isPending ? (
          <p role="status" className="p-2 text-xs text-muted-foreground">
            {t("common:wiki.loading")}
          </p>
        ) : photos.isError ? (
          <p role="alert" className="p-2 text-xs text-muted-foreground">
            {t("common:wiki.coverPicker.unsplashError")}
          </p>
        ) : !items.length ? (
          <p className="p-2 text-xs text-muted-foreground">
            {t("common:wiki.iconPicker.noResults")}
          </p>
        ) : (
          <>
            <ul className="grid grid-cols-2 gap-x-2 gap-y-3 sm:grid-cols-4">
              {items.map((photo) => (
                <li key={photo.id} className="min-w-0">
                  <button
                    type="button"
                    disabled={pending}
                    aria-label={photo.description ?? photo.authorName}
                    className="block aspect-[3/2] w-full overflow-hidden rounded-md bg-muted focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-60"
                    onClick={() => onPick(photo.id)}
                  >
                    <img
                      src={photo.thumbUrl}
                      alt=""
                      loading="lazy"
                      className="size-full object-cover transition-transform hover:scale-105"
                    />
                  </button>
                  <a
                    href={photo.authorUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 block truncate text-xs text-muted-foreground underline-offset-2 hover:underline"
                  >
                    {t("common:wiki.coverPicker.by", {
                      name: photo.authorName,
                    })}
                  </a>
                </li>
              ))}
            </ul>
            {photos.hasNextPage && (
              <Button
                variant="ghost"
                size="sm"
                className="mt-2 w-full"
                disabled={photos.isFetchingNextPage}
                onClick={() => void photos.fetchNextPage()}
              >
                {t("common:wiki.coverPicker.more")}
              </Button>
            )}
          </>
        )}
      </div>
    </div>
  );
}

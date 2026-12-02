import { ImagePlus } from "lucide-react";
import { type PointerEvent, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { getApiUrl } from "@/fetchers/get-api-url";
import type { WorkspaceWikiPage } from "@/fetchers/wiki/workspace";
import { cn } from "@/lib/cn";
import { draggedCoverPosition } from "./wiki-cover-position";
import { WikiCoverPicker } from "./wiki-cover-picker";
import { useWikiPresentation } from "./use-wiki-presentation";

const pill =
  "h-7 rounded-md px-3 text-xs font-medium hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white";

// Rendered outside the page container so the cover spans the full width.
// The edit buttons only show while the cover is hovered or focused.
export function WikiCoverImage({
  page,
  canEdit,
}: {
  page: WorkspaceWikiPage;
  canEdit: boolean;
}) {
  const { t } = useTranslation();
  const { update } = useWikiPresentation(page);
  const [pickerOpen, setPickerOpen] = useState(false);
  // null while not repositioning; otherwise the position being dragged.
  const [draft, setDraft] = useState<number | null>(null);
  const frame = useRef<HTMLDivElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const drag = useRef<{ y: number; position: number } | null>(null);
  if (!page.coverId) return null;

  const repositioning = draft !== null;
  const position = draft ?? page.coverPosition;

  const move = (event: PointerEvent) => {
    const box = frame.current?.getBoundingClientRect();
    const picture = image.current;
    if (!drag.current || !box || !picture) return;
    setDraft(
      draggedCoverPosition(
        drag.current.position,
        event.clientY - drag.current.y,
        box,
        { width: picture.naturalWidth, height: picture.naturalHeight },
      ),
    );
  };

  const save = () => {
    if (draft !== null && draft !== page.coverPosition)
      update.mutate({ coverPosition: draft });
    setDraft(null);
  };

  return (
    <div className="group/cover relative" ref={frame}>
      <img
        ref={image}
        draggable={false}
        className={cn(
          "block h-48 w-full object-cover sm:h-64 lg:h-72",
          repositioning &&
            "cursor-grab touch-none select-none active:cursor-grabbing",
        )}
        style={{ objectPosition: `50% ${position}%` }}
        alt=""
        src={getApiUrl(
          `workspace/${page.workspaceId}/wiki/pages/${page.id}/images/${page.coverId}`,
        )}
        onPointerDown={(event) => {
          if (!repositioning) return;
          drag.current = { y: event.clientY, position };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={move}
        onPointerUp={() => {
          drag.current = null;
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
      />
      {repositioning && (
        <p
          role="status"
          className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-md bg-black/60 px-3 py-1.5 text-xs text-white"
        >
          {t("common:wiki.coverPicker.dragHint")}
        </p>
      )}
      {canEdit && (
        <div
          className={cn(
            "absolute top-3 right-4 flex rounded-md bg-black/60 text-white shadow-sm backdrop-blur-sm transition-opacity sm:right-6",
            "opacity-0 group-hover/cover:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100",
            (pickerOpen || repositioning) && "opacity-100",
          )}
        >
          {repositioning ? (
            <>
              <button type="button" className={pill} onClick={save}>
                {t("common:wiki.coverPicker.savePosition")}
              </button>
              <button
                type="button"
                className={pill}
                onClick={() => setDraft(null)}
              >
                {t("common:wiki.coverPicker.cancel")}
              </button>
            </>
          ) : (
            <>
              <WikiCoverPicker
                page={page}
                onOpenChange={setPickerOpen}
                trigger={
                  <button type="button" className={pill}>
                    {t("common:wiki.coverPicker.change")}
                  </button>
                }
              />
              <button
                type="button"
                className={pill}
                onClick={() => setDraft(page.coverPosition)}
              >
                {t("common:wiki.coverPicker.reposition")}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// Without a cover, the only action is adding one.
export function WikiCover({
  page,
  canEdit,
}: {
  page: WorkspaceWikiPage;
  canEdit: boolean;
}) {
  const { t } = useTranslation();
  if (page.coverId || !canEdit) return null;
  return (
    <div className="mt-3">
      <WikiCoverPicker
        page={page}
        trigger={
          <Button size="xs" variant="ghost">
            <ImagePlus />
            {t("common:wiki.addCover")}
          </Button>
        }
      />
    </div>
  );
}

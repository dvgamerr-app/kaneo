import { ImagePlus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { getApiUrl } from "@/fetchers/get-api-url";
import type { WorkspaceWikiPage } from "@/fetchers/wiki/workspace";
import { cn } from "@/lib/cn";
import { WikiCoverPicker } from "./wiki-cover-picker";

// Rendered outside the page container so the cover spans the full width.
// The change button only shows while the cover is hovered or focused.
export function WikiCoverImage({
  page,
  canEdit,
}: {
  page: WorkspaceWikiPage;
  canEdit: boolean;
}) {
  const { t } = useTranslation();
  const [pickerOpen, setPickerOpen] = useState(false);
  if (!page.coverId) return null;
  return (
    <div className="group/cover relative">
      <img
        className="block h-48 w-full object-cover sm:h-64 lg:h-72"
        alt=""
        src={getApiUrl(
          `workspace/${page.workspaceId}/wiki/pages/${page.id}/images/${page.coverId}`,
        )}
      />
      {canEdit && (
        <div
          className={cn(
            "absolute top-3 right-4 flex rounded-md bg-black/60 text-white shadow-sm backdrop-blur-sm transition-opacity sm:right-6",
            "opacity-0 group-hover/cover:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100",
            pickerOpen && "opacity-100",
          )}
        >
          <WikiCoverPicker
            page={page}
            onOpenChange={setPickerOpen}
            trigger={
              <button
                type="button"
                className="h-7 rounded-md px-3 text-xs font-medium hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
              >
                {t("common:wiki.coverPicker.change")}
              </button>
            }
          />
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

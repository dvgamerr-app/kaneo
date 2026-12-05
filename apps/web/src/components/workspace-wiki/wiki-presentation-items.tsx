import { EyeOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { DropdownMenuItem, MenuSeparator } from "@/components/ui/menu";
import type { WorkspaceWikiPage } from "@/fetchers/wiki/workspace";
import { useWikiPresentation } from "./use-wiki-presentation";

// Stop sharing, shown in the page's "..." menu.
export function WikiPresentationItems({ page }: { page: WorkspaceWikiPage }) {
  const { t } = useTranslation();
  const { update } = useWikiPresentation(page);
  if (!page.isPublic) return null;
  return (
    <>
      <MenuSeparator />
      <DropdownMenuItem
        disabled={update.isPending}
        onClick={() => update.mutate({ isPublic: false })}
      >
        <EyeOff aria-hidden="true" />
        {t("common:wiki.stopSharing")}
      </DropdownMenuItem>
    </>
  );
}

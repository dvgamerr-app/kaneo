import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ConfirmDialog } from "@/components/settings/confirm-dialog";
import { wikiAncestors } from "./wiki-ancestors";

type TreeEntry = { id: string; parentId: string | null; title: string };
export type WikiPageOperation =
  | { kind: "move"; parentId: string | null }
  | { kind: "delete" };

// Confirms moving or deleting one Wiki page. Mounted only while open, so the
// destination always starts at the page's current parent.
export function WikiPageDialog({
  kind,
  page,
  pages,
  rootLabel,
  pending,
  onClose,
  onConfirm,
}: {
  kind: WikiPageOperation["kind"];
  page: TreeEntry;
  pages: TreeEntry[];
  rootLabel: string;
  pending: boolean;
  onClose: () => void;
  onConfirm: (operation: WikiPageOperation) => void;
}) {
  const { t } = useTranslation();
  const [destination, setDestination] = useState(page.parentId ?? "");
  const isMove = kind === "move";
  const byId = new Map(pages.map((entry) => [entry.id, entry]));
  const available = pages.filter(
    (entry) =>
      entry.id !== page.id &&
      !wikiAncestors(entry, byId).some((ancestor) => ancestor.id === page.id),
  );

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={t(isMove ? "common:wiki.movePage" : "common:wiki.deletePage")}
      description={t(
        isMove
          ? "common:wiki.moveDescription"
          : "common:wiki.deleteDescription",
        { title: page.title },
      )}
      pending={pending}
      destructive={!isMove}
      confirmLabel={t(isMove ? "common:wiki.move" : "common:actions.delete")}
      confirmDisabled={isMove && destination === (page.parentId ?? "")}
      onConfirm={() =>
        onConfirm(
          isMove
            ? { kind: "move", parentId: destination || null }
            : { kind: "delete" },
        )
      }
    >
      {isMove && (
        <label className="grid gap-2 text-sm">
          {t("common:wiki.parentPage")}
          <select
            className="rounded-md border border-border bg-background p-2"
            value={destination}
            onChange={(event) => setDestination(event.target.value)}
          >
            <option value="">{rootLabel}</option>
            {available.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {[...wikiAncestors(entry, byId), entry]
                  .map((part) => part.title)
                  .join(" / ")}
              </option>
            ))}
          </select>
        </label>
      )}
    </ConfirmDialog>
  );
}

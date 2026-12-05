import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eraser,
  GripVertical,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Popover, PopoverPopup, PopoverTrigger } from "@/components/ui/popover";

const actions = [
  ["above", "activity:comment.editor.table.addRowBefore", ArrowUp],
  ["below", "activity:comment.editor.table.addRowAfter", ArrowDown],
  ["duplicate", "common:wiki.duplicateRow", Copy],
  ["clear", "common:wiki.clearRow", Eraser],
  ["delete", "activity:comment.editor.table.deleteRow", Trash2],
] as const;
export type RowAction = (typeof actions)[number][0];

export function WikiRowMenu({
  open,
  onOpenChange,
  onAction,
  onColor,
  color,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAction: (action: RowAction) => void;
  onColor: (color: string | null) => void;
  color: string | null;
}) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const match = (label: string) =>
    label.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase());
  return (
    <Popover
      open={open}
      onOpenChange={(value) => {
        setSearch("");
        onOpenChange(value);
      }}
    >
      <PopoverTrigger
        aria-label={t("common:wiki.rowActions")}
        className="rounded bg-primary p-0.5 text-primary-foreground"
      >
        <GripVertical size={16} />
      </PopoverTrigger>
      <PopoverPopup align="start" className="w-56">
        <div className="grid gap-1 p-1.5">
          <input
            type="search"
            aria-label={t("common:wiki.searchRowActions")}
            placeholder={t("common:wiki.searchRowActions")}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="rounded border border-border bg-background px-2 py-1 text-sm"
          />
          {match(t("common:wiki.rowColor")) && (
            <fieldset className="flex gap-1 px-2 py-1">
              <legend className="text-xs text-muted-foreground">
                {t("common:wiki.rowColor")}
              </legend>
              {(["default", "blue", "green", "amber", "rose"] as const).map(
                (value) => (
                  <button
                    type="button"
                    key={value}
                    aria-label={t(`common:wiki.rowColors.${value}`)}
                    title={t(`common:wiki.rowColors.${value}`)}
                    aria-pressed={(color ?? "default") === value}
                    data-wiki-color={value}
                    className="wiki-row-swatch size-5 rounded border border-border aria-pressed:ring-2 aria-pressed:ring-ring"
                    onClick={() => {
                      onColor(value === "default" ? null : value);
                      onOpenChange(false);
                    }}
                  />
                ),
              )}
            </fieldset>
          )}
          {actions
            .filter(([, key]) => match(t(key)))
            .map(([action, key, Icon]) => (
              <button
                key={action}
                type="button"
                className="flex items-center gap-2 rounded px-2 py-1 text-left text-sm hover:bg-accent focus-visible:bg-accent"
                onClick={() => {
                  onAction(action);
                  onOpenChange(false);
                }}
              >
                <Icon size={14} />
                {t(key)}
              </button>
            ))}
        </div>
      </PopoverPopup>
    </Popover>
  );
}

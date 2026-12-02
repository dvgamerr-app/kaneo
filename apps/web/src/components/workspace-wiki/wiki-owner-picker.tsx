import { Link } from "@tanstack/react-router";
import { ChevronRight, UserPlus, X } from "lucide-react";
import { type ReactElement, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import useGetFullWorkspace from "@/hooks/queries/workspace/use-get-full-workspace";
import { WikiPerson } from "./wiki-person";

const row =
  "flex h-8 w-full min-w-0 items-center gap-2 rounded-md px-2 text-start text-[13px] hover:bg-accent focus-visible:bg-accent focus-visible:outline-none";

export function WikiOwnerPicker({
  workspaceId,
  ownerId,
  onChange,
  trigger,
}: {
  workspaceId: string;
  ownerId: string | null;
  onChange: (ownerId: string | null) => void;
  trigger: ReactElement;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const workspace = useGetFullWorkspace({ workspaceId });
  const members = workspace.data?.members ?? [];
  const owner = members.find((member) => member.userId === ownerId);
  const needle = query.trim().toLowerCase();
  const people = members.filter(
    (member) =>
      member.userId !== ownerId &&
      `${member.user.name} ${member.user.email}`.toLowerCase().includes(needle),
  );
  const choose = (next: string | null) => {
    onChange(next);
    setOpen(false);
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
    >
      <PopoverTrigger render={trigger} />
      <PopoverContent align="start" className="w-64 p-0">
        <div className="flex flex-wrap items-center gap-1 border-b border-border p-2">
          {ownerId && (
            <span className="inline-flex h-7 max-w-full items-center gap-1.5 rounded-md bg-muted ps-1.5 pe-0.5 text-[13px]">
              <WikiPerson
                name={owner?.user.name ?? t("common:wiki.currentOwner")}
                image={owner?.user.image}
              />
              <button
                type="button"
                aria-label={t("common:wiki.removeOwner")}
                className="inline-flex size-5 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground"
                onClick={() => choose(null)}
              >
                <X aria-hidden="true" className="size-3" />
              </button>
            </span>
          )}
          <input
            autoFocus
            aria-label={t("common:wiki.searchPeople")}
            placeholder={ownerId ? "" : t("common:wiki.searchPeople")}
            className="h-7 min-w-16 flex-1 bg-transparent px-1 text-[13px] outline-none placeholder:text-muted-foreground"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              const first = people[0];
              if (event.key === "Enter" && first) choose(first.userId);
              if (event.key === "Backspace" && !query && ownerId) choose(null);
            }}
          />
        </div>
        <div className="max-h-64 overflow-y-auto p-1">
          <p className="px-2 pt-1 pb-1.5 text-xs text-muted-foreground">
            {t("common:wiki.people")}
          </p>
          {workspace.isPending ? (
            <p
              role="status"
              className="px-2 pb-2 text-[13px] text-muted-foreground"
            >
              {t("common:wiki.loading")}
            </p>
          ) : people.length ? (
            <ul>
              {people.map((member) => (
                <li key={member.userId}>
                  <button
                    type="button"
                    className={row}
                    onClick={() => choose(member.userId)}
                  >
                    <WikiPerson
                      name={member.user.name}
                      image={member.user.image}
                    />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-2 pb-2 text-[13px] text-muted-foreground">
              {t("common:wiki.noPeopleIn", {
                workspace: workspace.data?.name ?? "",
              })}
            </p>
          )}
        </div>
        <div className="border-t border-border p-1">
          <p className="px-2 pt-1 pb-1.5 text-xs text-muted-foreground">
            {t("common:wiki.more")}
          </p>
          <Link
            to="/dashboard/workspace/$workspaceId/members"
            params={{ workspaceId }}
            className={row}
            onClick={() => setOpen(false)}
          >
            <UserPlus
              aria-hidden="true"
              className="size-4 text-muted-foreground"
            />
            <span className="flex-1">
              {t("navigation:sidebar.invitePeople")}
            </span>
            <ChevronRight
              aria-hidden="true"
              className="size-4 text-muted-foreground"
            />
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}

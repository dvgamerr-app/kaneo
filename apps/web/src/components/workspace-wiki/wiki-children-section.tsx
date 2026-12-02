import type { ReactNode } from "react";
import type {
  WorkspaceWikiEntry,
  WorkspaceWikiPage,
} from "@/fetchers/wiki/workspace";
import { useWikiChildrenSettings } from "./use-wiki-children-settings";
import { WikiChildrenBlock } from "./wiki-children-block";
import { WikiChildrenFrame } from "./wiki-children-frame";

// The page content together with its movable "Pages and folders" list.
export function WikiChildrenSection({
  page,
  entries,
  canEdit,
  children,
}: {
  page: WorkspaceWikiPage;
  entries: WorkspaceWikiEntry[];
  canEdit: boolean;
  children: ReactNode;
}) {
  const settings = useWikiChildrenSettings(page);
  const showList = page.kind === "folder" || entries.length > 0;
  return (
    <WikiChildrenFrame
      placement={page.childrenPlacement}
      onPlace={(childrenPlacement) => settings.mutate({ childrenPlacement })}
      renderBlock={
        showList
          ? (drag) => (
              <WikiChildrenBlock
                page={page}
                entries={entries}
                canEdit={canEdit}
                {...drag}
              />
            )
          : undefined
      }
    >
      {children}
    </WikiChildrenFrame>
  );
}

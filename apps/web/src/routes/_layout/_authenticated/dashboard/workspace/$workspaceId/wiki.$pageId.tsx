import { createFileRoute } from "@tanstack/react-router";
import { WorkspaceWiki } from "@/components/workspace-wiki/workspace-wiki";

export const Route = createFileRoute(
  "/_layout/_authenticated/dashboard/workspace/$workspaceId/wiki/$pageId",
)({
  component: WikiPageRoute,
});

function WikiPageRoute() {
  const { workspaceId, pageId } = Route.useParams();
  return (
    <WorkspaceWiki
      key={workspaceId}
      workspaceId={workspaceId}
      pageId={pageId}
    />
  );
}

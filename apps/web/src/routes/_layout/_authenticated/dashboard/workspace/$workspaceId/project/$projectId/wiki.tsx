import { createFileRoute } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import ProjectLayout from "@/components/common/project-layout";
import PageTitle from "@/components/page-title";
import { ProjectWiki } from "@/components/project/wiki/project-wiki";

export const Route = createFileRoute(
  "/_layout/_authenticated/dashboard/workspace/$workspaceId/project/$projectId/wiki",
)({
  validateSearch: (search: Record<string, unknown>): { page?: string } => ({
    page:
      typeof search.page === "string" && search.page.length <= 128
        ? search.page
        : undefined,
  }),
  component: ProjectWikiRoute,
});

function ProjectWikiRoute() {
  const { t } = useTranslation();
  const { workspaceId, projectId } = Route.useParams();
  const { page } = Route.useSearch();
  const navigate = Route.useNavigate();

  return (
    <ProjectLayout
      workspaceId={workspaceId}
      projectId={projectId}
      showViewSwitcher={false}
      hideProjectToolbar
    >
      <PageTitle title={t("common:wiki.title")} />
      <ProjectWiki
        key={projectId}
        workspaceId={workspaceId}
        projectId={projectId}
        pageId={page}
        openPage={(pageId, discardDraft) =>
          void navigate({
            search: { page: pageId },
            ignoreBlocker: discardDraft,
          })
        }
      />
    </ProjectLayout>
  );
}

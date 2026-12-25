import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { BookOpen } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { projectWikiPath } from "./wiki-location";
import { wikiSettingsOptions } from "./wiki-queries";

export function ProjectWikiLink({
  workspaceId,
  projectId,
}: {
  workspaceId: string;
  projectId: string;
}) {
  const { t } = useTranslation();
  const { data } = useQuery(wikiSettingsOptions(workspaceId));
  if (!data?.instanceEnabled || !data.workspaceEnabled) return null;
  return (
    <Button
      variant="ghost"
      size="xs"
      render={<Link to={projectWikiPath} params={{ workspaceId, projectId }} />}
    >
      <BookOpen aria-hidden="true" />
      <span className="max-sm:sr-only">{t("common:wiki.projectTitle")}</span>
    </Button>
  );
}

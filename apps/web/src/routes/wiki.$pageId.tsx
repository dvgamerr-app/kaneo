import { createFileRoute, redirect } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import PageTitle from "@/components/page-title";
import { MarkdownRenderer } from "@/components/public-project/markdown-renderer";
import { authClient } from "@/lib/auth-client";
import { getApiUrl } from "@/fetchers/get-api-url";
import { SharedWikiExpired } from "@/components/workspace-wiki/shared-wiki-expired";
import { WikiIcon } from "@/components/workspace-wiki/wiki-icon";
import { wikiPageLink } from "@/components/workspace-wiki/workspace-wiki-data";

export const Route = createFileRoute("/wiki/$pageId")({
  beforeLoad: async ({ params }) => {
    if (!(await authClient.getSession()).data) return;
    const response = await fetch(
      getApiUrl("wiki-location/" + encodeURIComponent(params.pageId)),
      { credentials: "include" },
    );
    if (response.ok) {
      const { workspaceId, pageId } = await response.json();
      throw redirect({
        ...wikiPageLink(workspaceId, pageId),
        replace: true,
      });
    }
  },
  component: SharedWiki,
});

function SharedWiki() {
  const { pageId: shareId } = Route.useParams();
  const { t } = useTranslation();
  const base = getApiUrl("public/wiki/" + encodeURIComponent(shareId));
  const query = useQuery({
    queryKey: ["shared-wiki", shareId],
    gcTime: 0,
    staleTime: 0,
    retry: false,
    queryFn: async () => {
      const response = await fetch(base, {
        credentials: "omit",
        cache: "no-store",
      });
      if (response.status === 404) return null;
      if (!response.ok) throw new Error("Wiki page unavailable");
      return (await response.json()) as {
        pageId: string;
        title: string;
        content: string;
        workspaceId: string;
        coverId: string | null;
        coverPosition: number;
        icon: string | null;
      };
    },
  });
  if (query.data === null) return <SharedWikiExpired />;
  if (!query.data || query.isError)
    return (
      <main className="p-8" role="status">
        {t(query.isPending ? "common:wiki.loading" : "common:wiki.pageMissing")}
      </main>
    );
  const page = query.data;
  const privateBase = getApiUrl(
    `workspace/${page.workspaceId}/wiki/pages/${page.pageId}/images/`,
  );
  const relativeBase = new URL(privateBase, window.location.origin).pathname;
  const publicImages = base + "/images/";
  const content = page.content
    .replaceAll(privateBase, publicImages)
    .replaceAll("(" + relativeBase, "(" + publicImages)
    .replaceAll('src="' + relativeBase, 'src="' + publicImages);
  return (
    <main className="h-full w-full overflow-y-auto">
      <PageTitle title={page.title} />
      {page.coverId && (
        <img
          alt=""
          src={base + "/images/" + page.coverId}
          className="block h-48 w-full object-cover sm:h-64 lg:h-72"
          style={{ objectPosition: `50% ${page.coverPosition}%` }}
        />
      )}
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-12 sm:py-10 lg:px-20">
        {page.icon && (
          <WikiIcon
            icon={page.icon}
            kind="page"
            className="mb-3 size-10 text-[2.5rem]"
          />
        )}
        <h1 className="mb-5 text-4xl font-semibold">{page.title}</h1>
        <MarkdownRenderer wiki content={content} />
      </div>
    </main>
  );
}

import { and, desc, eq, ilike, inArray, isNull, or, sql } from "drizzle-orm";
import db from "../../database";
import { workspaceTable, workspaceWikiPageTable } from "../../database/schema";
import { getInstanceSettings } from "../../instance-settings/get-instance-settings";
import { escapeLikePattern } from "../like-pattern";

const EXCERPT_LENGTH = 160;
const EXCERPT_LEAD = 40;

export async function searchWikiPages(
  query: string,
  workspaceIds: string[],
  limit: number,
) {
  if (!(await getInstanceSettings()).wikiEnabled) return [];
  const { title, content } = workspaceWikiPageTable;
  const pattern = `%${escapeLikePattern(query)}%`;
  const relevanceScore = sql<number>`case when ${title} ilike ${pattern} then 3 else 2 end`;
  // Cut in SQL: page content can be 250 KB and only a line of it is shown.
  const excerpt = sql<string>`substr(${content}, greatest(strpos(lower(${content}), lower(${query})) - ${EXCERPT_LEAD}::int, 1), ${EXCERPT_LENGTH}::int)`;
  return db
    .select({
      id: workspaceWikiPageTable.id,
      title,
      excerpt,
      workspaceId: workspaceTable.id,
      workspaceName: workspaceTable.name,
      createdAt: workspaceWikiPageTable.createdAt,
      relevanceScore,
    })
    .from(workspaceWikiPageTable)
    .innerJoin(
      workspaceTable,
      eq(workspaceTable.id, workspaceWikiPageTable.workspaceId),
    )
    .where(
      and(
        inArray(workspaceTable.id, workspaceIds),
        eq(workspaceTable.wikiEnabled, true),
        isNull(workspaceTable.archivedAt),
        or(ilike(title, pattern), ilike(content, pattern)),
      ),
    )
    .orderBy(desc(relevanceScore), desc(workspaceWikiPageTable.updatedAt))
    .limit(limit);
}

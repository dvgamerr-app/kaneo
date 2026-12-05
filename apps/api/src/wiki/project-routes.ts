import {
  apiRouter,
  type BaseVariables,
  createRoute,
  errorResponse,
  jsonResponse,
} from "../openapi";
import {
  hasWorkspacePermission,
  requireWorkspacePermission,
} from "../utils/require-workspace-permission";
import { workspaceAccess } from "../utils/workspace-access-middleware";
import {
  createWikiPage,
  listWikiPages,
  readWikiPage,
  updateWikiPage,
} from "./controllers";
import {
  createWikiPageBody,
  updateWikiPageBody,
  wikiPageList,
  wikiPageParam,
  wikiPageResponse,
  wikiProjectParam,
} from "./schema";

const authorizeProject = workspaceAccess.fromProjectId();
const editPermission = { project: ["read", "update"] };
const read = [
  authorizeProject,
  requireWorkspacePermission({ project: ["read"] }),
];
const write = [authorizeProject, requireWorkspacePermission(editPermission)];
const failures = {
  403: errorResponse("Project Wiki is disabled or the caller lacks access"),
  404: errorResponse("Project or Wiki page not found"),
};

const listPages = createRoute({
  method: "get",
  path: "/",
  operationId: "listProjectWikiPages",
  tags: ["Wiki"],
  summary: "List Wiki page titles and their parent pages",
  middleware: read,
  request: { params: wikiProjectParam },
  responses: { 200: jsonResponse("Wiki pages", wikiPageList), ...failures },
});

const createPage = createRoute({
  method: "post",
  path: "/",
  operationId: "createProjectWikiPage",
  tags: ["Wiki"],
  summary: "Create a Wiki page or subpage",
  middleware: write,
  request: {
    params: wikiProjectParam,
    body: {
      required: true,
      content: { "application/json": { schema: createWikiPageBody } },
    },
  },
  responses: {
    201: jsonResponse("Created page", wikiPageResponse),
    400: errorResponse("Invalid page"),
    ...failures,
  },
});

const getPage = createRoute({
  method: "get",
  path: "/{pageId}",
  operationId: "getProjectWikiPage",
  tags: ["Wiki"],
  summary: "Read a Wiki page",
  middleware: read,
  request: { params: wikiPageParam },
  responses: { 200: jsonResponse("Wiki page", wikiPageResponse), ...failures },
});

const updatePage = createRoute({
  method: "put",
  path: "/{pageId}",
  operationId: "updateProjectWikiPage",
  tags: ["Wiki"],
  summary: "Save a Wiki page using its current revision",
  middleware: write,
  request: {
    params: wikiPageParam,
    body: {
      required: true,
      content: { "application/json": { schema: updateWikiPageBody } },
    },
  },
  responses: {
    200: jsonResponse("Saved Wiki page", wikiPageResponse),
    400: errorResponse("Invalid page"),
    409: errorResponse("The page has changed since its supplied revision"),
    ...failures,
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(listPages, async (c) => {
    const { projectId } = c.req.valid("param");
    const { pages, archived } = await listWikiPages({
      projectId,
      workspaceId: c.get("workspaceId"),
    });
    return c.json(
      {
        pages,
        canEdit: !archived && (await hasWorkspacePermission(c, editPermission)),
      },
      200,
    );
  })
  .openapi(createPage, async (c) => {
    const { projectId } = c.req.valid("param");
    return c.json(
      await createWikiPage(
        { projectId, workspaceId: c.get("workspaceId") },
        c.req.valid("json"),
      ),
      201,
    );
  })
  .openapi(getPage, async (c) => {
    const { projectId, pageId } = c.req.valid("param");
    return c.json(
      await readWikiPage(
        { projectId, workspaceId: c.get("workspaceId") },
        pageId,
      ),
      200,
    );
  })
  .openapi(updatePage, async (c) => {
    const { projectId, pageId } = c.req.valid("param");
    return c.json(
      await updateWikiPage(
        { projectId, workspaceId: c.get("workspaceId") },
        pageId,
        c.req.valid("json"),
      ),
      200,
    );
  });

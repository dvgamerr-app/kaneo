import {
  apiRouter,
  type BaseVariables,
  createRoute,
  errorResponse,
  jsonResponse,
} from "../openapi";
import { requireWorkspacePermission } from "../utils/require-workspace-permission";
import { workspaceAccess } from "../utils/workspace-access-middleware";
import { workspaceIdParam } from "../workspace/schema";
import { readWikiSettings, updateWorkspaceWiki } from "./workspace-settings";
import workspacePageRoutes from "./workspace-page-routes";
import { wikiSettingsBody, wikiSettingsResponse } from "./schema";

const workspaceMember = workspaceAccess.fromParam("workspaceId");
const responses = {
  200: jsonResponse("Wiki settings", wikiSettingsResponse),
  403: errorResponse("Wiki is disabled or the caller lacks permission"),
  404: errorResponse("Workspace not found"),
};

const getSettings = createRoute({
  method: "get",
  path: "/",
  operationId: "getWorkspaceWikiSettings",
  tags: ["Wiki"],
  summary: "Get the workspace and instance Wiki switches",
  middleware: [workspaceMember] as const,
  request: { params: workspaceIdParam },
  responses,
});

const updateSettings = createRoute({
  method: "patch",
  path: "/",
  operationId: "updateWorkspaceWikiSettings",
  tags: ["Wiki"],
  summary: "Enable or disable Wiki in a workspace",
  middleware: [
    workspaceMember,
    requireWorkspacePermission({ workspace: ["update", "manage_settings"] }),
  ] as const,
  request: {
    params: workspaceIdParam,
    body: {
      required: true,
      content: { "application/json": { schema: wikiSettingsBody } },
    },
  },
  responses: { ...responses, 400: errorResponse("Invalid settings") },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(getSettings, async (c) =>
    c.json(await readWikiSettings(c.get("workspaceId")), 200),
  )
  .openapi(updateSettings, async (c) =>
    c.json(
      await updateWorkspaceWiki(
        c.get("workspaceId"),
        c.req.valid("json").enabled,
      ),
      200,
    ),
  )
  .route("/", workspacePageRoutes);

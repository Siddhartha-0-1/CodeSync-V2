import { eq } from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  ListProjectActivityParams,
  ListProjectActivityResponse,
  ListProjectCollaboratorsParams,
  ListProjectCollaboratorsResponse,
} from "@workspace/api-zod";
import {
  db,
  usersTable,
  workspaceMembersTable,
} from "@workspace/db";
import { requireAuth, type AuthenticatedRequest, userId } from "../../middleware/auth";
import { sendError, validationErrors } from "../../utils/api";
import { listProjectActivity } from "../../utils/project-activity";
import {
  getProjectContext,
  projectRoleFromWorkspaceRole,
} from "../../utils/projects";
import { serializeUser } from "../../utils/serializers";

const router: IRouter = Router();

router.get(
  "/projects/:projectId/activity",
  requireAuth,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const params = ListProjectActivityParams.safeParse(req.params);
    if (!params.success) {
      sendError(res, 400, "Invalid project ID", validationErrors(params.error));
      return;
    }
    const context = await getProjectContext(params.data.projectId, userId(req));
    if (!context) {
      sendError(res, 404, "Project not found");
      return;
    }
    res.json(ListProjectActivityResponse.parse({
      success: true,
      message: "Project activity loaded",
      data: await listProjectActivity(params.data.projectId),
    }));
  },
);

router.get(
  "/projects/:projectId/collaborators",
  requireAuth,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const params = ListProjectCollaboratorsParams.safeParse(req.params);
    if (!params.success) {
      sendError(res, 400, "Invalid project ID", validationErrors(params.error));
      return;
    }
    const context = await getProjectContext(params.data.projectId, userId(req));
    if (!context) {
      sendError(res, 404, "Project not found");
      return;
    }
    const members = await db
      .select({ member: workspaceMembersTable, user: usersTable })
      .from(workspaceMembersTable)
      .innerJoin(usersTable, eq(usersTable.id, workspaceMembersTable.userId))
      .where(eq(workspaceMembersTable.workspaceId, context.project.workspaceId));
    res.json(ListProjectCollaboratorsResponse.parse({
      success: true,
      message: "Project collaborators loaded",
      data: members.map(({ member, user }) => ({
        user: serializeUser(user),
        role: projectRoleFromWorkspaceRole(member.role),
      })),
    }));
  },
);

export default router;
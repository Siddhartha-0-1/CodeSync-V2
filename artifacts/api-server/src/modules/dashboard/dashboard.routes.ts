import { count, desc, eq, inArray } from "drizzle-orm";
import { Router, type IRouter } from "express";
import { GetDashboardSummaryResponse } from "@workspace/api-zod";
import {
  db,
  projectsTable,
  usersTable,
  workspaceMembersTable,
  workspacesTable,
} from "@workspace/db";
import { requireAuth, type AuthenticatedRequest, userId } from "../../middleware/auth";
import { sendError } from "../../utils/api";
import { serializeProject } from "../../utils/serializers";
import { workspaceSummary } from "../../utils/workspaces";

const router: IRouter = Router();

router.get(
  "/dashboard/summary",
  requireAuth,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const memberships = await db
      .select({ workspaceId: workspaceMembersTable.workspaceId })
      .from(workspaceMembersTable)
      .where(eq(workspaceMembersTable.userId, userId(req)));
    const workspaceIds = memberships.map((membership) => membership.workspaceId);
    if (workspaceIds.length === 0) {
      res.json(GetDashboardSummaryResponse.parse({
        success: true,
        message: "Dashboard loaded",
        data: {
          workspaceCount: 0,
          projectCount: 0,
          memberCount: 0,
          recentWorkspaces: [],
          recentProjects: [],
        },
      }));
      return;
    }
    const [workspaceRows, projectRows, memberRows] = await Promise.all([
      db.select().from(workspacesTable).where(inArray(workspacesTable.id, workspaceIds)),
      db
        .select({ project: projectsTable, workspace: workspacesTable, creator: usersTable })
        .from(projectsTable)
        .innerJoin(workspacesTable, eq(workspacesTable.id, projectsTable.workspaceId))
        .innerJoin(usersTable, eq(usersTable.id, projectsTable.createdBy))
        .where(inArray(projectsTable.workspaceId, workspaceIds))
        .orderBy(desc(projectsTable.updatedAt)),
      db
        .select({ value: count() })
        .from(workspaceMembersTable)
        .where(inArray(workspaceMembersTable.workspaceId, workspaceIds)),
    ]);
    const recentWorkspaces = await Promise.all(
      [...workspaceRows]
        .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
        .slice(0, 4)
        .map(workspaceSummary),
    );
    res.json(GetDashboardSummaryResponse.parse({
      success: true,
      message: "Dashboard loaded",
      data: {
        workspaceCount: workspaceRows.length,
        projectCount: projectRows.length,
        memberCount: Number(memberRows[0]?.value ?? 0),
        recentWorkspaces,
        recentProjects: projectRows
          .slice(0, 6)
          .map((row) => serializeProject(row.project, row.workspace.name, row.creator.name)),
      },
    }));
  },
);

export default router;
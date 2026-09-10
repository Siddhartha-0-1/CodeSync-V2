import { and, eq } from "drizzle-orm";
import {
  db,
  projectsTable,
  usersTable,
  workspaceMembersTable,
  workspacesTable,
  type WorkspaceMember,
} from "@workspace/db";

export type ProjectRole = "OWNER" | "EDITOR" | "VIEWER";

export type ProjectContext = {
  project: typeof projectsTable.$inferSelect;
  workspace: typeof workspacesTable.$inferSelect;
  creator: typeof usersTable.$inferSelect;
  membership: WorkspaceMember;
  role: ProjectRole;
};

export function projectRoleFromWorkspaceRole(
  role: WorkspaceMember["role"],
): ProjectRole {
  if (role === "OWNER") return "OWNER";
  if (role === "ADMIN") return "EDITOR";
  return "VIEWER";
}

export async function getProjectContext(
  projectId: string,
  currentUserId: string,
): Promise<ProjectContext | null> {
  const [row] = await db
    .select({
      project: projectsTable,
      workspace: workspacesTable,
      creator: usersTable,
      membership: workspaceMembersTable,
    })
    .from(projectsTable)
    .innerJoin(workspacesTable, eq(workspacesTable.id, projectsTable.workspaceId))
    .innerJoin(usersTable, eq(usersTable.id, projectsTable.createdBy))
    .innerJoin(
      workspaceMembersTable,
      and(
        eq(workspaceMembersTable.workspaceId, projectsTable.workspaceId),
        eq(workspaceMembersTable.userId, currentUserId),
      ),
    )
    .where(eq(projectsTable.id, projectId));

  if (!row) return null;
  return {
    ...row,
    role: projectRoleFromWorkspaceRole(row.membership.role),
  };
}

export function canEditProject(role: ProjectRole): boolean {
  return role === "OWNER" || role === "EDITOR";
}

export function canManageProject(role: ProjectRole): boolean {
  return role === "OWNER";
}
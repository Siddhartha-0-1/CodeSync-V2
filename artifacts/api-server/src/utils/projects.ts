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

/**
 * Convert workspace roles into project permissions.
 *
 * OWNER  -> Full project access
 * ADMIN  -> Editor access
 * MEMBER -> Editor access
 * VIEWER -> Read-only access
 */
export function projectRoleFromWorkspaceRole(
  role: WorkspaceMember["role"],
): ProjectRole {
  const normalizedRole = String(role).toUpperCase();

  if (normalizedRole === "OWNER") {
    return "OWNER";
  }

  if (normalizedRole === "VIEWER") {
    return "VIEWER";
  }

  /**
   * ADMIN and MEMBER should be able to work on project files.
   */
  return "EDITOR";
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
    .innerJoin(
      workspacesTable,
      eq(
        workspacesTable.id,
        projectsTable.workspaceId,
      ),
    )
    .innerJoin(
      usersTable,
      eq(
        usersTable.id,
        projectsTable.createdBy,
      ),
    )
    .innerJoin(
      workspaceMembersTable,
      and(
        eq(
          workspaceMembersTable.workspaceId,
          projectsTable.workspaceId,
        ),
        eq(
          workspaceMembersTable.userId,
          currentUserId,
        ),
      ),
    )
    .where(
      eq(
        projectsTable.id,
        projectId,
      ),
    );

  if (!row) {
    return null;
  }

  return {
    ...row,
    role: projectRoleFromWorkspaceRole(
      row.membership.role,
    ),
  };
}

/**
 * Users with OWNER or EDITOR access
 * can create, update and delete files.
 */
export function canEditProject(
  role: ProjectRole,
): boolean {
  return (
    role === "OWNER" ||
    role === "EDITOR"
  );
}

/**
 * Only the project owner can perform
 * project management operations.
 */
export function canManageProject(
  role: ProjectRole,
): boolean {
  return role === "OWNER";
}
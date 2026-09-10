import { and, count, eq } from "drizzle-orm";
import {
  db,
  projectsTable,
  usersTable,
  workspaceMembersTable,
  workspacesTable,
} from "@workspace/db";
import { serializeWorkspace } from "./serializers";

export type WorkspaceAccess = {
  workspace: typeof workspacesTable.$inferSelect;
  role: "OWNER" | "ADMIN" | "MEMBER";
};

export async function getWorkspaceAccess(
  workspaceId: string,
  currentUserId: string,
): Promise<WorkspaceAccess | null> {
  const [result] = await db
    .select({
      workspace: workspacesTable,
      role: workspaceMembersTable.role,
    })
    .from(workspacesTable)
    .innerJoin(
      workspaceMembersTable,
      eq(workspaceMembersTable.workspaceId, workspacesTable.id),
    )
    .where(
      and(
        eq(workspacesTable.id, workspaceId),
        eq(workspaceMembersTable.userId, currentUserId),
      ),
    );
  return result ?? null;
}

export async function workspaceSummary(
  workspace: typeof workspacesTable.$inferSelect,
) {
  const [members, projects] = await Promise.all([
    db
      .select({ value: count() })
      .from(workspaceMembersTable)
      .where(eq(workspaceMembersTable.workspaceId, workspace.id)),
    db
      .select({ value: count() })
      .from(projectsTable)
      .where(eq(projectsTable.workspaceId, workspace.id)),
  ]);
  return serializeWorkspace(
    workspace,
    Number(members[0]?.value ?? 0),
    Number(projects[0]?.value ?? 0),
  );
}

export async function findUserById(id: string) {
  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, id));
  return user;
}
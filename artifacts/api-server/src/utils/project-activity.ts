import { desc, eq } from "drizzle-orm";
import {
  db,
  projectActivityTable,
  usersTable,
  type ProjectActivity,
} from "@workspace/db";
import { serializeUser } from "./serializers";

export async function recordProjectActivity(input: {
  projectId: string;
  userId: string;
  kind: ProjectActivity["kind"];
  message: string;
  fileId?: string | null;
}) {
  const [activity] = await db
    .insert(projectActivityTable)
    .values({
      id: crypto.randomUUID(),
      projectId: input.projectId,
      userId: input.userId,
      kind: input.kind,
      message: input.message,
      fileId: input.fileId ?? null,
    })
    .returning();
  return activity;
}

export async function listProjectActivity(projectId: string) {
  const rows = await db
    .select({ activity: projectActivityTable, user: usersTable })
    .from(projectActivityTable)
    .innerJoin(usersTable, eq(usersTable.id, projectActivityTable.userId))
    .where(eq(projectActivityTable.projectId, projectId))
    .orderBy(desc(projectActivityTable.createdAt))
    .limit(50);

  return rows.map(({ activity, user }) => ({
    id: activity.id,
    projectId: activity.projectId,
    userId: activity.userId,
    user: serializeUser(user),
    kind: activity.kind,
    message: activity.message,
    fileId: activity.fileId,
    createdAt: activity.createdAt.toISOString(),
  }));
}
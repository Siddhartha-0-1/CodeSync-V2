import { createInsertSchema } from "drizzle-zod";
import { index, pgEnum, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { projectsTable } from "./projects";
import { usersTable } from "./users";
import { z } from "zod/v4";

export const projectActivityKindEnum = pgEnum("project_activity_kind", [
  "joined",
  "file_created",
  "file_updated",
  "file_renamed",
  "file_deleted",
  "branch_checked_out",
]);

export const projectActivityTable = pgTable(
  "project_activity",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projectsTable.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "restrict" }),
    kind: projectActivityKindEnum("kind").notNull(),
    message: text("message").notNull(),
    fileId: text("file_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("project_activity_project_created_idx").on(table.projectId, table.createdAt),
    index("project_activity_user_idx").on(table.userId),
  ],
);

export const insertProjectActivitySchema = createInsertSchema(projectActivityTable).omit({
  id: true,
  createdAt: true,
});

export type InsertProjectActivity = z.infer<typeof insertProjectActivitySchema>;
export type ProjectActivity = typeof projectActivityTable.$inferSelect;
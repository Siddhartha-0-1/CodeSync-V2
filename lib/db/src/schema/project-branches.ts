import { createInsertSchema } from "drizzle-zod";

import {
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

import { projectsTable } from "./projects";
import { usersTable } from "./users";

import { z } from "zod/v4";


/* =========================================================
   PROJECT BRANCHES
   ========================================================= */

export const projectBranchesTable = pgTable(
  "project_branches",

  {
    id: text("id")
      .primaryKey(),


    projectId: text("project_id")
      .notNull()
      .references(
        () => projectsTable.id,
        {
          onDelete: "cascade",
        }
      ),


    name: text("name")
      .notNull(),


    /*
     * The latest commit on this branch.
     *
     * We intentionally do not add a database
     * foreign-key constraint here because commits
     * themselves belong to branches, which would
     * create a circular relationship.
     */
    headCommitId: text(
      "head_commit_id"
    ),


    createdBy: text("created_by")
      .notNull()
      .references(
        () => usersTable.id,
        {
          onDelete: "restrict",
        }
      ),


    createdAt: timestamp(
      "created_at",
      {
        withTimezone: true,
      }
    )
      .notNull()
      .defaultNow(),


    updatedAt: timestamp(
      "updated_at",
      {
        withTimezone: true,
      }
    )
      .notNull()
      .defaultNow(),

  },


  (table) => [

    /*
     * A project cannot have two branches
     * with the same name.
     */

    uniqueIndex(
      "project_branches_project_name_idx"
    ).on(
      table.projectId,
      table.name
    ),


    index(
      "project_branches_project_idx"
    ).on(
      table.projectId
    ),

  ]

);


/* =========================================================
   INSERT SCHEMA
   ========================================================= */

export const insertProjectBranchSchema =
  createInsertSchema(
    projectBranchesTable
  ).omit({

    id: true,

    createdAt: true,

    updatedAt: true,

  });


/* =========================================================
   TYPES
   ========================================================= */

export type InsertProjectBranch =
  z.infer<
    typeof insertProjectBranchSchema
  >;


export type ProjectBranch =
  typeof projectBranchesTable.$inferSelect;
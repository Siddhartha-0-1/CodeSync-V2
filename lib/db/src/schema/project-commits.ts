import { createInsertSchema } from "drizzle-zod";

import {
  index,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

import { projectBranchesTable }
  from "./project-branches";

import { projectsTable }
  from "./projects";

import { usersTable }
  from "./users";

import { z }
  from "zod/v4";


/* =========================================================
   PROJECT COMMITS
   ========================================================= */

export const projectCommitsTable =
  pgTable(

    "project_commits",

    {

      id: text("id")
        .primaryKey(),


      projectId: text(
        "project_id"
      )
        .notNull()
        .references(
          () => projectsTable.id,
          {
            onDelete: "cascade",
          }
        ),


      branchId: text(
        "branch_id"
      )
        .notNull()
        .references(
          () =>
            projectBranchesTable.id,
          {
            onDelete: "cascade",
          }
        ),


      /*
       * Previous commit.
       *
       * Null means this is the first commit.
       */
      parentCommitId: text(
        "parent_commit_id"
      ),


      /*
       * Short commit title.
       *
       * Example:
       *
       * "Add authentication system"
       */
      message: text(
        "message"
      )
        .notNull(),


      /*
       * Optional longer description.
       */
      description: text(
        "description"
      ),


      /*
       * User who created the commit.
       */
      authorId: text(
        "author_id"
      )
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

    },


    (table) => [

      index(
        "project_commits_project_idx"
      ).on(
        table.projectId
      ),


      index(
        "project_commits_branch_idx"
      ).on(
        table.branchId
      ),


      index(
        "project_commits_parent_idx"
      ).on(
        table.parentCommitId
      ),


      index(
        "project_commits_project_created_idx"
      ).on(
        table.projectId,
        table.createdAt
      ),

    ]

  );


/* =========================================================
   INSERT SCHEMA
   ========================================================= */

export const insertProjectCommitSchema =
  createInsertSchema(
    projectCommitsTable
  ).omit({

    id: true,

    createdAt: true,

  });


/* =========================================================
   TYPES
   ========================================================= */

export type InsertProjectCommit =
  z.infer<
    typeof insertProjectCommitSchema
  >;


export type ProjectCommit =
  typeof projectCommitsTable.$inferSelect;
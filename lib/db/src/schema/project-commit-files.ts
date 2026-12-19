import { createInsertSchema } from "drizzle-zod";

import {
  index,
  pgEnum,
  pgTable,
  text,
  uniqueIndex,
} from "drizzle-orm/pg-core";

import { projectCommitsTable }
  from "./project-commits";

import { z }
  from "zod/v4";


/* =========================================================
   COMMIT FILE TYPE
   ========================================================= */

export const projectCommitFileTypeEnum =
  pgEnum(

    "project_commit_file_type",

    [
      "file",
      "folder",
    ]

  );


/* =========================================================
   PROJECT COMMIT FILES
   ========================================================= */

/*
 * This table stores immutable snapshots.
 *
 * Example:
 *
 * Commit A
 *
 * src/index.ts
 * console.log("Hello")
 *
 *
 * Commit B
 *
 * src/index.ts
 * console.log("Hello World")
 *
 *
 * Both versions remain permanently stored.
 */

export const projectCommitFilesTable =
  pgTable(

    "project_commit_files",

    {

      id: text("id")
        .primaryKey(),


      commitId: text(
        "commit_id"
      )
        .notNull()
        .references(
          () =>
            projectCommitsTable.id,
          {
            onDelete: "cascade",
          }
        ),


      /*
       * Original working-tree file ID.
       *
       * Nullable because the file may later
       * be deleted from the current project.
       */
      originalFileId: text(
        "original_file_id"
      ),


      /*
       * Parent folder ID at the time
       * of the commit.
       */
      parentId: text(
        "parent_id"
      ),


      name: text("name")
        .notNull(),


      path: text("path")
        .notNull(),


      type: projectCommitFileTypeEnum(
        "type"
      )
        .notNull(),


      /*
       * File contents.
       *
       * Folders will normally have null content.
       */
      content: text(
        "content"
      ),

    },


    (table) => [

      /*
       * Prevent duplicate paths inside
       * a single commit.
       */

      uniqueIndex(
        "project_commit_files_commit_path_idx"
      ).on(
        table.commitId,
        table.path
      ),


      index(
        "project_commit_files_commit_idx"
      ).on(
        table.commitId
      ),


      index(
        "project_commit_files_original_idx"
      ).on(
        table.originalFileId
      ),

    ]

  );


/* =========================================================
   INSERT SCHEMA
   ========================================================= */

export const insertProjectCommitFileSchema =
  createInsertSchema(
    projectCommitFilesTable
  ).omit({

    id: true,

  });


/* =========================================================
   TYPES
   ========================================================= */

export type InsertProjectCommitFile =
  z.infer<
    typeof insertProjectCommitFileSchema
  >;


export type ProjectCommitFile =
  typeof projectCommitFilesTable.$inferSelect;
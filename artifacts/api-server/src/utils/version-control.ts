import {
  and,
  asc,
  desc,
  eq,
} from "drizzle-orm";

import {
  db,
  projectBranchesTable,
  projectCommitFilesTable,
  projectCommitsTable,
  projectFilesTable,
  usersTable,
  type ProjectBranch,
  type ProjectCommit,
} from "@workspace/db";


/* =========================================================
   TYPES
   ========================================================= */

export type CommitWithAuthor =
  ProjectCommit & {
    authorName: string;
    authorUsername: string;
  };


/* =========================================================
   BRANCH HELPERS
   ========================================================= */

export async function getProjectBranch(
  projectId: string,
  branchId: string,
): Promise<ProjectBranch | null> {

  const [branch] =
    await db
      .select()
      .from(
        projectBranchesTable,
      )
      .where(
        and(
          eq(
            projectBranchesTable.id,
            branchId,
          ),

          eq(
            projectBranchesTable.projectId,
            projectId,
          ),
        ),
      );


  return branch ?? null;
}


export async function getProjectBranchByName(
  projectId: string,
  name: string,
): Promise<ProjectBranch | null> {

  const [branch] =
    await db
      .select()
      .from(
        projectBranchesTable,
      )
      .where(
        and(
          eq(
            projectBranchesTable.projectId,
            projectId,
          ),

          eq(
            projectBranchesTable.name,
            name,
          ),
        ),
      );


  return branch ?? null;
}


export async function listProjectBranches(
  projectId: string,
): Promise<ProjectBranch[]> {

  return db
    .select()
    .from(
      projectBranchesTable,
    )
    .where(
      eq(
        projectBranchesTable.projectId,
        projectId,
      ),
    )
    .orderBy(
      asc(
        projectBranchesTable.createdAt,
      ),
    );
}


/* =========================================================
   COMMIT HELPERS
   ========================================================= */

export async function getProjectCommit(
  projectId: string,
  commitId: string,
): Promise<CommitWithAuthor | null> {

  const [row] =
    await db
      .select({

        commit:
          projectCommitsTable,

        author:
          usersTable,

      })

      .from(
        projectCommitsTable,
      )

      .innerJoin(

        usersTable,

        eq(
          usersTable.id,
          projectCommitsTable.authorId,
        ),

      )

      .where(

        and(

          eq(
            projectCommitsTable.id,
            commitId,
          ),

          eq(
            projectCommitsTable.projectId,
            projectId,
          ),

        ),

      );


  if (!row) {
    return null;
  }


  return {

    ...row.commit,

    authorName:
      row.author.name,

    authorUsername:
      row.author.username,

  };
}


export async function listProjectCommits(
  projectId: string,
  branchId?: string,
): Promise<CommitWithAuthor[]> {

  const whereClause =
    branchId
      ? and(

          eq(
            projectCommitsTable.projectId,
            projectId,
          ),

          eq(
            projectCommitsTable.branchId,
            branchId,
          ),

        )

      : eq(
          projectCommitsTable.projectId,
          projectId,
        );


  const rows =
    await db
      .select({

        commit:
          projectCommitsTable,

        author:
          usersTable,

      })

      .from(
        projectCommitsTable,
      )

      .innerJoin(

        usersTable,

        eq(
          usersTable.id,
          projectCommitsTable.authorId,
        ),

      )

      .where(
        whereClause,
      )

      .orderBy(

        desc(
          projectCommitsTable.createdAt,
        ),

      );


  return rows.map(
    (row) => ({

      ...row.commit,

      authorName:
        row.author.name,

      authorUsername:
        row.author.username,

    }),
  );
}


/* =========================================================
   SERIALIZERS
   ========================================================= */

export function serializeProjectBranch(
  branch: ProjectBranch,
) {

  return {

    id:
      branch.id,

    projectId:
      branch.projectId,

    name:
      branch.name,

    headCommitId:
      branch.headCommitId,

    createdBy:
      branch.createdBy,

    createdAt:
      branch.createdAt.toISOString(),

    updatedAt:
      branch.updatedAt.toISOString(),

  };
}


export function serializeProjectCommit(
  commit: CommitWithAuthor,
) {

  return {

    id:
      commit.id,

    projectId:
      commit.projectId,

    branchId:
      commit.branchId,

    parentCommitId:
      commit.parentCommitId,

    message:
      commit.message,

    description:
      commit.description,

    authorId:
      commit.authorId,

    authorName:
      commit.authorName,

    authorUsername:
      commit.authorUsername,

    createdAt:
      commit.createdAt.toISOString(),

  };
}


/* =========================================================
   CREATE COMMIT SNAPSHOT
   ========================================================= */

export async function createCommitSnapshot(
  projectId: string,
  branchId: string,
  authorId: string,
  message: string,
  description?: string | null,
) {

  return db.transaction(
    async (
      tx,
    ) => {

      /*
       * Load the branch.
       */
      const [branch] =
        await tx
          .select()
          .from(
            projectBranchesTable,
          )
          .where(

            and(

              eq(
                projectBranchesTable.id,
                branchId,
              ),

              eq(
                projectBranchesTable.projectId,
                projectId,
              ),

            ),

          );


      if (!branch) {
        throw new Error(
          "Branch not found",
        );
      }


      /*
       * Create commit.
       *
       * The current branch HEAD becomes
       * the parent commit.
       */
      const commitId =
        crypto.randomUUID();


      const now =
        new Date();


      const [commit] =
        await tx
          .insert(
            projectCommitsTable,
          )
          .values({

            id:
              commitId,

            projectId,

            branchId,

            parentCommitId:
              branch.headCommitId,

            message:
              message.trim(),

            description:
              description?.trim() ||
              null,

            authorId,

            createdAt:
              now,

          })

          .returning();


      /*
       * Load current project working tree.
       */
      const files =
        await tx
          .select()
          .from(
            projectFilesTable,
          )
          .where(

            eq(
              projectFilesTable.projectId,
              projectId,
            ),

          )

          .orderBy(

            asc(
              projectFilesTable.path,
            ),

          );


      /*
       * Copy working tree into immutable
       * commit snapshot.
       */
      if (
        files.length > 0
      ) {

        await tx
          .insert(
            projectCommitFilesTable,
          )
          .values(

            files.map(
              (
                file,
              ) => ({

                id:
                  crypto.randomUUID(),

                commitId:
                  commit.id,

                originalFileId:
                  file.id,

                parentId:
                  file.parentId,

                name:
                  file.name,

                path:
                  file.path,

                type:
                  file.type,

                content:
                  file.content,

              }),
            ),

          );

      }


      /*
       * Move branch HEAD to
       * the newly created commit.
       */
      await tx
        .update(
          projectBranchesTable,
        )
        .set({

          headCommitId:
            commit.id,

          updatedAt:
            now,

        })

        .where(

          eq(
            projectBranchesTable.id,
            branchId,
          ),

        );


      return {

        commit,

        files,

      };

    },
  );

}


/* =========================================================
   COMMIT FILES
   ========================================================= */

export async function getCommitFiles(
  commitId: string,
) {

  return db
    .select()
    .from(
      projectCommitFilesTable,
    )
    .where(

      eq(
        projectCommitFilesTable.commitId,
        commitId,
      ),

    )
    .orderBy(

      asc(
        projectCommitFilesTable.path,
      ),

    );
}
/* =========================================================
   BRANCH CHECKOUT
   ========================================================= */

/*
 * Restore the project working tree from the HEAD commit
 * of the selected branch.
 *
 * The working tree is stored in project_files.
 *
 * Commit snapshots are stored in project_commit_files.
 *
 * When a branch is checked out:
 *
 *   1. Load the selected branch.
 *   2. Load its HEAD commit snapshot.
 *   3. Remove the current working tree.
 *   4. Restore the selected snapshot.
 *   5. Preserve the folder hierarchy.
 *
 * project_files IDs are regenerated because they represent
 * the current working tree.
 *
 * The immutable snapshot IDs remain unchanged.
 */
export async function checkoutProjectBranch(
  projectId: string,
  branchId: string,
  actorId: string,
) {

  return db.transaction(
    async (
      tx,
    ) => {

      /* =====================================================
         LOAD BRANCH
         ===================================================== */

      const [branch] =
        await tx
          .select()
          .from(
            projectBranchesTable,
          )
          .where(

            and(

              eq(
                projectBranchesTable.id,
                branchId,
              ),

              eq(
                projectBranchesTable.projectId,
                projectId,
              ),

            ),

          );


      if (!branch) {

        throw new Error(
          "Branch not found",
        );

      }


      /* =====================================================
         LOAD BRANCH HEAD SNAPSHOT
         ===================================================== */

      const snapshotFiles =
        branch.headCommitId

          ? await tx
              .select()
              .from(
                projectCommitFilesTable,
              )
              .where(

                eq(
                  projectCommitFilesTable.commitId,
                  branch.headCommitId,
                ),

              )
              .orderBy(

                asc(
                  projectCommitFilesTable.path,
                ),

              )

          : [];


      /* =====================================================
         DELETE CURRENT WORKING TREE
         ===================================================== */

      await tx
        .delete(
          projectFilesTable,
        )
        .where(

          eq(
            projectFilesTable.projectId,
            projectId,
          ),

        );


      /*
       * A branch without commits has no snapshot.
       *
       * Therefore the checked out working tree
       * should be empty.
       */
      if (
        snapshotFiles.length === 0
      ) {

        return {

          branch,

          files: [],

        };

      }


      /* =====================================================
         CREATE NEW WORKING TREE IDs
         ===================================================== */

      /*
       * Snapshot parentId refers to the original file/folder ID
       * that existed when the commit was created.
       *
       * We create new working-tree IDs and maintain:
       *
       * snapshot originalFileId
       *
       *        ↓
       *
       * new project_files ID
       */
      const originalIdToNewId =
        new Map<
          string,
          string
        >();


      for (
        const snapshotFile
        of snapshotFiles
      ) {

        if (
          snapshotFile.originalFileId
        ) {

          originalIdToNewId.set(

            snapshotFile.originalFileId,

            crypto.randomUUID(),

          );

        }

      }


      /* =====================================================
         RESTORE SNAPSHOT
         ===================================================== */

      const now =
        new Date();


      const restoredValues =
        snapshotFiles.map(
          (
            snapshotFile,
          ) => {


            /*
             * Get the new working-tree ID.
             */
            const restoredId =
              snapshotFile.originalFileId

                ? (
                    originalIdToNewId.get(
                      snapshotFile.originalFileId,
                    )
                  )

                : undefined;


            /*
             * Restore the parent relationship.
             *
             * Snapshot:
             *
             * src
             *   originalFileId = folder-old
             *
             * src/index.ts
             *   parentId = folder-old
             *
             * Restored:
             *
             * src
             *   id = folder-new
             *
             * src/index.ts
             *   parentId = folder-new
             */
            const restoredParentId =
              snapshotFile.parentId

                ? (
                    originalIdToNewId.get(
                      snapshotFile.parentId,
                    ) ??
                    null
                  )

                : null;


            return {

              id:
                restoredId ??
                crypto.randomUUID(),

              projectId,

              parentId:
                restoredParentId,

              name:
                snapshotFile.name,

              path:
                snapshotFile.path,

              type:
                snapshotFile.type,

              content:
                snapshotFile.content,

              createdBy:
                actorId,

              updatedBy:
                actorId,

              createdAt:
                now,

              updatedAt:
                now,

            };

          },
        );


      await tx
        .insert(
          projectFilesTable,
        )
        .values(
          restoredValues,
        );


      /* =====================================================
         LOAD RESTORED WORKING TREE
         ===================================================== */

      const restoredFiles =
        await tx
          .select()
          .from(
            projectFilesTable,
          )
          .where(

            eq(
              projectFilesTable.projectId,
              projectId,
            ),

          )
          .orderBy(

            asc(
              projectFilesTable.path,
            ),

          );


      /* =====================================================
         RETURN CHECKOUT RESULT
         ===================================================== */

      return {

        branch,

        files:
          restoredFiles,

      };

    },
  );

}

/* =========================================================
   BRANCH VALIDATION
   ========================================================= */

export function normalizeBranchName(
  name: string,
): string | null {

  const normalized =
    name.trim();


  if (!normalized) {
    return null;
  }


  if (
    normalized.length >
    120
  ) {
    return null;
  }


  /*
   * Keep branch names safe.
   */
  if (
    normalized.includes(
      "..",
    ) ||

    normalized.startsWith(
      "/",
    ) ||

    normalized.endsWith(
      "/",
    ) ||

    normalized.includes(
      "//",
    )
  ) {
    return null;
  }


  return normalized;
}
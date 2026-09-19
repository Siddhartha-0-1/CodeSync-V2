import {
  Router,
  type IRouter,
} from "express";

import { recordProjectActivity }
  from "../../utils/project-activity";

import { findUserById }
  from "../../utils/workspaces";

import {
  and,
  eq,
} from "drizzle-orm";

import {
  db,
  projectBranchesTable,
} from "@workspace/db";

import {
  requireAuth,
  type AuthenticatedRequest,
  userId,
} from "../../middleware/auth";

import {
  sendError,
} from "../../utils/api";

import {
  canEditProject,
  getProjectContext,
} from "../../utils/projects";

import {
  checkoutProjectBranch,
  createCommitSnapshot,
  getCommitFiles,
  getProjectBranch,
  getProjectBranchByName,
  getProjectCommit,
  listProjectBranches,
  listProjectCommits,
  normalizeBranchName,
  serializeProjectBranch,
  serializeProjectCommit,
} from "../../utils/version-control";


const router: IRouter =
  Router();


/* =========================================================
   ROUTE PARAMETER HELPER

   Express params may be typed as:

   string | string[]

   This helper safely converts them to a single string.
   ========================================================= */

function getRouteParam(
  value:
    | string
    | string[]
    | undefined,
): string | null {

  if (
    typeof value !==
    "string"
  ) {
    return null;
  }


  const normalized =
    value.trim();


  return (
    normalized ||
    null
  );

}


/* =========================================================
   GET PROJECT BRANCHES
   ========================================================= */

router.get(
  "/projects/:projectId/branches",

  requireAuth,

  async (
    req: AuthenticatedRequest,
    res,
  ): Promise<void> => {

    const projectId =
      getRouteParam(
        req.params.projectId,
      );


    if (!projectId) {

      sendError(
        res,
        400,
        "Project ID is required",
      );

      return;

    }


    const context =
      await getProjectContext(
        projectId,
        userId(req),
      );


    if (!context) {

      sendError(
        res,
        404,
        "Project not found",
      );

      return;

    }


    const branches =
      await listProjectBranches(
        projectId,
      );


    res.json({

      success:
        true,

      message:
        "Project branches loaded",

      data:
        branches.map(
          serializeProjectBranch,
        ),

    });

  },
);

/* =========================================================
   GET COMMITS FOR A PROJECT BRANCH
   ========================================================= */

router.get(
  "/projects/:projectId/branches/:branchId/commits",

  requireAuth,

  async (
    req: AuthenticatedRequest,
    res,
  ): Promise<void> => {

    const projectId =
      getRouteParam(
        req.params.projectId,
      );


    const branchId =
      getRouteParam(
        req.params.branchId,
      );


    /* =====================================================
       VALIDATE PARAMETERS
       ===================================================== */

    if (!projectId) {

      sendError(
        res,
        400,
        "Project ID is required",
      );

      return;

    }


    if (!branchId) {

      sendError(
        res,
        400,
        "Branch ID is required",
      );

      return;

    }


    /* =====================================================
       VALIDATE PROJECT ACCESS
       ===================================================== */

    const context =
      await getProjectContext(
        projectId,
        userId(req),
      );


    if (!context) {

      sendError(
        res,
        404,
        "Project not found",
      );

      return;

    }


    /* =====================================================
       VALIDATE BRANCH
       ===================================================== */

    const branch =
      await getProjectBranch(
        projectId,
        branchId,
      );


    if (!branch) {

      sendError(
        res,
        404,
        "Branch not found",
      );

      return;

    }


    /* =====================================================
       LOAD COMMITS
       ===================================================== */

    const commits =
      await listProjectCommits(
        projectId,
        branchId,
      );


    /* =====================================================
       RESPONSE
       ===================================================== */

    res.json({

      success:
        true,

      message:
        "Project branch commits loaded",

      data:

        commits.map(
          serializeProjectCommit,
        ),

    });

  },
);

/* =========================================================
   CREATE BRANCH
   ========================================================= */

router.post(
  "/projects/:projectId/branches",

  requireAuth,

  async (
    req: AuthenticatedRequest,
    res,
  ): Promise<void> => {

    const projectId =
      getRouteParam(
        req.params.projectId,
      );


    if (!projectId) {

      sendError(
        res,
        400,
        "Project ID is required",
      );

      return;

    }


    const context =
      await getProjectContext(
        projectId,
        userId(req),
      );


    if (!context) {

      sendError(
        res,
        404,
        "Project not found",
      );

      return;

    }


    if (
      !canEditProject(
        context.role,
      )
    ) {

      sendError(
        res,
        403,
        "You do not have permission to create branches",
      );

      return;

    }


    const name =
      typeof req.body?.name ===
      "string"

        ? normalizeBranchName(
            req.body.name,
          )

        : null;


    if (!name) {

      sendError(
        res,
        400,
        "A valid branch name is required",
      );

      return;

    }


    const existing =
      await getProjectBranchByName(
        projectId,
        name,
      );


    if (existing) {

      sendError(
        res,
        409,
        "A branch with this name already exists",
      );

      return;

    }


    /*
     * Source branch.
     *
     * By default, use main.
     */
    const sourceBranchId =
      typeof req.body?.sourceBranchId ===
      "string"

        ? req.body.sourceBranchId.trim()

        : null;


    let headCommitId:
      string | null =
      null;


    if (sourceBranchId) {

      const sourceBranch =
        await getProjectBranch(
          projectId,
          sourceBranchId,
        );


      if (!sourceBranch) {

        sendError(
          res,
          404,
          "Source branch not found",
        );

        return;

      }


      headCommitId =
        sourceBranch.headCommitId;

    } else {

      const mainBranch =
        await getProjectBranchByName(
          projectId,
          "main",
        );


      headCommitId =
        mainBranch?.headCommitId ??
        null;

    }


    const now =
      new Date();


    const [branch] =
      await db
        .insert(
          projectBranchesTable,
        )
        .values({

          id:
            crypto.randomUUID(),

          projectId:
            projectId,

          name:
            name,

          headCommitId:
            headCommitId,

          createdBy:
            userId(req),

          createdAt:
            now,

          updatedAt:
            now,

        })

        .returning();


    res
      .status(201)
      .json({

        success:
          true,

        message:
          "Branch created",

        data:
          serializeProjectBranch(
            branch,
          ),

      });

  },
);

/* =========================================================
   CHECKOUT BRANCH
   ========================================================= */

router.post(
  "/projects/:projectId/branches/:branchId/checkout",

  requireAuth,

  async (
    req: AuthenticatedRequest,
    res,
  ): Promise<void> => {

    const projectId =
      getRouteParam(
        req.params.projectId,
      );


    const branchId =
      getRouteParam(
        req.params.branchId,
      );


    /* =====================================================
       VALIDATE PARAMETERS
       ===================================================== */

    if (!projectId) {

      sendError(
        res,
        400,
        "Project ID is required",
      );

      return;

    }


    if (!branchId) {

      sendError(
        res,
        400,
        "Branch ID is required",
      );

      return;

    }


    /* =====================================================
       VALIDATE PROJECT ACCESS
       ===================================================== */

    const context =
      await getProjectContext(
        projectId,
        userId(req),
      );


    if (!context) {

      sendError(
        res,
        404,
        "Project not found",
      );

      return;

    }


    /*
     * Checking out a branch changes the
     * project's current working tree.
     *
     * Therefore read-only collaborators
     * cannot perform checkout.
     */
    if (
      !canEditProject(
        context.role,
      )
    ) {

      sendError(
        res,
        403,
        "You do not have permission to checkout branches",
      );

      return;

    }


    /* =====================================================
       CHECKOUT
       ===================================================== */

    try {

      const result =
        await checkoutProjectBranch(

          projectId,

          branchId,

          userId(req),

        );
        const user =
  await findUserById(
    userId(req),
  );


const actorName =
  user?.name ??
  "A collaborator";


await recordProjectActivity({

  projectId:
    projectId,

  userId:
    userId(req),

  kind:
    "branch_checked_out",

  message:
    `${actorName} checked out ${result.branch.name}`,

});
        


      /* ===================================================
         RESPONSE
         =================================================== */

      res.json({

        success:
          true,

        message:
          "Branch checked out",

        data: {

          branch:
            serializeProjectBranch(
              result.branch,
            ),

          files:

            result.files.map(
              (
                file,
              ) => ({

                id:
                  file.id,

                projectId:
                  file.projectId,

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

                createdBy:
                  file.createdBy,

                updatedBy:
                  file.updatedBy,

                createdAt:
                  file.createdAt.toISOString(),

                updatedAt:
                  file.updatedAt.toISOString(),

              }),
            ),

        },

      });

    } catch (
      error
    ) {

      req.log?.error(

        {
          error,
          projectId,
          branchId,
        },

        "Unable to checkout project branch",

      );


      const message =

        error instanceof Error

          ? error.message

          : "Unable to checkout branch";


      if (
        message ===
        "Branch not found"
      ) {

        sendError(
          res,
          404,
          message,
        );

        return;

      }


      sendError(
        res,
        500,
        "Unable to checkout branch",
      );

    }

  },
);


/* =========================================================
   DELETE BRANCH
   ========================================================= */

router.delete(
  "/projects/:projectId/branches/:branchId",

  requireAuth,

  async (
    req: AuthenticatedRequest,
    res,
  ): Promise<void> => {

    const projectId =
      getRouteParam(
        req.params.projectId,
      );


    const branchId =
      getRouteParam(
        req.params.branchId,
      );


    if (!projectId) {

      sendError(
        res,
        400,
        "Project ID is required",
      );

      return;

    }


    if (!branchId) {

      sendError(
        res,
        400,
        "Branch ID is required",
      );

      return;

    }


    const context =
      await getProjectContext(
        projectId,
        userId(req),
      );


    if (!context) {

      sendError(
        res,
        404,
        "Project not found",
      );

      return;

    }


    if (
      !canEditProject(
        context.role,
      )
    ) {

      sendError(
        res,
        403,
        "You do not have permission to delete branches",
      );

      return;

    }


    const branch =
      await getProjectBranch(
        projectId,
        branchId,
      );


    if (!branch) {

      sendError(
        res,
        404,
        "Branch not found",
      );

      return;

    }


    /*
     * Protect main.
     */
    if (
      branch.name ===
      "main"
    ) {

      sendError(
        res,
        400,
        "The main branch cannot be deleted",
      );

      return;

    }


    await db
      .delete(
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


    res.sendStatus(
      204,
    );

  },
);


/* =========================================================
   LIST COMMITS
   ========================================================= */

router.get(
  "/projects/:projectId/commits",

  requireAuth,

  async (
    req: AuthenticatedRequest,
    res,
  ): Promise<void> => {

    const projectId =
      getRouteParam(
        req.params.projectId,
      );


    if (!projectId) {

      sendError(
        res,
        400,
        "Project ID is required",
      );

      return;

    }


    const context =
      await getProjectContext(
        projectId,
        userId(req),
      );


    if (!context) {

      sendError(
        res,
        404,
        "Project not found",
      );

      return;

    }


    const branchId =
      typeof req.query.branchId ===
      "string"

        ? req.query.branchId.trim()

        : undefined;


    if (branchId) {

      const branch =
        await getProjectBranch(
          projectId,
          branchId,
        );


      if (!branch) {

        sendError(
          res,
          404,
          "Branch not found",
        );

        return;

      }

    }


    const commits =
      await listProjectCommits(
        projectId,
        branchId,
      );


    res.json({

      success:
        true,

      message:
        "Project commits loaded",

      data:
        commits.map(
          serializeProjectCommit,
        ),

    });

  },
);


/* =========================================================
   CREATE COMMIT
   ========================================================= */

router.post(
  "/projects/:projectId/commits",

  requireAuth,

  async (
    req: AuthenticatedRequest,
    res,
  ): Promise<void> => {

    const projectId =
      getRouteParam(
        req.params.projectId,
      );


    if (!projectId) {

      sendError(
        res,
        400,
        "Project ID is required",
      );

      return;

    }


    const context =
      await getProjectContext(
        projectId,
        userId(req),
      );


    if (!context) {

      sendError(
        res,
        404,
        "Project not found",
      );

      return;

    }


    if (
      !canEditProject(
        context.role,
      )
    ) {

      sendError(
        res,
        403,
        "You do not have permission to create commits",
      );

      return;

    }


    const branchId =
      typeof req.body?.branchId ===
      "string"

        ? req.body.branchId.trim()

        : null;


    const message =
      typeof req.body?.message ===
      "string"

        ? req.body.message.trim()

        : "";


    const description =
      typeof req.body?.description ===
      "string"

        ? req.body.description.trim()

        : null;


    if (!branchId) {

      sendError(
        res,
        400,
        "Branch ID is required",
      );

      return;

    }


    if (!message) {

      sendError(
        res,
        400,
        "Commit message is required",
      );

      return;

    }


    if (
      message.length >
      500
    ) {

      sendError(
        res,
        400,
        "Commit message is too long",
      );

      return;

    }


    const branch =
      await getProjectBranch(
        projectId,
        branchId,
      );


    if (!branch) {

      sendError(
        res,
        404,
        "Branch not found",
      );

      return;

    }


    try {

      const result =
        await createCommitSnapshot(

          projectId,

          branchId,

          userId(req),

          message,

          description,

        );


      const commit =
        await getProjectCommit(

          projectId,

          result.commit.id,

        );


      if (!commit) {

        sendError(
          res,
          500,
          "Commit was created but could not be loaded",
        );

        return;

      }


      res
        .status(201)
        .json({

          success:
            true,

          message:
            "Commit created",

          data:
            serializeProjectCommit(
              commit,
            ),

        });

    } catch (
      error
    ) {

      req.log?.error(
        {
          error,
        },
        "Unable to create project commit",
      );


      sendError(
        res,
        500,
        "Unable to create commit",
      );

    }

  },
);


/* =========================================================
   GET COMMIT DETAILS
   ========================================================= */

router.get(
  "/projects/:projectId/commits/:commitId",

  requireAuth,

  async (
    req: AuthenticatedRequest,
    res,
  ): Promise<void> => {

    const projectId =
      getRouteParam(
        req.params.projectId,
      );


    const commitId =
      getRouteParam(
        req.params.commitId,
      );


    if (!projectId) {

      sendError(
        res,
        400,
        "Project ID is required",
      );

      return;

    }


    if (!commitId) {

      sendError(
        res,
        400,
        "Commit ID is required",
      );

      return;

    }


    const context =
      await getProjectContext(
        projectId,
        userId(req),
      );


    if (!context) {

      sendError(
        res,
        404,
        "Project not found",
      );

      return;

    }


    const commit =
      await getProjectCommit(
        projectId,
        commitId,
      );


    if (!commit) {

      sendError(
        res,
        404,
        "Commit not found",
      );

      return;

    }


    const files =
      await getCommitFiles(
        commitId,
      );


    res.json({

      success:
        true,

      message:
        "Commit loaded",

      data: {

        ...serializeProjectCommit(
          commit,
        ),

        files:
          files.map(
            (
              file,
            ) => ({

              id:
                file.id,

              originalFileId:
                file.originalFileId,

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

      },

    });

  },
);


/* =========================================================
   DELETE COMMIT

   Intentionally not implemented.

   Commits are immutable history.
   ========================================================= */


/* =========================================================
   EXPORT
   ========================================================= */

export default router;
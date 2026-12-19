import { eq } from "drizzle-orm";
import { Router, type IRouter } from "express";

import {
  CreateProjectBody,
  CreateProjectResponse,
  DeleteProjectParams,
  GetProjectParams,
  GetProjectResponse,
  ListProjectsParams,
  ListProjectsResponse,
  UpdateProjectBody,
  UpdateProjectParams,
  UpdateProjectResponse,
} from "@workspace/api-zod";

import {
  db,
  projectBranchesTable,
  projectsTable,
  usersTable,
  workspacesTable,
} from "@workspace/db";

import {
  requireAuth,
  type AuthenticatedRequest,
  userId,
} from "../../middleware/auth";

import {
  sendError,
  validationErrors,
} from "../../utils/api";

import {
  serializeProject,
} from "../../utils/serializers";

import {
  getWorkspaceAccess,
} from "../../utils/workspaces";

import {
  createStarterFiles,
} from "../../utils/project-files";

import {
  recordProjectActivity,
} from "../../utils/project-activity";

const router: IRouter = Router();


async function projectRow(
  projectId: string,
) {
  const [row] = await db
    .select({
      project: projectsTable,
      workspace: workspacesTable,
      creator: usersTable,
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
    .where(
      eq(
        projectsTable.id,
        projectId,
      ),
    );

  return row;
}


/* =========================================================
   CREATE PROJECT
   ========================================================= */

router.post(
  "/workspaces/:workspaceId/projects",

  requireAuth,

  async (
    req: AuthenticatedRequest,
    res,
  ): Promise<void> => {

    const params =
      ListProjectsParams.safeParse(
        req.params,
      );

    const parsed =
      CreateProjectBody.safeParse(
        req.body,
      );


    if (
      !params.success ||
      !parsed.success
    ) {

      sendError(
        res,
        400,
        "Please correct the highlighted fields",
        [
          ...(
            params.success
              ? []
              : validationErrors(
                  params.error,
                )
          ),

          ...(
            parsed.success
              ? []
              : validationErrors(
                  parsed.error,
                )
          ),
        ],
      );

      return;
    }


    const access =
      await getWorkspaceAccess(
        params.data.workspaceId,
        userId(req),
      );


    if (!access) {

      sendError(
        res,
        404,
        "Workspace not found",
      );

      return;
    }


    if (
      access.role === "MEMBER"
    ) {

      sendError(
        res,
        403,
        "Only owners and admins can create projects",
      );

      return;
    }


    const now =
      new Date();


    /*
     * Create the project and its default
     * `main` branch atomically.
     */
    const project =
      await db.transaction(
        async (tx) => {

          const projectId =
            crypto.randomUUID();


          const [createdProject] =
            await tx
              .insert(
                projectsTable,
              )
              .values({
                id: projectId,

                name:
                  parsed.data.name.trim(),

                description:
                  parsed.data.description
                    ?.trim() || null,

                workspaceId:
                  params.data.workspaceId,

                createdBy:
                  userId(req),
              })
              .returning();


          /*
           * Every new project starts with
           * the default `main` branch.
           */
          await tx
            .insert(
              projectBranchesTable,
            )
            .values({

              id:
                crypto.randomUUID(),

              projectId:
                createdProject.id,

              name:
                "main",

              headCommitId:
                null,

              createdBy:
                userId(req),

              createdAt:
                now,

              updatedAt:
                now,

            });


          return createdProject;
        },
      );


    /*
     * Create initial working-tree files.
     */
    await createStarterFiles(
      project.id,
      userId(req),
    );


    const row =
      await projectRow(
        project.id,
      );


    if (!row) {

      sendError(
        res,
        500,
        "Project was created but could not be loaded",
      );

      return;
    }


    await recordProjectActivity({

      projectId:
        project.id,

      userId:
        userId(req),

      kind:
        "file_created",

      message:
        `${row.creator.name} created starter files`,

    });


    res
      .status(201)
      .json(

        CreateProjectResponse.parse({

          success:
            true,

          message:
            "Project created",

          data:
            serializeProject(

              row.project,

              row.workspace.name,

              row.creator.name,

            ),

        }),

      );

  },
);


/* =========================================================
   LIST PROJECTS
   ========================================================= */

router.get(
  "/workspaces/:workspaceId/projects",

  requireAuth,

  async (
    req: AuthenticatedRequest,
    res,
  ): Promise<void> => {

    const params =
      ListProjectsParams.safeParse(
        req.params,
      );


    if (!params.success) {

      sendError(
        res,
        400,
        "Invalid workspace ID",
        validationErrors(
          params.error,
        ),
      );

      return;
    }


    const access =
      await getWorkspaceAccess(
        params.data.workspaceId,
        userId(req),
      );


    if (!access) {

      sendError(
        res,
        404,
        "Workspace not found",
      );

      return;
    }


    const rows =
      await db
        .select({

          project:
            projectsTable,

          workspace:
            workspacesTable,

          creator:
            usersTable,

        })

        .from(
          projectsTable,
        )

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

        .where(

          eq(
            projectsTable.workspaceId,
            params.data.workspaceId,
          ),

        )

        .orderBy(
          projectsTable.updatedAt,
        );


    res.json(

      ListProjectsResponse.parse({

        success:
          true,

        message:
          "Projects loaded",

        data:
          rows
            .reverse()
            .map(
              (row) =>
                serializeProject(

                  row.project,

                  row.workspace.name,

                  row.creator.name,

                ),
            ),

      }),

    );

  },
);


/* =========================================================
   GET PROJECT
   ========================================================= */

router.get(
  "/projects/:projectId",

  requireAuth,

  async (
    req: AuthenticatedRequest,
    res,
  ): Promise<void> => {

    const params =
      GetProjectParams.safeParse(
        req.params,
      );


    if (!params.success) {

      sendError(
        res,
        400,
        "Invalid project ID",
        validationErrors(
          params.error,
        ),
      );

      return;
    }


    const row =
      await projectRow(
        params.data.projectId,
      );


    if (
      !row ||
      !(
        await getWorkspaceAccess(
          row.project.workspaceId,
          userId(req),
        )
      )
    ) {

      sendError(
        res,
        404,
        "Project not found",
      );

      return;
    }


    res.json(

      GetProjectResponse.parse({

        success:
          true,

        message:
          "Project loaded",

        data:
          serializeProject(

            row.project,

            row.workspace.name,

            row.creator.name,

          ),

      }),

    );

  },
);


/* =========================================================
   UPDATE PROJECT
   ========================================================= */

router.patch(
  "/projects/:projectId",

  requireAuth,

  async (
    req: AuthenticatedRequest,
    res,
  ): Promise<void> => {

    const params =
      UpdateProjectParams.safeParse(
        req.params,
      );

    const parsed =
      UpdateProjectBody.safeParse(
        req.body,
      );


    if (
      !params.success ||
      !parsed.success
    ) {

      sendError(
        res,
        400,
        "Please correct the highlighted fields",
        [

          ...(
            params.success
              ? []
              : validationErrors(
                  params.error,
                )
          ),

          ...(
            parsed.success
              ? []
              : validationErrors(
                  parsed.error,
                )
          ),

        ],
      );

      return;
    }


    const row =
      await projectRow(
        params.data.projectId,
      );


    if (!row) {

      sendError(
        res,
        404,
        "Project not found",
      );

      return;
    }


    const access =
      await getWorkspaceAccess(
        row.project.workspaceId,
        userId(req),
      );


    if (!access) {

      sendError(
        res,
        404,
        "Project not found",
      );

      return;
    }


    if (
      row.project.createdBy !==
        userId(req) &&

      ![
        "OWNER",
        "ADMIN",
      ].includes(
        access.role,
      )
    ) {

      sendError(
        res,
        403,
        "You do not have permission to update this project",
      );

      return;
    }


    await db
      .update(
        projectsTable,
      )
      .set({

        ...(
          parsed.data.name === undefined
            ? {}
            : {
                name:
                  parsed.data.name.trim(),
              }
        ),

        ...(
          parsed.data.description === undefined
            ? {}
            : {
                description:
                  parsed.data.description
                    ?.trim() || null,
              }
        ),

        updatedAt:
          new Date(),

      })

      .where(

        eq(
          projectsTable.id,
          params.data.projectId,
        ),

      );


    const updated =
      await projectRow(
        params.data.projectId,
      );


    if (!updated) {

      sendError(
        res,
        404,
        "Project not found",
      );

      return;
    }


    res.json(

      UpdateProjectResponse.parse({

        success:
          true,

        message:
          "Project updated",

        data:
          serializeProject(

            updated.project,

            updated.workspace.name,

            updated.creator.name,

          ),

      }),

    );

  },
);


/* =========================================================
   DELETE PROJECT
   ========================================================= */

router.delete(
  "/projects/:projectId",

  requireAuth,

  async (
    req: AuthenticatedRequest,
    res,
  ): Promise<void> => {

    const params =
      DeleteProjectParams.safeParse(
        req.params,
      );


    if (!params.success) {

      sendError(
        res,
        400,
        "Invalid project ID",
        validationErrors(
          params.error,
        ),
      );

      return;
    }


    const row =
      await projectRow(
        params.data.projectId,
      );


    if (!row) {

      sendError(
        res,
        404,
        "Project not found",
      );

      return;
    }


    const access =
      await getWorkspaceAccess(
        row.project.workspaceId,
        userId(req),
      );


    if (!access) {

      sendError(
        res,
        404,
        "Project not found",
      );

      return;
    }


    if (
      row.project.createdBy !==
        userId(req) &&

      ![
        "OWNER",
        "ADMIN",
      ].includes(
        access.role,
      )
    ) {

      sendError(
        res,
        403,
        "You do not have permission to delete this project",
      );

      return;
    }


    await db
      .delete(
        projectsTable,
      )
      .where(

        eq(
          projectsTable.id,
          params.data.projectId,
        ),

      );


    res.sendStatus(
      204,
    );

  },
);


export default router;
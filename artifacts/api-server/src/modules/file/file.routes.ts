import { and, eq, inArray } from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  CreateProjectFileBody,
  CreateProjectFileParams,
  CreateProjectFileResponse,
  DeleteProjectFileParams,
  ListProjectFilesParams,
  ListProjectFilesResponse,
  UpdateProjectFileBody,
  UpdateProjectFileParams,
  UpdateProjectFileResponse,
} from "@workspace/api-zod";
import { db, projectFilesTable } from "@workspace/db";
import { requireAuth, type AuthenticatedRequest, userId } from "../../middleware/auth";
import { sendError, validationErrors } from "../../utils/api";
import {
  filePath,
  getParentFile,
  getProjectFile,
  serializeFile,
  validateFileName,
} from "../../utils/project-files";
import { recordProjectActivity } from "../../utils/project-activity";
import { canEditProject, getProjectContext } from "../../utils/projects";
import { findUserById } from "../../utils/workspaces";
import { broadcastProjectEvent } from "../../socket";

const router: IRouter = Router();

async function fileRows(projectId: string) {
  return db
    .select()
    .from(projectFilesTable)
    .where(eq(projectFilesTable.projectId, projectId))
    .orderBy(projectFilesTable.path);
}

router.get(
  "/projects/:projectId/files",
  requireAuth,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const params = ListProjectFilesParams.safeParse(req.params);
    if (!params.success) {
      sendError(res, 400, "Invalid project ID", validationErrors(params.error));
      return;
    }
    const context = await getProjectContext(params.data.projectId, userId(req));
    if (!context) {
      sendError(res, 404, "Project not found");
      return;
    }
    const files = await fileRows(params.data.projectId);
    res.json(ListProjectFilesResponse.parse({
      success: true,
      message: "Project files loaded",
      data: files.map(serializeFile),
    }));
  },
);

router.post(
  "/projects/:projectId/files",
  requireAuth,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const params = CreateProjectFileParams.safeParse(req.params);
    const parsed = CreateProjectFileBody.safeParse(req.body);
    if (!params.success || !parsed.success) {
      sendError(res, 400, "Please correct the highlighted fields", [
        ...(params.success ? [] : validationErrors(params.error)),
        ...(parsed.success ? [] : validationErrors(parsed.error)),
      ]);
      return;
    }
    const context = await getProjectContext(params.data.projectId, userId(req));
    if (!context) {
      sendError(res, 404, "Project not found");
      return;
    }
    if (!canEditProject(context.role)) {
      sendError(res, 403, "You have read-only access to this project");
      return;
    }
    const name = validateFileName(parsed.data.name);
    if (!name) {
      sendError(res, 400, "File names cannot contain path separators");
      return;
    }
    const parent = await getParentFile(params.data.projectId, parsed.data.parentId);
    if (parsed.data.parentId && (!parent || parent.type !== "folder")) {
      sendError(res, 400, "The selected parent folder does not exist");
      return;
    }
    const path = filePath(parent, name);
    const [existing] = await db
      .select({ id: projectFilesTable.id })
      .from(projectFilesTable)
      .where(
        and(
          eq(projectFilesTable.projectId, params.data.projectId),
          eq(projectFilesTable.path, path),
        ),
      );
    if (existing) {
      sendError(res, 409, "A file or folder already exists at that path");
      return;
    }
    const now = new Date();
    const [file] = await db
      .insert(projectFilesTable)
      .values({
        id: crypto.randomUUID(),
        projectId: params.data.projectId,
        parentId: parent?.id ?? null,
        name,
        path,
        type: parsed.data.type,
        content: parsed.data.type === "file" ? parsed.data.content ?? "" : null,
        createdBy: userId(req),
        updatedBy: userId(req),
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    const user = await findUserById(userId(req));
    const actorName = user?.name ?? "A collaborator";
    await recordProjectActivity({
      projectId: params.data.projectId,
      userId: userId(req),
      kind: "file_created",
      fileId: file.id,
      message: `${actorName} created ${path}`,
    });
    broadcastProjectEvent(params.data.projectId, "file:created", serializeFile(file));
    res.status(201).json(CreateProjectFileResponse.parse({
      success: true,
      message: `${parsed.data.type === "folder" ? "Folder" : "File"} created`,
      data: serializeFile(file),
    }));
  },
);

router.patch(
  "/files/:fileId",
  requireAuth,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const params = UpdateProjectFileParams.safeParse(req.params);
    const parsed = UpdateProjectFileBody.safeParse(req.body);
    if (!params.success || !parsed.success) {
      sendError(res, 400, "Please correct the highlighted fields", [
        ...(params.success ? [] : validationErrors(params.error)),
        ...(parsed.success ? [] : validationErrors(parsed.error)),
      ]);
      return;
    }
    const file = await getProjectFile(params.data.fileId);
    if (!file) {
      sendError(res, 404, "File not found");
      return;
    }
    const context = await getProjectContext(file.projectId, userId(req));
    if (!context) {
      sendError(res, 404, "File not found");
      return;
    }
    if (!canEditProject(context.role)) {
      sendError(res, 403, "You have read-only access to this project");
      return;
    }
    const nextName = parsed.data.name === undefined
      ? file.name
      : validateFileName(parsed.data.name);
    if (!nextName) {
      sendError(res, 400, "File names cannot contain path separators");
      return;
    }
    const parent = parsed.data.parentId === undefined
      ? await getParentFile(file.projectId, file.parentId)
      : await getParentFile(file.projectId, parsed.data.parentId);
    if (parsed.data.parentId && (!parent || parent.type !== "folder")) {
      sendError(res, 400, "The selected parent folder does not exist");
      return;
    }
    if (parent && (parent.id === file.id || parent.path === file.path || parent.path.startsWith(`${file.path}/`))) {
      sendError(res, 400, "A folder cannot be moved inside itself");
      return;
    }
    const nextPath = filePath(parent, nextName);
    const [existing] = await db
      .select({ id: projectFilesTable.id })
      .from(projectFilesTable)
      .where(
        and(
          eq(projectFilesTable.projectId, file.projectId),
          eq(projectFilesTable.path, nextPath),
        ),
      );
    if (existing && existing.id !== file.id) {
      sendError(res, 409, "A file or folder already exists at that path");
      return;
    }

    const pathChanged = nextPath !== file.path;
    const contentChanged = parsed.data.content !== undefined;
    const allFiles = pathChanged ? await fileRows(file.projectId) : [];
    await db.transaction(async (tx) => {
      if (pathChanged) {
        for (const candidate of allFiles) {
          if (candidate.path !== file.path && !candidate.path.startsWith(`${file.path}/`)) continue;
          const updatedPath = candidate.path === file.path
            ? nextPath
            : `${nextPath}${candidate.path.slice(file.path.length)}`;
          await tx
            .update(projectFilesTable)
            .set({
              path: updatedPath,
              ...(candidate.id === file.id
                ? { name: nextName, parentId: parent?.id ?? null }
                : {}),
              updatedBy: userId(req),
              updatedAt: new Date(),
            })
            .where(eq(projectFilesTable.id, candidate.id));
        }
      } else {
        await tx
          .update(projectFilesTable)
          .set({
            ...(contentChanged ? { content: parsed.data.content ?? "" } : {}),
            updatedBy: userId(req),
            updatedAt: new Date(),
          })
          .where(eq(projectFilesTable.id, file.id));
      }
    });
    const updated = await getProjectFile(file.id);
    if (!updated) {
      sendError(res, 404, "File not found");
      return;
    }
    const user = await findUserById(userId(req));
    const actorName = user?.name ?? "A collaborator";
    const kind = pathChanged ? "file_renamed" : "file_updated";
    await recordProjectActivity({
      projectId: file.projectId,
      userId: userId(req),
      kind,
      fileId: file.id,
      message: `${actorName} ${pathChanged ? "renamed" : "updated"} ${updated.path}`,
    });
    broadcastProjectEvent(file.projectId, "file:updated", serializeFile(updated));
    res.json(UpdateProjectFileResponse.parse({
      success: true,
      message: "File saved",
      data: serializeFile(updated),
    }));
  },
);

router.delete(
  "/files/:fileId",
  requireAuth,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const params = DeleteProjectFileParams.safeParse(req.params);
    if (!params.success) {
      sendError(res, 400, "Invalid file ID", validationErrors(params.error));
      return;
    }
    const file = await getProjectFile(params.data.fileId);
    if (!file) {
      sendError(res, 404, "File not found");
      return;
    }
    const context = await getProjectContext(file.projectId, userId(req));
    if (!context) {
      sendError(res, 404, "File not found");
      return;
    }
    if (!canEditProject(context.role)) {
      sendError(res, 403, "You have read-only access to this project");
      return;
    }
    const descendants = await fileRows(file.projectId);
    const ids = descendants
      .filter((candidate) => candidate.path === file.path || candidate.path.startsWith(`${file.path}/`))
      .map((candidate) => candidate.id);
    await db.delete(projectFilesTable).where(inArray(projectFilesTable.id, ids));
    const user = await findUserById(userId(req));
    const actorName = user?.name ?? "A collaborator";
    await recordProjectActivity({
      projectId: file.projectId,
      userId: userId(req),
      kind: "file_deleted",
      fileId: file.id,
      message: `${actorName} deleted ${file.path}`,
    });
    broadcastProjectEvent(file.projectId, "file:deleted", { id: file.id, path: file.path });
    res.sendStatus(204);
  },
);

export default router;
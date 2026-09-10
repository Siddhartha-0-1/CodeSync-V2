import { and, eq, inArray } from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  AddWorkspaceMemberBody,
  AddWorkspaceMemberResponse,
  CreateWorkspaceBody,
  CreateWorkspaceResponse,
  DeleteWorkspaceParams,
  GetWorkspaceParams,
  GetWorkspaceResponse,
  ListWorkspaceMembersParams,
  ListWorkspaceMembersResponse,
  ListWorkspacesResponse,
  MemberResponse,
  RemoveWorkspaceMemberParams,
  UpdateWorkspaceBody,
  UpdateWorkspaceMemberBody,
  UpdateWorkspaceMemberParams,
  UpdateWorkspaceMemberResponse,
  UpdateWorkspaceResponse,
} from "@workspace/api-zod";
import {
  db,
  usersTable,
  workspaceMembersTable,
  workspacesTable,
} from "@workspace/db";
import { requireAuth, type AuthenticatedRequest, userId } from "../../middleware/auth";
import { sendError, validationErrors } from "../../utils/api";
import {
  serializeMember,
  serializeUser,
} from "../../utils/serializers";
import {
  getWorkspaceAccess,
  workspaceSummary,
} from "../../utils/workspaces";

const router: IRouter = Router();

router.get(
  "/workspaces",
  requireAuth,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const memberships = await db
      .select({ workspaceId: workspaceMembersTable.workspaceId })
      .from(workspaceMembersTable)
      .where(eq(workspaceMembersTable.userId, userId(req)));
    const ids = memberships.map((membership) => membership.workspaceId);
    if (ids.length === 0) {
      res.json({
        success: true,
        message: "Workspaces loaded",
        data: [],
      });
      return;
    }
    const workspaces = await db
      .select()
      .from(workspacesTable)
      .where(inArray(workspacesTable.id, ids));
    const data = await Promise.all(workspaces.map(workspaceSummary));
    data.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    res.json(ListWorkspacesResponse.parse({
      success: true,
      message: "Workspaces loaded",
      data,
    }));
  },
);

router.post(
  "/workspaces",
  requireAuth,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const parsed = CreateWorkspaceBody.safeParse(req.body);
    if (!parsed.success) {
      sendError(res, 400, "Please correct the highlighted fields", validationErrors(parsed.error));
      return;
    }
    const currentUserId = userId(req);
    const workspaceId = crypto.randomUUID();
    const [workspace] = await db
      .insert(workspacesTable)
      .values({
        id: workspaceId,
        name: parsed.data.name.trim(),
        description: parsed.data.description?.trim() || null,
        ownerId: currentUserId,
      })
      .returning();
    await db.insert(workspaceMembersTable).values({
      id: crypto.randomUUID(),
      workspaceId,
      userId: currentUserId,
      role: "OWNER",
    });
    res.status(201).json(CreateWorkspaceResponse.parse({
      success: true,
      message: "Workspace created",
      data: await workspaceSummary(workspace),
    }));
  },
);

router.get(
  "/workspaces/:workspaceId",
  requireAuth,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const params = GetWorkspaceParams.safeParse(req.params);
    if (!params.success) {
      sendError(res, 400, "Invalid workspace ID", validationErrors(params.error));
      return;
    }
    const access = await getWorkspaceAccess(params.data.workspaceId, userId(req));
    if (!access) {
      sendError(res, 404, "Workspace not found");
      return;
    }
    res.json(GetWorkspaceResponse.parse({
      success: true,
      message: "Workspace loaded",
      data: await workspaceSummary(access.workspace),
    }));
  },
);

router.patch(
  "/workspaces/:workspaceId",
  requireAuth,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const params = GetWorkspaceParams.safeParse(req.params);
    const parsed = UpdateWorkspaceBody.safeParse(req.body);
    if (!params.success || !parsed.success) {
      sendError(res, 400, "Please correct the highlighted fields", [
        ...(params.success ? [] : validationErrors(params.error)),
        ...(parsed.success ? [] : validationErrors(parsed.error)),
      ]);
      return;
    }
    const access = await getWorkspaceAccess(params.data.workspaceId, userId(req));
    if (!access) {
      sendError(res, 404, "Workspace not found");
      return;
    }
    if (access.role !== "OWNER") {
      sendError(res, 403, "Only the workspace owner can update it");
      return;
    }
    const [workspace] = await db
      .update(workspacesTable)
      .set({
        ...(parsed.data.name === undefined ? {} : { name: parsed.data.name.trim() }),
        ...(parsed.data.description === undefined
          ? {}
          : { description: parsed.data.description?.trim() || null }),
        updatedAt: new Date(),
      })
      .where(eq(workspacesTable.id, params.data.workspaceId))
      .returning();
    res.json(UpdateWorkspaceResponse.parse({
      success: true,
      message: "Workspace updated",
      data: await workspaceSummary(workspace),
    }));
  },
);

router.delete(
  "/workspaces/:workspaceId",
  requireAuth,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const params = DeleteWorkspaceParams.safeParse(req.params);
    if (!params.success) {
      sendError(res, 400, "Invalid workspace ID", validationErrors(params.error));
      return;
    }
    const access = await getWorkspaceAccess(params.data.workspaceId, userId(req));
    if (!access) {
      sendError(res, 404, "Workspace not found");
      return;
    }
    if (access.role !== "OWNER") {
      sendError(res, 403, "Only the workspace owner can delete it");
      return;
    }
    await db.delete(workspacesTable).where(eq(workspacesTable.id, params.data.workspaceId));
    res.sendStatus(204);
  },
);

router.get(
  "/workspaces/:workspaceId/members",
  requireAuth,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const params = ListWorkspaceMembersParams.safeParse(req.params);
    if (!params.success) {
      sendError(res, 400, "Invalid workspace ID", validationErrors(params.error));
      return;
    }
    const access = await getWorkspaceAccess(params.data.workspaceId, userId(req));
    if (!access) {
      sendError(res, 404, "Workspace not found");
      return;
    }
    const rows = await db
      .select({ member: workspaceMembersTable, user: usersTable })
      .from(workspaceMembersTable)
      .innerJoin(usersTable, eq(usersTable.id, workspaceMembersTable.userId))
      .where(eq(workspaceMembersTable.workspaceId, params.data.workspaceId));
    res.json(ListWorkspaceMembersResponse.parse({
      success: true,
      message: "Members loaded",
      data: rows.map((row) => serializeMember(row.member, row.user)),
    }));
  },
);

router.post(
  "/workspaces/:workspaceId/members",
  requireAuth,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const params = ListWorkspaceMembersParams.safeParse(req.params);
    const parsed = AddWorkspaceMemberBody.safeParse(req.body);
    if (!params.success || !parsed.success) {
      sendError(res, 400, "Please correct the highlighted fields", [
        ...(params.success ? [] : validationErrors(params.error)),
        ...(parsed.success ? [] : validationErrors(parsed.error)),
      ]);
      return;
    }
    const access = await getWorkspaceAccess(params.data.workspaceId, userId(req));
    if (!access) {
      sendError(res, 404, "Workspace not found");
      return;
    }
    if (access.role === "MEMBER") {
      sendError(res, 403, "Only owners and admins can add members");
      return;
    }
    const email = parsed.data.email.trim().toLowerCase();
    const [newUser] = await db.select().from(usersTable).where(eq(usersTable.email, email));
    if (!newUser) {
      sendError(res, 404, "No user was found with that email");
      return;
    }
    const [existing] = await db
      .select()
      .from(workspaceMembersTable)
      .where(and(
        eq(workspaceMembersTable.workspaceId, params.data.workspaceId),
        eq(workspaceMembersTable.userId, newUser.id),
      ));
    if (existing) {
      sendError(res, 409, "That user is already a workspace member");
      return;
    }
    const [member] = await db
      .insert(workspaceMembersTable)
      .values({
        id: crypto.randomUUID(),
        workspaceId: params.data.workspaceId,
        userId: newUser.id,
        role: "MEMBER",
      })
      .returning();
    res.status(201).json(AddWorkspaceMemberResponse.parse({
      success: true,
      message: "Member added",
      data: serializeMember(member, newUser),
    }));
  },
);

router.patch(
  "/workspaces/:workspaceId/members/:userId",
  requireAuth,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const params = UpdateWorkspaceMemberParams.safeParse(req.params);
    const parsed = UpdateWorkspaceMemberBody.safeParse(req.body);
    if (!params.success || !parsed.success) {
      sendError(res, 400, "Please correct the highlighted fields", [
        ...(params.success ? [] : validationErrors(params.error)),
        ...(parsed.success ? [] : validationErrors(parsed.error)),
      ]);
      return;
    }
    const access = await getWorkspaceAccess(params.data.workspaceId, userId(req));
    if (!access) {
      sendError(res, 404, "Workspace not found");
      return;
    }
    if (access.role !== "OWNER") {
      sendError(res, 403, "Only the workspace owner can change roles");
      return;
    }
    const [target] = await db
      .select({ member: workspaceMembersTable, user: usersTable })
      .from(workspaceMembersTable)
      .innerJoin(usersTable, eq(usersTable.id, workspaceMembersTable.userId))
      .where(and(
        eq(workspaceMembersTable.workspaceId, params.data.workspaceId),
        eq(workspaceMembersTable.userId, params.data.userId),
      ));
    if (!target) {
      sendError(res, 404, "Member not found");
      return;
    }
    if (target.member.role === "OWNER") {
      sendError(res, 400, "The owner role cannot be changed");
      return;
    }
    const [member] = await db
      .update(workspaceMembersTable)
      .set({ role: parsed.data.role })
      .where(eq(workspaceMembersTable.id, target.member.id))
      .returning();
    res.json(UpdateWorkspaceMemberResponse.parse({
      success: true,
      message: "Member role updated",
      data: serializeMember(member, target.user),
    }));
  },
);

router.delete(
  "/workspaces/:workspaceId/members/:userId",
  requireAuth,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const params = RemoveWorkspaceMemberParams.safeParse(req.params);
    if (!params.success) {
      sendError(res, 400, "Invalid member ID", validationErrors(params.error));
      return;
    }
    const access = await getWorkspaceAccess(params.data.workspaceId, userId(req));
    if (!access) {
      sendError(res, 404, "Workspace not found");
      return;
    }
    const [target] = await db
      .select()
      .from(workspaceMembersTable)
      .where(and(
        eq(workspaceMembersTable.workspaceId, params.data.workspaceId),
        eq(workspaceMembersTable.userId, params.data.userId),
      ));
    if (!target) {
      sendError(res, 404, "Member not found");
      return;
    }
    if (
      target.role === "OWNER" ||
      (access.role === "MEMBER") ||
      (access.role === "ADMIN" && target.role !== "MEMBER")
    ) {
      sendError(res, 403, "You do not have permission to remove this member");
      return;
    }
    await db.delete(workspaceMembersTable).where(eq(workspaceMembersTable.id, target.id));
    res.sendStatus(204);
  },
);

export default router;
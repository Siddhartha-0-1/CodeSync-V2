import type {
  Project,
  User,
  Workspace,
  WorkspaceMember,
} from "@workspace/db";

export function serializeUser(user: User) {
  return {
    id: user.id,
    name: user.name,
    username: user.username,
    email: user.email,
    avatarUrl: user.avatarUrl,
    emailVerified: user.emailVerified,
    createdAt: user.createdAt.toISOString(),
  };
}

export function serializeWorkspace(
  workspace: Workspace,
  memberCount: number,
  projectCount: number,
) {
  return {
    id: workspace.id,
    name: workspace.name,
    description: workspace.description,
    ownerId: workspace.ownerId,
    createdAt: workspace.createdAt.toISOString(),
    updatedAt: workspace.updatedAt.toISOString(),
    memberCount,
    projectCount,
  };
}

export function serializeMember(member: WorkspaceMember, user: User) {
  return {
    id: member.id,
    workspaceId: member.workspaceId,
    userId: member.userId,
    role: member.role,
    joinedAt: member.joinedAt.toISOString(),
    user: serializeUser(user),
  };
}

export function serializeProject(
  project: Project,
  workspaceName: string,
  creatorName: string,
) {
  return {
    id: project.id,
    name: project.name,
    description: project.description,
    workspaceId: project.workspaceId,
    createdBy: project.createdBy,
    createdAt: project.createdAt.toISOString(),
    updatedAt: project.updatedAt.toISOString(),
    workspaceName,
    creatorName,
  };
}
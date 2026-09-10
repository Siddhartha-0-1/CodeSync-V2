import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import { findUserById } from "../utils/workspaces";
import { verifyAccessToken } from "../middleware/auth";
import { getProjectContext } from "../utils/projects";
import { recordProjectActivity } from "../utils/project-activity";

type PresenceUser = {
  id: string;
  name: string;
  username: string;
  avatarUrl: string | null;
};

type ProjectSocket = {
  projectId: string;
  user: PresenceUser;
};

let io: Server | null = null;
const projectSockets = new Map<string, ProjectSocket>();

function socketPath(): string {
  return process.env.SOCKET_PATH ?? "/api/socket.io";
}

function usersInProject(projectId: string): PresenceUser[] {
  const seen = new Set<string>();
  const users: PresenceUser[] = [];
  for (const session of projectSockets.values()) {
    if (session.projectId !== projectId || seen.has(session.user.id)) continue;
    seen.add(session.user.id);
    users.push(session.user);
  }
  return users;
}

function emitPresence(projectId: string) {
  io?.to(`project:${projectId}`).emit("presence:update", {
    projectId,
    users: usersInProject(projectId),
  });
}

export function broadcastProjectEvent(projectId: string, event: string, payload: unknown) {
  io?.to(`project:${projectId}`).emit(event, payload);
}

export function initializeSocket(httpServer: HttpServer): Server {
  io = new Server(httpServer, {
    path: socketPath(),
    cors: { origin: true, credentials: true },
  });

  io.use(async (socket, next) => {
    const token = typeof socket.handshake.auth?.token === "string"
      ? socket.handshake.auth.token
      : null;
    const authenticatedUserId = token ? verifyAccessToken(token) : null;
    if (!authenticatedUserId) {
      next(new Error("Authentication required"));
      return;
    }
    const user = await findUserById(authenticatedUserId);
    if (!user) {
      next(new Error("User not found"));
      return;
    }
    socket.data.user = {
      id: user.id,
      name: user.name,
      username: user.username,
      avatarUrl: user.avatarUrl,
    } satisfies PresenceUser;
    socket.data.userId = user.id;
    next();
  });

  io.on("connection", (socket) => {
    socket.on("project:join", async ({ projectId }: { projectId?: string }) => {
      if (!projectId || typeof projectId !== "string") return;
      const access = await getProjectContext(projectId, socket.data.userId as string);
      if (!access) {
        socket.emit("project:error", { message: "Project not found" });
        return;
      }
      const previous = projectSockets.get(socket.id);
      if (previous) {
        socket.leave(`project:${previous.projectId}`);
        projectSockets.delete(socket.id);
        emitPresence(previous.projectId);
      }
      const session: ProjectSocket = { projectId, user: socket.data.user as PresenceUser };
      projectSockets.set(socket.id, session);
      socket.join(`project:${projectId}`);
      socket.emit("project:joined", { projectId, role: access.role });
      emitPresence(projectId);
      await recordProjectActivity({
        projectId,
        userId: socket.data.userId as string,
        kind: "joined",
        message: `${session.user.name} joined the project`,
      });
      broadcastProjectEvent(projectId, "project:activity", {
        kind: "joined",
        user: session.user,
        message: `${session.user.name} joined the project`,
      });
    });

    socket.on("project:leave", () => {
      const session = projectSockets.get(socket.id);
      if (!session) return;
      socket.leave(`project:${session.projectId}`);
      projectSockets.delete(socket.id);
      emitPresence(session.projectId);
    });

    socket.on("disconnect", () => {
      const session = projectSockets.get(socket.id);
      if (!session) return;
      projectSockets.delete(socket.id);
      emitPresence(session.projectId);
    });
  });

  return io;
}
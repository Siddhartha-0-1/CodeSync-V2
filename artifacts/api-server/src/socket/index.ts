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


type FileChangePayload = {
  fileId: string;
  content: string;
};


type CursorPositionPayload = {
  fileId: string;
  lineNumber: number;
  column: number;
};


/*
 * PROJECT CHAT
 */
type ChatSendPayload = {
  message: string;
};

type ChatMessage = {
  id: string;
  projectId: string;
  content: string;
  createdAt: string;
  user: PresenceUser;
};

let io: Server | null = null;


const projectSockets = new Map<
  string,
  ProjectSocket
>();


function socketPath(): string {

  return (
    process.env.SOCKET_PATH ??
    "/api/socket.io"
  );

}


/*
 * GET UNIQUE USERS
 * CURRENTLY ONLINE IN PROJECT
 */
function usersInProject(
  projectId: string
): PresenceUser[] {

  const seen = new Set<string>();

  const users: PresenceUser[] = [];


  for (
    const session of projectSockets.values()
  ) {

    if (
      session.projectId !== projectId ||
      seen.has(session.user.id)
    ) {

      continue;

    }


    seen.add(
      session.user.id
    );


    users.push(
      session.user
    );

  }


  return users;

}


/*
 * EMIT PROJECT PRESENCE
 */
function emitPresence(
  projectId: string
) {

  io?.to(
    `project:${projectId}`
  ).emit(
    "presence:update",
    {

      projectId,

      users:
        usersInProject(
          projectId
        ),

    }
  );

}


/*
 * BROADCAST PROJECT EVENT
 */
export function broadcastProjectEvent(
  projectId: string,
  event: string,
  payload: unknown
) {

  io?.to(
    `project:${projectId}`
  ).emit(
    event,
    payload
  );

}


/*
 * INITIALIZE SOCKET.IO
 */
export function initializeSocket(
  httpServer: HttpServer
): Server {


  io = new Server(
    httpServer,
    {

      path:
        socketPath(),

      cors: {

        origin: true,

        credentials: true,

      },

    }
  );


  /*
   * SOCKET AUTHENTICATION
   */
  io.use(
    async (
      socket,
      next
    ) => {


      const token =
        typeof socket.handshake.auth?.token ===
        "string"
          ? socket.handshake.auth.token
          : null;


      const authenticatedUserId =
        token
          ? verifyAccessToken(
              token
            )
          : null;


      if (
        !authenticatedUserId
      ) {

        next(
          new Error(
            "Authentication required"
          )
        );

        return;

      }


      const user =
        await findUserById(
          authenticatedUserId
        );


      if (
        !user
      ) {

        next(
          new Error(
            "User not found"
          )
        );

        return;

      }


      socket.data.user = {

        id:
          user.id,

        name:
          user.name,

        username:
          user.username,

        avatarUrl:
          user.avatarUrl,

      } satisfies PresenceUser;


      socket.data.userId =
        user.id;


      next();

    }
  );


  /*
   * SOCKET CONNECTION
   */
  io.on(
    "connection",
    (
      socket
    ) => {


      /*
       * PROJECT JOIN
       */
      socket.on(
        "project:join",
        async ({
          projectId,
        }: {
          projectId?: string;
        }) => {


          if (
            !projectId ||
            typeof projectId !==
              "string"
          ) {

            return;

          }


          const access =
            await getProjectContext(
              projectId,
              socket.data.userId as string
            );


          if (
            !access
          ) {

            socket.emit(
              "project:error",
              {

                message:
                  "Project not found or access denied",

              }
            );

            return;

          }


          const previous =
            projectSockets.get(
              socket.id
            );


          if (
            previous
          ) {


            socket.leave(
              `project:${previous.projectId}`
            );


            projectSockets.delete(
              socket.id
            );


            emitPresence(
              previous.projectId
            );

          }


          const session:
            ProjectSocket = {

              projectId,

              user:
                socket.data.user as
                  PresenceUser,

            };


          projectSockets.set(
            socket.id,
            session
          );


          socket.join(
            `project:${projectId}`
          );


          socket.emit(
            "project:joined",
            {

              projectId,

              role:
                access.role,

            }
          );


          emitPresence(
            projectId
          );


          await recordProjectActivity(
            {

              projectId,

              userId:
                socket.data.userId as string,

              kind:
                "joined",

              message:
                `${session.user.name} joined the project`,

            }
          );


          broadcastProjectEvent(
            projectId,
            "project:activity",
            {

              kind:
                "joined",

              user:
                session.user,

              message:
                `${session.user.name} joined the project`,

            }
          );

        }
      );


     /* =====================================
   PROJECT CHAT
   ===================================== */

socket.on(
  "chat:send",
  (
    payload: {
      content?: string;
      message?: string;
    },
    callback?: (
      response: {
        success: boolean;
        message?: string;
      }
    ) => void
  ) => {


    console.log(
      "[CHAT] Received:",
      payload
    );


    const session =
      projectSockets.get(
        socket.id
      );


    /*
     * USER MUST BE
     * INSIDE A PROJECT
     */
    if (
      !session
    ) {

      console.log(
        "[CHAT] User is not inside a project"
      );


      callback?.({
        success: false,
        message:
          "User is not inside a project",
      });


      return;

    }


    /*
     * ACCEPT BOTH:
     *
     * content
     * message
     *
     * This prevents frontend/backend
     * naming mismatches.
     */
    const rawContent =
      typeof payload?.content ===
      "string"
        ? payload.content
        : typeof payload?.message ===
          "string"
          ? payload.message
          : "";


    const content =
      rawContent.trim();


    /*
     * EMPTY MESSAGE
     */
    if (
      !content
    ) {

      console.log(
        "[CHAT] Empty message"
      );


      callback?.({
        success: false,
        message:
          "Message cannot be empty",
      });


      return;

    }


    /*
     * LIMIT MESSAGE SIZE
     */
    if (
      content.length > 2000
    ) {

      callback?.({
        success: false,
        message:
          "Message is too long",
      });


      return;

    }


    const message: ChatMessage = {

      id:
        `${Date.now()}-${socket.id}-${Math.random()
          .toString(36)
          .slice(2, 8)}`,

      projectId:
        session.projectId,

      content,

      createdAt:
        new Date()
          .toISOString(),

      user:
        session.user,

    };


    console.log(
      "[CHAT] Broadcasting:",
      message
    );


    /*
     * SEND TO EVERYONE
     * IN THE SAME PROJECT
     *
     * INCLUDING SENDER
     */
    io?.to(
      `project:${session.projectId}`
    ).emit(
      "chat:message",
      message
    );


    callback?.({
      success: true,
    });

  }
);
      /* =====================================
         REAL-TIME FILE EDITING
         ===================================== */

      socket.on(
        "file:change",
        ({
          fileId,
          content,
        }: FileChangePayload) => {


          const session =
            projectSockets.get(
              socket.id
            );


          if (
            !session
          ) {

            return;

          }


          if (
            !fileId ||
            typeof fileId !==
              "string"
          ) {

            return;

          }


          if (
            typeof content !==
              "string"
          ) {

            return;

          }


          socket
            .to(
              `project:${session.projectId}`
            )
            .emit(
              "file:change",
              {

                projectId:
                  session.projectId,

                fileId,

                content,

                userId:
                  session.user.id,

              }
            );

        }
      );


      /* =====================================
         REAL-TIME REMOTE CURSOR
         ===================================== */

      socket.on(
        "cursor:position",
        ({
          fileId,
          lineNumber,
          column,
        }: CursorPositionPayload) => {


          const session =
            projectSockets.get(
              socket.id
            );


          if (
            !session
          ) {

            return;

          }


          if (
            !fileId ||
            typeof fileId !==
              "string"
          ) {

            return;

          }


          if (
            typeof lineNumber !==
              "number" ||
            !Number.isFinite(
              lineNumber
            )
          ) {

            return;

          }


          if (
            typeof column !==
              "number" ||
            !Number.isFinite(
              column
            )
          ) {

            return;

          }


          if (
            lineNumber < 1 ||
            column < 1
          ) {

            return;

          }


          socket
            .to(
              `project:${session.projectId}`
            )
            .emit(
              "cursor:position",
              {

                projectId:
                  session.projectId,

                fileId,

                lineNumber,

                column,

                user:
                  session.user,

              }
            );

        }
      );


      /* =====================================
         REMOVE REMOTE CURSOR
         ===================================== */

      socket.on(
        "cursor:leave",
        ({
          fileId,
        }: {
          fileId?: string;
        }) => {


          const session =
            projectSockets.get(
              socket.id
            );


          if (
            !session
          ) {

            return;

          }


          socket
            .to(
              `project:${session.projectId}`
            )
            .emit(
              "cursor:leave",
              {

                projectId:
                  session.projectId,

                fileId:
                  typeof fileId ===
                  "string"
                    ? fileId
                    : null,

                userId:
                  session.user.id,

              }
            );

        }
      );


      /* =====================================
         PROJECT LEAVE
         ===================================== */

      socket.on(
        "project:leave",
        () => {


          const session =
            projectSockets.get(
              socket.id
            );


          if (
            !session
          ) {

            return;

          }


          socket
            .to(
              `project:${session.projectId}`
            )
            .emit(
              "cursor:leave",
              {

                projectId:
                  session.projectId,

                fileId:
                  null,

                userId:
                  session.user.id,

              }
            );


          socket.leave(
            `project:${session.projectId}`
          );


          projectSockets.delete(
            socket.id
          );


          emitPresence(
            session.projectId
          );

        }
      );


      /* =====================================
         SOCKET DISCONNECT
         ===================================== */

      socket.on(
        "disconnect",
        () => {


          const session =
            projectSockets.get(
              socket.id
            );


          if (
            !session
          ) {

            return;

          }


          socket
            .to(
              `project:${session.projectId}`
            )
            .emit(
              "cursor:leave",
              {

                projectId:
                  session.projectId,

                fileId:
                  null,

                userId:
                  session.user.id,

              }
            );


          projectSockets.delete(
            socket.id
          );


          emitPresence(
            session.projectId
          );

        }
      );

    }
  );


  return io;

}
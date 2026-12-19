import {
  ChevronLeft,
  Eye,
  FolderGit2,
  LayoutDashboard,
  MessageCircle,
  Pencil,
  Terminal,
  Users,
  Wifi,
} from "lucide-react";

import { Sparkles } from "lucide-react";

import AIAssistantPanel from "../components/AIAssistantPanel";

import ProjectChat, {
  type ProjectChatMessage,
} from "../components/ProjectChat";

import {
  Link,
  useParams,
} from "wouter";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import VersionControlPanel from "../components/VersionControlPanel";

import {
  getListProjectFilesQueryKey,
  useCreateProjectFile,
  useDeleteProjectFile,
  useListProjectFiles,
  useUpdateProjectFile,
} from "@workspace/api-client-react";

import FileExplorer, {
  type WorkspaceFile,
  type WorkspaceItem,
} from "../components/FileExplorer";

import EditorPanel, {
  type RemoteCursor,
} from "../components/EditorPanel";

import TerminalPanel from "../components/TerminalPanel";

import {
  socket,
} from "../socket/socket";


type PresenceUser = {
  id: string;
  name: string;
  username: string;
  avatarUrl: string | null;
};


type PresenceUpdatePayload = {
  projectId: string;
  users: PresenceUser[];
};


type FileChangePayload = {
  projectId: string;
  fileId: string;
  content: string;
  userId: string;
};


type CursorPositionPayload = {
  projectId: string;
  fileId: string;
  lineNumber: number;
  column: number;
  user: PresenceUser;
};


type CursorLeavePayload = {
  projectId: string;
  fileId: string | null;
  userId: string;
};


/*
 * GET LANGUAGE FROM FILE NAME
 */
function getLanguageFromFileName(
  name: string
): string {

  const extension =
    name
      .split(".")
      .pop()
      ?.toLowerCase();


  switch (extension) {

    case "ts":
    case "tsx":
      return "TypeScript";

    case "js":
    case "jsx":
      return "JavaScript";

    case "json":
      return "JSON";

    case "md":
      return "Markdown";

    case "html":
      return "HTML";

    case "css":
      return "CSS";

    case "scss":
      return "SCSS";

    case "py":
      return "Python";

    case "java":
      return "Java";

    case "cpp":
    case "cc":
    case "cxx":
      return "C++";

    case "c":
      return "C";

    case "go":
      return "Go";

    case "rs":
      return "Rust";

    case "php":
      return "PHP";

    case "sql":
      return "SQL";

    case "yml":
    case "yaml":
      return "YAML";

    default:
      return "Plain Text";

  }

}


/*
 * BUILD ITEM PATH
 */
function buildItemPath(
  name: string,
  parent: WorkspaceItem | undefined
): string {

  if (!parent) {
    return name;
  }


  const parentPath =
    parent.path.replace(
      /\/+$/,
      ""
    );


  if (!parentPath) {
    return name;
  }


  return `${parentPath}/${name}`;

}


export default function ProjectWorkspacePage() {


  const { id = "" } =
    useParams<{
      id: string;
    }>();


  /*
   * PROJECT FILES
   */
  const projectFilesQuery =
    useListProjectFiles(
      id,
      {
        query: {
          enabled:
            Boolean(id),

          queryKey:
            getListProjectFilesQueryKey(
              id
            ),
        },
      }
    );


  /*
   * API MUTATIONS
   */
  const createProjectFile =
    useCreateProjectFile();


  const updateProjectFile =
    useUpdateProjectFile();


  const deleteProjectFile =
    useDeleteProjectFile();


  /*
   * FILE TREE
   */
  const [
    files,
    setFiles,
  ] = useState<WorkspaceItem[]>(
    []
  );


  /*
   * ACTIVE FILE
   */
  const [
    activeFileId,
    setActiveFileId,
  ] = useState<string | null>(
    null
  );


  /*
   * OPEN TABS
   */
  const [
    openFileIds,
    setOpenFileIds,
  ] = useState<string[]>(
    []
  );


  /*
   * SOCKET STATUS
   */
  const [
    isSocketConnected,
    setIsSocketConnected,
  ] = useState(false);


  /*
   * ONLINE USERS
   */
  const [
    onlineUsers,
    setOnlineUsers,
  ] = useState<
    PresenceUser[]
  >([]);


  /*
   * VERSION CONTROL
   */
  const [
    isVersionControlOpen,
    setIsVersionControlOpen,
  ] = useState(
    false
  );


  /*
   * AI ASSISTANT
   */
  const [
    isAIAssistantOpen,
    setIsAIAssistantOpen,
  ] = useState(false);


  /*
   * PROJECT CHAT
   */
  const [
    isProjectChatOpen,
    setIsProjectChatOpen,
  ] = useState(false);


  /*
   * COLLABORATION HUB
   */
  const [
    isCollaborationHubOpen,
    setIsCollaborationHubOpen,
  ] = useState(false);


  /*
   * PROJECT CHAT MESSAGES
   */
  const [
    chatMessages,
    setChatMessages,
  ] = useState<
    ProjectChatMessage[]
  >([]);


  const [
    currentUserId,
    setCurrentUserId,
  ] = useState<
    string | null
  >(null);


  /*
   * REMOTE CURSORS
   */
  const [
    remoteCursors,
    setRemoteCursors,
  ] = useState<
    RemoteCursor[]
  >([]);


  /*
   * TERMINAL
   */
  const [
    isTerminalOpen,
    setIsTerminalOpen,
  ] = useState(true);


  /*
   * SAVE TIMERS
   */
  const saveTimers =
    useRef<
      Map<
        string,
        ReturnType<typeof setTimeout>
      >
    >(
      new Map()
    );


  /*
   * CURSOR THROTTLING
   */
  const lastCursorSentAt =
    useRef(0);


  /*
   * RESET PROJECT WORKSPACE
   */
  useEffect(() => {

    setFiles([]);

    setActiveFileId(null);

    setOpenFileIds([]);

    setOnlineUsers([]);

    setRemoteCursors([]);

    setChatMessages([]);

    setCurrentUserId(null);

    setIsTerminalOpen(true);

    setIsCollaborationHubOpen(false);

  }, [id]);


  /*
   * LOAD PROJECT FILES
   */
  useEffect(() => {

    if (
      !projectFilesQuery.data?.data
    ) {
      return;
    }


    const loadedItems =
      projectFilesQuery.data.data.map(
        (
          item
        ): WorkspaceItem => {


          if (
            item.type === "folder"
          ) {

            return {

              id:
                item.id,

              name:
                item.name,

              path:
                item.path,

              type:
                "folder",

              parentId:
                item.parentId ??
                null,

            };

          }


          return {

            id:
              item.id,

            name:
              item.name,

            path:
              item.path,

            content:
              item.content ?? "",

            language:
              getLanguageFromFileName(
                item.name
              ),

            type:
              "file",

            parentId:
              item.parentId ??
              null,

          };

        }
      );


    setFiles(
      loadedItems
    );


    const loadedFiles =
      loadedItems.filter(
        (
          item
        ): item is WorkspaceFile =>
          item.type === "file"
      );


    /*
     * KEEP ACTIVE FILE
     */
    setActiveFileId(
      (
        currentActiveFileId
      ) => {

        if (
          currentActiveFileId &&
          loadedFiles.some(
            (file) =>
              file.id ===
              currentActiveFileId
          )
        ) {

          return currentActiveFileId;

        }


        return (
          loadedFiles[0]?.id ??
          null
        );

      }
    );


    /*
     * KEEP OPEN TABS
     */
    setOpenFileIds(
      (
        currentOpenFileIds
      ) => {


        const validTabs =
          currentOpenFileIds.filter(
            (fileId) =>
              loadedFiles.some(
                (file) =>
                  file.id === fileId
              )
          );


        if (
          validTabs.length > 0
        ) {

          return validTabs;

        }


        return loadedFiles[0]
          ? [
              loadedFiles[0].id,
            ]
          : [];

      }
    );

  }, [
    projectFilesQuery.data,
  ]);


  /*
   * LOAD CHECKED OUT BRANCH FILES
   */
  const handleBranchCheckout =
    (
      checkedOutFiles: Array<{
        id: string;
        name: string;
        path: string;
        content?: string | null;
        type: string;
        parentId?: string | null;
      }>
    ) => {


      const loadedItems =
        checkedOutFiles.map(
          (
            item
          ): WorkspaceItem => {


            if (
              item.type ===
              "folder"
            ) {

              return {

                id:
                  item.id,

                name:
                  item.name,

                path:
                  item.path,

                type:
                  "folder",

                parentId:
                  item.parentId ??
                  null,

              };

            }


            return {

              id:
                item.id,

              name:
                item.name,

              path:
                item.path,

              content:
                item.content ??
                "",

              language:
                getLanguageFromFileName(
                  item.name
                ),

              type:
                "file",

              parentId:
                item.parentId ??
                null,

            };

          }
        );


      setFiles(
        loadedItems
      );


      const loadedFiles =
        loadedItems.filter(
          (
            item
          ): item is WorkspaceFile =>
            item.type ===
            "file"
        );


      const firstFile =
        loadedFiles[0] ??
        null;


      setActiveFileId(
        firstFile?.id ??
        null
      );


      setOpenFileIds(
        firstFile
          ? [
              firstFile.id,
            ]
          : []
      );


      setRemoteCursors(
        []
      );

    };


  /*
   * SOCKET CONNECTION
   */
  useEffect(() => {


    if (!id) {
      return;
    }


    /*
     * JOIN PROJECT
     */
    const joinProject = () => {

      socket.emit(
        "project:join",
        {
          projectId: id,
        }
      );

    };


    /*
     * SOCKET CONNECTED
     */
    const handleConnect = () => {

      setIsSocketConnected(
        true
      );


      joinProject();

    };


    /*
     * SOCKET DISCONNECTED
     */
    const handleDisconnect = () => {

      setIsSocketConnected(
        false
      );


      setOnlineUsers(
        []
      );


      setRemoteCursors(
        []
      );

    };


    /*
     * SOCKET CONNECTION ERROR
     */
    const handleConnectError =
      () => {

        setIsSocketConnected(
          false
        );

      };


    /*
     * PROJECT JOINED
     */
    const handleProjectJoined = (
      payload: {
        projectId: string;
      }
    ) => {


      if (
        payload.projectId !== id
      ) {

        return;

      }


      setIsSocketConnected(
        true
      );

    };


    /*
     * RECEIVE PROJECT CHAT MESSAGE
     */
    const handleChatMessage = (
      payload: {
        id: string;
        projectId: string;
        content: string;
        createdAt: string;
        user: {
          id: string;
          name: string;
          username: string;
          avatarUrl: string | null;
        };
      }
    ) => {


      console.log(
        "[CHAT] Received message:",
        payload
      );


      if (
        payload.projectId !== id
      ) {

        console.log(
          "[CHAT] Wrong project:",
          payload.projectId,
          id
        );

        return;

      }


      setChatMessages(
        (
          currentMessages
        ) => {


          const alreadyExists =
            currentMessages.some(
              (
                message
              ) =>
                message.id ===
                payload.id
            );


          if (
            alreadyExists
          ) {

            console.log(
              "[CHAT] Duplicate message"
            );

            return currentMessages;

          }


          console.log(
            "[CHAT] Adding message to UI"
          );


          return [
            ...currentMessages,
            {

              id:
                payload.id,

              projectId:
                payload.projectId,

              user:
                {

                  id:
                    payload.user.id,

                  name:
                    payload.user.name,

                  username:
                    payload.user.username,

                  avatarUrl:
                    payload.user.avatarUrl,

                },

              message:
                payload.content,

              createdAt:
                payload.createdAt,

            },

          ];

        }
      );

    };


    /*
     * PRESENCE UPDATE
     */
    const handlePresenceUpdate = (
      payload: PresenceUpdatePayload
    ) => {


      if (
        payload.projectId !== id
      ) {

        return;

      }


      setOnlineUsers(
        payload.users
      );


      /*
       * REMOVE CURSORS FROM
       * USERS WHO ARE NO LONGER ONLINE
       */
      setRemoteCursors(
        (
          currentCursors
        ) =>
          currentCursors.filter(
            (
              cursor
            ) =>
              payload.users.some(
                (
                  user
                ) =>
                  user.id ===
                  cursor.userId
              )
          )
      );

    };


    /*
     * FILE CHANGES
     */
    const handleFileChange = (
      payload: FileChangePayload
    ) => {


      if (
        payload.projectId !== id
      ) {

        return;

      }


      setFiles(
        (
          currentFiles
        ) =>
          currentFiles.map(
            (
              item
            ) => {


              if (
                item.type !== "file" ||
                item.id !== payload.fileId
              ) {

                return item;

              }


              return {

                ...item,

                content:
                  payload.content,

              };

            }
          )
      );

    };


    /*
     * REMOTE CURSOR POSITION
     */
    const handleCursorPosition = (
      payload: CursorPositionPayload
    ) => {


      if (
        payload.projectId !== id
      ) {

        return;

      }


      setRemoteCursors(
        (
          currentCursors
        ) => {


          const nextCursor:
            RemoteCursor = {

              userId:
                payload.user.id,

              name:
                payload.user.name,

              username:
                payload.user.username,

              fileId:
                payload.fileId,

              lineNumber:
                payload.lineNumber,

              column:
                payload.column,

            };


          const existingIndex =
            currentCursors.findIndex(
              (
                cursor
              ) =>
                cursor.userId ===
                payload.user.id
            );


          /*
           * NEW REMOTE CURSOR
           */
          if (
            existingIndex === -1
          ) {

            return [
              ...currentCursors,
              nextCursor,
            ];

          }


          /*
           * UPDATE EXISTING CURSOR
           */
          return currentCursors.map(
            (
              cursor
            ) =>
              cursor.userId ===
              payload.user.id
                ? nextCursor
                : cursor
          );

        }
      );

    };


    /*
     * REMOTE CURSOR LEAVE
     */
    const handleCursorLeave = (
      payload: CursorLeavePayload
    ) => {


      if (
        payload.projectId !== id
      ) {

        return;

      }


      setRemoteCursors(
        (
          currentCursors
        ) =>
          currentCursors.filter(
            (
              cursor
            ) =>
              cursor.userId !==
              payload.userId
          )
      );

    };


    /*
     * REGISTER SOCKET EVENTS
     */
    socket.on(
      "connect",
      handleConnect
    );


    socket.on(
      "disconnect",
      handleDisconnect
    );


    socket.on(
      "connect_error",
      handleConnectError
    );


    socket.on(
      "project:joined",
      handleProjectJoined
    );


    socket.on(
      "chat:message",
      handleChatMessage
    );


    socket.on(
      "presence:update",
      handlePresenceUpdate
    );


    socket.on(
      "file:change",
      handleFileChange
    );


    socket.on(
      "cursor:position",
      handleCursorPosition
    );


    socket.on(
      "cursor:leave",
      handleCursorLeave
    );


    /*
     * CONNECT OR JOIN PROJECT
     */
    if (
      socket.connected
    ) {


      setIsSocketConnected(
        true
      );


      joinProject();

    } else {


      socket.connect();

    }


    /*
     * CLEANUP
     */
    return () => {


      /*
       * LEAVE PROJECT
       */
      socket.emit(
        "project:leave"
      );


      /*
       * REMOVE SOCKET LISTENERS
       */
      socket.off(
        "connect",
        handleConnect
      );


      socket.off(
        "disconnect",
        handleDisconnect
      );


      socket.off(
        "connect_error",
        handleConnectError
      );


      socket.off(
        "project:joined",
        handleProjectJoined
      );


      socket.off(
        "chat:message",
        handleChatMessage
      );


      socket.off(
        "presence:update",
        handlePresenceUpdate
      );


      socket.off(
        "file:change",
        handleFileChange
      );


      socket.off(
        "cursor:position",
        handleCursorPosition
      );


      socket.off(
        "cursor:leave",
        handleCursorLeave
      );


      /*
       * CLOSE SOCKET CONNECTION
       */
      socket.disconnect();


      setIsSocketConnected(
        false
      );


      setOnlineUsers(
        []
      );


      setRemoteCursors(
        []
      );

    };

  }, [
    id,
  ]);


  /*
   * CLEAN SAVE TIMERS
   */
  useEffect(() => {

    return () => {

      saveTimers.current.forEach(
        (timer) => {
          clearTimeout(timer);
        }
      );


      saveTimers.current.clear();

    };

  }, []);


  /*
   * CREATE FILE
   */
  const handleCreateFile = (
    parentId: string | null
  ) => {

    if (!id) {
      return;
    }


    const fileName =
      window.prompt(
        "Enter file name:"
      );


    if (!fileName) {
      return;
    }


    const trimmedName =
      fileName.trim();


    if (!trimmedName) {
      return;
    }


    if (
      trimmedName.includes("/")
    ) {

      window.alert(
        "File name cannot contain '/'."
      );

      return;

    }


    const parent =
      parentId
        ? files.find(
            (item) =>
              item.id === parentId
          )
        : undefined;


    const path =
      buildItemPath(
        trimmedName,
        parent
      );


    if (
      files.some(
        (item) =>
          item.path === path
      )
    ) {

      window.alert(
        "A file or folder with this name already exists."
      );

      return;

    }


    createProjectFile.mutate(
      {

        projectId: id,

        data: {

          name:
            trimmedName,

          type:
            "file",

          parentId,

          content:
            "",

        },

      },
      {

        onSuccess: () => {

          projectFilesQuery.refetch();

        },


        onError: () => {

          window.alert(
            "Unable to create file."
          );

        },

      }
    );

  };


  /*
   * CREATE FOLDER
   */
  const handleCreateFolder = (
    parentId: string | null
  ) => {

    if (!id) {
      return;
    }


    const folderName =
      window.prompt(
        "Enter folder name:"
      );


    if (!folderName) {
      return;
    }


    const trimmedName =
      folderName.trim();


    if (!trimmedName) {
      return;
    }


    if (
      trimmedName.includes("/")
    ) {

      window.alert(
        "Folder name cannot contain '/'."
      );

      return;

    }


    const parent =
      parentId
        ? files.find(
            (item) =>
              item.id === parentId
          )
        : undefined;


    const path =
      buildItemPath(
        trimmedName,
        parent
      );


    if (
      files.some(
        (item) =>
          item.path === path
      )
    ) {

      window.alert(
        "A file or folder with this name already exists."
      );

      return;

    }


    createProjectFile.mutate(
      {

        projectId: id,

        data: {

          name:
            trimmedName,

          type:
            "folder",

          parentId,

          content:
            "",

        },

      },
      {

        onSuccess: () => {

          projectFilesQuery.refetch();

        },


        onError: (
          error
        ) => {

          console.error(
            "Create folder error:",
            error
          );


          window.alert(
            "Unable to create folder."
          );

        },

      }
    );

  };


  /*
   * RENAME ITEM
   */
  const handleRenameItem = (
    item: WorkspaceItem,
    name: string
  ) => {

    const trimmedName =
      name.trim();


    if (
      !trimmedName
    ) {

      window.alert(
        "Name cannot be empty."
      );

      return;

    }


    if (
      trimmedName.includes(
        "/"
      )
    ) {

      window.alert(
        "Name cannot contain '/'."
      );

      return;

    }


    if (
      trimmedName ===
      item.name
    ) {

      return;

    }


    const parent =
      item.parentId
        ? files.find(
            (candidate) =>
              candidate.id ===
              item.parentId
          )
        : undefined;


    const nextPath =
      buildItemPath(
        trimmedName,
        parent
      );


    const duplicateExists =
      files.some(
        (candidate) =>
          candidate.id !== item.id &&
          candidate.path ===
            nextPath
      );


    if (
      duplicateExists
    ) {

      window.alert(
        "A file or folder with this name already exists."
      );

      return;

    }


    updateProjectFile.mutate(
      {

        fileId:
          item.id,

        data: {
          name:
            trimmedName,
        },

      },
      {

        onSuccess: () => {

          projectFilesQuery.refetch();

        },


        onError: (
          error
        ) => {

          console.error(
            "Rename item error:",
            error
          );


          window.alert(
            `Unable to rename ${item.type}.`
          );

        },

      }
    );

  };


  /*
   * DELETE ITEM
   */
  const handleDeleteItem = (
    item: WorkspaceItem
  ) => {


    const confirmed =
      window.confirm(

        item.type === "folder"
          ? `Delete folder "${item.name}" and its contents?`
          : `Delete file "${item.name}"?`

      );


    if (!confirmed) {
      return;
    }


    deleteProjectFile.mutate(
      {

        fileId:
          item.id,

      },
      {

        onSuccess: () => {


          if (
            item.type === "file"
          ) {


            setOpenFileIds(
              (
                currentIds
              ) =>
                currentIds.filter(
                  (fileId) =>
                    fileId !== item.id
                )
            );


            if (
              activeFileId === item.id
            ) {

              setActiveFileId(
                null
              );

            }

          }


          projectFilesQuery.refetch();

        },


        onError: (
          error
        ) => {

          console.error(
            "Delete item error:",
            error
          );


          window.alert(
            `Unable to delete ${item.type}.`
          );

        },

      }
    );

  };


  /*
   * SELECT FILE
   */
  const handleSelectFile = (
    file: WorkspaceFile
  ) => {


    setActiveFileId(
      file.id
    );


    setOpenFileIds(
      (
        currentFileIds
      ) => {


        if (
          currentFileIds.includes(
            file.id
          )
        ) {

          return currentFileIds;

        }


        return [
          ...currentFileIds,
          file.id,
        ];

      }
    );

  };


  /*
   * SELECT TAB
   */
  const handleSelectTab = (
    fileId: string
  ) => {


    const fileExists =
      files.some(
        (item) =>
          item.type === "file" &&
          item.id === fileId
      );


    if (!fileExists) {
      return;
    }


    setActiveFileId(
      fileId
    );

  };


  /*
   * CLOSE TAB
   */
  const handleCloseFile = (
    fileId: string
  ) => {


    setOpenFileIds(
      (
        currentIds
      ) => {


        const currentIndex =
          currentIds.indexOf(
            fileId
          );


        const remainingIds =
          currentIds.filter(
            (id) =>
              id !== fileId
          );


        if (
          activeFileId === fileId
        ) {


          const nextFileId =
            remainingIds[
              currentIndex
            ] ??
            remainingIds[
              currentIndex - 1
            ] ??
            null;


          setActiveFileId(
            nextFileId
          );

        }


        return remainingIds;

      }
    );

  };


  /*
   * SAVE FILE
   */
  const saveFile = (
    fileId: string,
    content: string
  ) => {

    updateProjectFile.mutate({

      fileId,

      data: {
        content,
      },

    });

  };


  /*
   * LOCAL FILE CHANGE
   */
  const handleChangeFile = (
    fileId: string,
    content: string
  ) => {


    /*
     * UPDATE LOCAL STATE
     */
    setFiles(
      (
        currentFiles
      ) =>
        currentFiles.map(
          (item) => {


            if (
              item.type !== "file" ||
              item.id !== fileId
            ) {
              return item;
            }


            return {

              ...item,

              content,

            };

          }
        )
    );


    /*
     * SEND REAL-TIME CHANGE
     */
    if (
      id &&
      socket.connected
    ) {

      socket.emit(
        "file:change",
        {

          fileId,

          content,

        }
      );

    }


    /*
     * DEBOUNCED DATABASE SAVE
     */
    const existingTimer =
      saveTimers.current.get(
        fileId
      );


    if (existingTimer) {

      clearTimeout(
        existingTimer
      );

    }


    const saveTimer =
      setTimeout(
        () => {

          saveFile(
            fileId,
            content
          );


          saveTimers.current.delete(
            fileId
          );

        },
        700
      );


    saveTimers.current.set(
      fileId,
      saveTimer
    );

  };


  /*
   * SEND CURSOR POSITION
   */
  const handleCursorPositionChange =
    useCallback(
      (
        fileId: string,
        lineNumber: number,
        column: number
      ) => {


        if (
          !id ||
          !socket.connected
        ) {
          return;
        }


        const now =
          Date.now();


        if (
          now -
            lastCursorSentAt.current <
          40
        ) {
          return;
        }


        lastCursorSentAt.current =
          now;


        socket.emit(
          "cursor:position",
          {

            fileId,

            lineNumber,

            column,

          }
        );

      },
      [id]
    );


  /*
   * REMOVE CURSOR
   */
  const handleCursorLeave =
    useCallback(
      (
        fileId: string
      ) => {


        if (
          !id ||
          !socket.connected
        ) {
          return;
        }


        socket.emit(
          "cursor:leave",
          {
            fileId,
          }
        );

      },
      [id]
    );


  /*
   * SEND PROJECT CHAT MESSAGE
   */
  const handleSendMessage =
    useCallback(
      (
        message: string
      ) => {


        if (!id) {

          console.log(
            "[CHAT] No project ID"
          );

          return;

        }


        if (
          !socket.connected
        ) {

          console.log(
            "[CHAT] Socket is not connected"
          );

          return;

        }


        console.log(
          "[CHAT] Sending:",
          message
        );


        socket.emit(
          "chat:send",
          {

            content:
              message,

          },

          (
            response: {
              success: boolean;
              message?: string;
            }
          ) => {

            console.log(
              "[CHAT] Server response:",
              response
            );

          }
        );

      },
      [
        id,
      ]
    );


  /*
   * FILES FOR EDITOR
   */
  const editorFiles =
    useMemo(
      () =>
        files.filter(
          (
            item
          ): item is WorkspaceFile =>
            item.type === "file"
        ),
      [files]
    );


  /*
   * ACTIVE FILE
   */
  const activeFile =
    useMemo(
      () => {

        if (!activeFileId) {
          return null;
        }


        return (
          editorFiles.find(
            (file) =>
              file.id === activeFileId
          ) ?? null
        );

      },
      [
        editorFiles,
        activeFileId,
      ]
    );


  /*
   * COLLABORATORS CURRENTLY EDITING
   *
   * Uses the existing real-time
   * remote cursor system.
   */
  const editingUserIds =
    useMemo(
      () => {

        return new Set(
          remoteCursors.map(
            (cursor) =>
              cursor.userId
          )
        );

      },
      [
        remoteCursors,
      ]
    );


  /*
   * TOTAL USERS CURRENTLY EDITING
   */
  const editingUsersCount =
    useMemo(
      () =>
        onlineUsers.filter(
          (user) =>
            editingUserIds.has(
              user.id
            )
        ).length,
      [
        onlineUsers,
        editingUserIds,
      ]
    );


  /*
   * LOADING
   */
  if (
    projectFilesQuery.isLoading
  ) {

    return (

      <div className="codesync-workspace">

        <header className="workspace-header">

          <Link
            href="/dashboard"
            className="workspace-dashboard-button"
          >

            <LayoutDashboard size={16} />

            <span>
              Dashboard
            </span>

          </Link>

        </header>


        <main className="workspace-main">

          <div className="workspace-editor-empty">

            <h2>
              Loading workspace...
            </h2>

            <p>
              Loading your project files.
            </p>

          </div>

        </main>

      </div>

    );

  }


  /*
   * ERROR
   */
  if (
    projectFilesQuery.isError
  ) {

    return (

      <div className="codesync-workspace">

        <header className="workspace-header">

          <Link
            href="/dashboard"
            className="workspace-dashboard-button"
          >

            <LayoutDashboard size={16} />

            <span>
              Dashboard
            </span>

          </Link>

        </header>


        <main className="workspace-main">

          <div className="workspace-editor-empty">

            <h2>
              Unable to load workspace
            </h2>

            <p>
              Please check your connection and try again.
            </p>

          </div>

        </main>

      </div>

    );

  }


  /*
   * WORKSPACE
   */
  return (

    <div className="codesync-workspace">


      {/* HEADER */}

      <header className="workspace-header">


        <div className="workspace-header-left">


          <Link
            href="/dashboard"
            className="workspace-dashboard-button"
          >

            <LayoutDashboard
              size={16}
            />

            <span>
              Dashboard
            </span>

          </Link>


          <Link
            href="/projects"
            className="workspace-back-button"
          >

            <ChevronLeft
              size={16}
            />

          </Link>


          <div className="workspace-project-info">


            <div className="workspace-project-icon">

              <FolderGit2
                size={17}
              />

            </div>


            <div>

              <span className="workspace-project-label">

                PROJECT WORKSPACE

              </span>


              <h1>

                CodeSync Project

              </h1>

            </div>

          </div>

        </div>


        <div className="workspace-header-actions">


          {/* LEFT ACTION BUTTONS */}

          <div className="workspace-header-tools">


            {/* VERSION CONTROL */}

            <button
              type="button"
              className="workspace-terminal-toggle"
              onClick={() =>
                setIsVersionControlOpen(
                  (current) => !current
                )
              }
            >

              <FolderGit2 size={16} />

              <span>
                VERSION CONTROL
              </span>

            </button>


            {/* AI ASSISTANT */}

            <button
              type="button"
              className="workspace-terminal-toggle"
              onClick={() =>
                setIsAIAssistantOpen(
                  (current) => !current
                )
              }
            >

              <Sparkles size={16} />

              <span>
                AI ASSISTANT
              </span>

            </button>


            {/* PROJECT CHAT */}

            <button
              type="button"
              className="workspace-terminal-toggle"
              onClick={() =>
                setIsProjectChatOpen(
                  (current) => !current
                )
              }
            >

              <MessageCircle size={16} />

              <span>
                PROJECT CHAT
              </span>

            </button>


            {/* TERMINAL */}

            <button
              type="button"
              className="workspace-terminal-toggle"
              onClick={() =>
                setIsTerminalOpen(
                  (current) => !current
                )
              }
            >

              <Terminal size={16} />

              <span>
                TERMINAL
              </span>

            </button>


          </div>


          {/* RIGHT STATUS */}

          <div className="workspace-header-status">


            {/* SOCKET CONNECTION STATUS */}

            <div
              className={
                `workspace-connected ${
                  isSocketConnected
                    ? "workspace-connected-active"
                    : "workspace-connected-offline"
                }`
              }
            >

              <span
                className={
                  `workspace-connected-dot ${
                    isSocketConnected
                      ? "workspace-connected-dot-active"
                      : "workspace-connected-dot-offline"
                  }`
                }
              />

              <span>

                {isSocketConnected
                  ? "CONNECTED"
                  : "OFFLINE"}

              </span>

            </div>


            {/* COLLABORATION HUB */}

            <div className="workspace-collaboration-hub">


              <button
                type="button"
                className="workspace-collaboration-trigger"
                onClick={() =>
                  setIsCollaborationHubOpen(
                    (current) =>
                      !current
                  )
                }
              >

                <span
                  className={
                    isSocketConnected
                      ? "workspace-collaboration-live-dot"
                      : "workspace-collaboration-offline-dot"
                  }
                />

                <Users
                  size={15}
                />

                <span>

                  LIVE COLLABORATION

                </span>

              </button>


              {isCollaborationHubOpen && (

                <div className="workspace-collaboration-panel">


                  {/* PANEL HEADER */}

                  <div className="workspace-collaboration-panel-header">


                    <div className="workspace-collaboration-panel-title">


                      <div className="workspace-collaboration-panel-title-icon">

                        <Users
                          size={17}
                        />

                      </div>


                      <div>

                        <h3>

                          Collaboration Hub

                        </h3>


                        <span>

                          Real-time project activity

                        </span>

                      </div>

                    </div>


                    <div
                      className={
                        isSocketConnected
                          ? "workspace-collaboration-activity workspace-collaboration-activity-editing"
                          : "workspace-collaboration-activity workspace-collaboration-activity-viewing"
                      }
                    >

                      <span
                        className={
                          isSocketConnected
                            ? "workspace-editing-dot"
                            : ""
                        }
                      />

                      {isSocketConnected
                        ? "LIVE"
                        : "OFFLINE"}

                    </div>

                  </div>


                  {/* COLLABORATION SUMMARY */}

                  <div className="workspace-collaboration-summary">


                    <div className="workspace-collaboration-summary-item">

                      <span className="workspace-collaboration-summary-label">

                        Online

                      </span>


                      <span className="workspace-collaboration-summary-value">

                        <Users
                          size={14}
                        />

                        {onlineUsers.length}

                      </span>

                    </div>


                    <div className="workspace-collaboration-summary-item">

                      <span className="workspace-collaboration-summary-label">

                        Editing

                      </span>


                      <span className="workspace-collaboration-summary-value workspace-collaboration-summary-value-live">

                        <Pencil
                          size={13}
                        />

                        {editingUsersCount}

                      </span>

                    </div>

                  </div>


                  {/* COLLABORATORS */}

                  <div className="workspace-collaboration-users">


                    <div className="workspace-collaboration-section-label">

                      Active collaborators

                    </div>


                    {onlineUsers.length === 0 ? (

                      <div className="workspace-collaboration-empty">


                        <div className="workspace-collaboration-empty-icon">

                          <Users
                            size={25}
                          />

                        </div>


                        <h4>

                          No collaborators online

                        </h4>


                        <p>

                          Share this project with your
                          team to collaborate in real time.

                        </p>

                      </div>

                    ) : (

                      onlineUsers.map(
                        (user) => {


                          const initial =
                            (
                              user.name ||
                              user.username ||
                              "U"
                            )
                              .charAt(0)
                              .toUpperCase();


                          const isEditing =
                            editingUserIds.has(
                              user.id
                            );


                          return (

                            <div
                              key={user.id}
                              className="workspace-collaboration-user"
                            >


                              {/* AVATAR */}

                              <div className="workspace-collaboration-avatar">


                                {user.avatarUrl ? (

                                  <img
                                    src={user.avatarUrl}
                                    alt={
                                      user.name ||
                                      user.username
                                    }
                                  />

                                ) : (

                                  <span>

                                    {initial}

                                  </span>

                                )}


                                <span className="workspace-collaboration-avatar-status" />

                              </div>


                              {/* USER INFORMATION */}

                              <div className="workspace-collaboration-user-info">


                                <div className="workspace-collaboration-user-name">

                                  {user.name ||
                                    user.username ||
                                    "Unknown User"}

                                </div>


                                <div className="workspace-collaboration-user-username">

                                  @
                                  {user.username ||
                                    "user"}

                                </div>

                              </div>


                              {/* ACTIVITY */}

                              {isEditing ? (

                                <div className="workspace-collaboration-activity workspace-collaboration-activity-editing">

                                  <span className="workspace-editing-blink-dot workspace-editing-dot" />

                                  <Pencil
                                    size={10}
                                  />

                                  Editing

                                </div>

                              ) : (

                                <div className="workspace-collaboration-activity workspace-collaboration-activity-viewing">

                                  <Eye
                                    size={11}
                                  />

                                  Viewing

                                </div>

                              )}

                            </div>

                          );

                        }
                      )

                    )}

                  </div>


                  {/* LIVE FOOTER */}

                  <div className="workspace-collaboration-footer">


                    <span className="workspace-collaboration-footer-dot" />


                    <Wifi
                      size={12}
                    />


                    {isSocketConnected
                      ? "Live collaboration is synchronized"
                      : "Waiting for connection"}

                  </div>

                </div>

              )}

            </div>


            {/* REAL ONLINE MEMBERS */}

            <div className="workspace-online">


              {/* ONLINE USER AVATARS */}

              <div className="workspace-online-avatars">

                {onlineUsers.slice(0, 4).map(
                  (user) => {


                    const initial =
                      (
                        user.name ||
                        user.username ||
                        "U"
                      )
                        .charAt(0)
                        .toUpperCase();


                    return (

                      <div
                        key={user.id}
                        className="workspace-online-avatar"
                        title={
                          user.name ||
                          user.username
                        }
                      >

                        {user.avatarUrl ? (

                          <img
                            src={user.avatarUrl}
                            alt={
                              user.name ||
                              user.username
                            }
                          />

                        ) : (

                          <span>
                            {initial}
                          </span>

                        )}


                        <span className="workspace-online-avatar-status" />

                      </div>

                    );

                  }
                )}

              </div>


              {/* ONLINE ICON */}

              <Users
                size={17}
                strokeWidth={1.8}
                className="workspace-online-icon"
              />


              {/* REAL ONLINE COUNT */}

              <span className="workspace-online-count">

                {onlineUsers.length}

              </span>


              <span className="workspace-online-label">

                ONLINE

              </span>

            </div>


          </div>

        </div>

      </header>


      {/* MAIN */}

      <main className="workspace-main">


        {/* FILE EXPLORER */}

        <FileExplorer
          files={files}
          activeFileId={
            activeFileId
          }
          onSelectFile={
            handleSelectFile
          }
          onCreateFile={
            handleCreateFile
          }
          onCreateFolder={
            handleCreateFolder
          }
          onRenameItem={
            handleRenameItem
          }
          onDeleteItem={
            handleDeleteItem
          }
        />


        {/* EDITOR WORKSPACE */}

        <div className="workspace-editor-terminal">


          {/* MAIN EDITOR AREA */}

          <div className="workspace-editor-main">


            <EditorPanel
              files={editorFiles}
              activeFileId={activeFileId}
              openFileIds={openFileIds}
              remoteCursors={remoteCursors}
              onSelectFile={handleSelectTab}
              onCloseFile={handleCloseFile}
              onChangeFile={handleChangeFile}
              onCursorPositionChange={
                handleCursorPositionChange
              }
              onCursorLeave={
                handleCursorLeave
              }
            />


            {/* AI ASSISTANT */}

            {isAIAssistantOpen && (

              <AIAssistantPanel

                activeFile={
                  activeFile
                }

                onApplyCode={
                  handleChangeFile
                }

                onClose={() =>
                  setIsAIAssistantOpen(
                    false
                  )
                }

              />

            )}


            {/* PROJECT CHAT */}

            {isProjectChatOpen && (

              <ProjectChat
                projectId={id}
                currentUserId={currentUserId}
                messages={chatMessages}
                onlineUsers={onlineUsers}
                onSendMessage={handleSendMessage}
                onClose={() =>
                  setIsProjectChatOpen(false)
                }
              />

            )}


            {/* VERSION CONTROL SIDEBAR */}

            {isVersionControlOpen && (

              <VersionControlPanel
                projectId={id}
                onClose={() =>
                  setIsVersionControlOpen(
                    false
                  )
                }
                onBranchCheckout={
                  handleBranchCheckout
                }
              />

            )}


          </div>


          {/* TERMINAL */}

          {isTerminalOpen && (

            <TerminalPanel
              projectId={id}
              activeFile={activeFile}
              onClose={() =>
                setIsTerminalOpen(
                  false
                )
              }
            />

          )}


        </div>

      </main>


      {/* BOTTOM STATUS BAR */}

      <footer className="workspace-bottom-bar">


        <div>

          <span
            className={
              `workspace-status-dot ${
                isSocketConnected
                  ? "workspace-status-dot-green"
                  : ""
              }`
            }
          />


          <span>

            {updateProjectFile.isPending
              ? "SAVING..."
              : createProjectFile.isPending
                ? "CREATING..."
                : deleteProjectFile.isPending
                  ? "DELETING..."
                  : isSocketConnected
                    ? "SESSION ACTIVE"
                    : "SESSION OFFLINE"}

          </span>

        </div>


        <div>

          {activeFile
            ? `${activeFile.name} • ${activeFile.language}`
            : "NO FILE SELECTED"}

        </div>

      </footer>

    </div>

  );

}
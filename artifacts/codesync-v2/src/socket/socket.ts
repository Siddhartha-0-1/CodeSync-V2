import { io } from "socket.io-client";

const TOKEN_KEY =
  "codesync_access_token";

const SOCKET_URL =
  import.meta.env.VITE_API_URL ??
  "http://localhost:3000";

export const socket = io(
  SOCKET_URL,
  {
    path: "/api/socket.io",

    autoConnect: false,

    transports: [
      "websocket",
      "polling",
    ],

    auth: (callback) => {
      callback({
        token:
          localStorage.getItem(
            TOKEN_KEY
          ) ?? "",
      });
    },
  }
);
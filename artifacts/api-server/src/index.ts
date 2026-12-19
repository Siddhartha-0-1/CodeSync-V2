import dotenv from "dotenv";

import path from "node:path";

import {
  fileURLToPath,
} from "node:url";


/* =========================================================
   LOAD ROOT ENVIRONMENT VARIABLES
   ========================================================= */

const __filename =
  fileURLToPath(
    import.meta.url,
  );


const __dirname =
  path.dirname(
    __filename,
  );


dotenv.config({

  path:
    path.resolve(
      __dirname,
      "../../../.env",
    ),

});


/* =========================================================
   START APPLICATION

   Dynamic imports are required here because
   DATABASE_URL must be loaded before @workspace/db
   is imported.
   ========================================================= */

async function startServer() {


  const {
    createServer,
  } =
    await import(
      "node:http"
    );


  const {
    default: app,
  } =
    await import(
      "./app"
    );


  const {
    logger,
  } =
    await import(
      "./lib/logger"
    );


  const {
    initializeSocket,
  } =
    await import(
      "./socket"
    );


  /* =======================================================
     PORT
     ======================================================= */

  const rawPort =
    process.env["PORT"] ??
    "3000";


  const port =
    Number(
      rawPort,
    );


  if (
    Number.isNaN(port) ||
    port <= 0
  ) {

    throw new Error(
      `Invalid PORT value: "${rawPort}"`,
    );

  }


  /* =======================================================
     HTTP SERVER
     ======================================================= */

  const httpServer =
    createServer(
      app,
    );


  /* =======================================================
     SOCKET.IO
     ======================================================= */

  initializeSocket(
    httpServer,
  );


  /* =======================================================
     START SERVER
     ======================================================= */

  httpServer.listen(

    port,

    () => {

      if (
        !httpServer.listening
      ) {

        logger.error(
          "HTTP server did not start listening",
        );

        process.exit(
          1,
        );

      }


      logger.info(

        {
          port,
        },

        "Server listening with Socket.IO",

      );

    },

  );

}


startServer()
  .catch(

    (
      error,
    ) => {

      console.error(
        "Unable to start API server:",
        error,
      );


      process.exit(
        1,
      );

    },

  );
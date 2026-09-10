import { createServer } from "node:http";
import app from "./app";
import { logger } from "./lib/logger";
import { initializeSocket } from "./socket";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

const httpServer = createServer(app);
initializeSocket(httpServer);

httpServer.listen(port, () => {
  if (!httpServer.listening) {
    logger.error("HTTP server did not start listening");
    process.exit(1);
  }
 
  logger.info({ port }, "Server listening with Socket.IO");
});

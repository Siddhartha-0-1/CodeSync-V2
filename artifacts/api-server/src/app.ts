import express, {
  type Express,
} from "express";

import cors from "cors";

import pinoHttp from "pino-http";

import router from "./routes";

import { logger } from "./lib/logger";


const app: Express =
  express();


/*
 * CORS
 *
 * The frontend runs on:
 * http://localhost:5173
 *
 * Authentication uses cookies, so
 * credentials must be enabled.
 */
const allowedOrigins = (
  process.env.ALLOWED_ORIGINS ??
  "http://localhost:5173"
)
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
app.use(
  cors({
    origin(
      origin,
      callback,
    ) {
      /*
       * Allow requests without an Origin header.
       *
       * Example:
       * - curl
       * - server-to-server requests
       */
      if (!origin) {
        callback(
          null,
          true,
        );

        return;
      }


      if (
        allowedOrigins.includes(
          origin,
        )
      ) {
        callback(
          null,
          true,
        );

        return;
      }


      callback(
        new Error(
          `CORS blocked for origin: ${origin}`,
        ),
      );
    },


    credentials: true,


    methods: [
      "GET",
      "POST",
      "PUT",
      "PATCH",
      "DELETE",
      "OPTIONS",
    ],


    allowedHeaders: [
      "Content-Type",
      "Authorization",
    ],
  }),
);


/*
 * REQUEST LOGGER
 */
app.use(
  pinoHttp({
    logger,

    serializers: {
      req(req) {
        return {
          id:
            req.id,

          method:
            req.method,

          url:
            req.url?.split(
              "?",
            )[0],
        };
      },


      res(res) {
        return {
          statusCode:
            res.statusCode,
        };
      },
    },
  }),
);


/*
 * REQUEST BODY
 */
app.use(
  express.json(),
);


app.use(
  express.urlencoded({
    extended: true,
  }),
);


/*
 * API ROUTES
 */
app.use(
  "/api",
  router,
);


export default app;
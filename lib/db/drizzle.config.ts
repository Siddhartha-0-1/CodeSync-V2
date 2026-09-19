import { defineConfig } from "drizzle-kit";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";


const __filename =
  fileURLToPath(
    import.meta.url
  );


const __dirname =
  path.dirname(
    __filename
  );


/* =========================================================
   LOAD ROOT ENVIRONMENT FILE
   ========================================================= */

dotenv.config({
  path: path.resolve(
    __dirname,
    "../../.env"
  ),
});


if (
  !process.env.DATABASE_URL
) {

  throw new Error(
    "DATABASE_URL must be set. Check the root .env file."
  );

}


/* =========================================================
   DRIZZLE CONFIG
   ========================================================= */

export default defineConfig({

  schema: path.join(
    __dirname,
    "./src/schema/index.ts"
  ),

  dialect: "postgresql",

  dbCredentials: {

    url:
      process.env.DATABASE_URL,

  },

});
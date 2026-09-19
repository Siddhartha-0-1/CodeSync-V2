import { createRoot } from "react-dom/client";

import {
  setAuthTokenGetter,
  setBaseUrl,
} from "@workspace/api-client-react";

import App from "./App";

import { ErrorBoundary } from "@/components/error-boundary";

import "./index.css";

/* =========================================================
   API SERVER
   ========================================================= */

const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  "http://localhost:3000";

setBaseUrl(
  API_BASE_URL,
);

/* =========================================================
   AUTH TOKEN
   =========================================================

   CodeSync stores the JWT using this key.

   The generated API client will automatically attach:

   Authorization: Bearer <token>
   ========================================================= */

const TOKEN_KEY =
  "codesync_access_token";

setAuthTokenGetter(
  () => {
    if (
      typeof window ===
      "undefined"
    ) {
      return null;
    }

    return localStorage.getItem(
      TOKEN_KEY,
    );
  },
);

/* =========================================================
   APPLICATION
   ========================================================= */

createRoot(
  document.getElementById(
    "root",
  )!,
).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);
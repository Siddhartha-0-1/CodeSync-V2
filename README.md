# CodeSync V2

CodeSync V2 is an open-source collaborative coding platform foundation built for secure user accounts, multi-user workspaces, role-based member management, and project organization.

**Live Demo:** [https://codesync-v2-rxtc.onrender.com/](https://codesync-v2-rxtc.onrender.com/)

---

## Features

- **Authentication & Security:** Local user registration and login using JWT bearer tokens and `bcrypt` password hashing.
- **Workspace Management:** Create and manage workspaces, invite existing users, and control member roles with API-enforced authorization.
- **Project Management:** Create, organize, and open projects inside a dark-themed, IDE-style workspace surface.
- **Type-Safe API Contract:** OpenAPI-driven architecture with automated React client hooks and Zod validation schemas via Orval.
- **Consistent API Responses:** Standardized `{ success, message, data }` and `{ success, message, errors }` response envelopes across all endpoints.

### Roadmap (Phase 2)
- Real-time collaborative editing (Socket.IO)
- Embedded Monaco code editor
- Live workspace chat & Git integration

---

## Tech Stack

- **Monorepo & Runtime:** pnpm workspaces, Node.js 24, TypeScript 5.9
- **Frontend:** React, Vite, Custom Dark Theme System
- **Backend:** Express 5, esbuild (CJS bundle)
- **Database:** PostgreSQL, Drizzle ORM
- **Validation & Codegen:** Zod (`zod/v4`), `drizzle-zod`, Orval (OpenAPI)

---

## Project Structure

```text
├── artifacts/
│   ├── api-server/        # Express 5 API (auth, workspaces, projects, dashboard)
│   └── codesync-v2/       # React + Vite frontend application
├── lib/
│   ├── api-spec/          # OpenAPI contract (openapi.yaml)
│   ├── api-client-react/  # Auto-generated React API client hooks
│   ├── api-zod/           # Auto-generated Zod validation schemas
│   └── db/                # Drizzle PostgreSQL schema (users, workspaces, members, projects)
└── scripts/               # Utility and build scripts

# CodeSync V2

CodeSync V2 is a collaborative coding platform foundation for secure accounts, workspaces, members, and projects.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/codesync-v2` — React/Vite application with auth, dashboard, workspace, project, and IDE placeholder routes.
- `artifacts/api-server/src/modules` — modular authentication, workspace, project, and dashboard API routes.
- `lib/api-spec/openapi.yaml` — source-of-truth API contract; generated clients live in `lib/api-client-react` and `lib/api-zod`.
- `lib/db/src/schema` — Drizzle PostgreSQL schema for users, workspaces, workspace members, and projects.
- `artifacts/codesync-v2/src/index.css` — CodeSync dark visual system and theme tokens.

## Architecture decisions

- Phase 1 intentionally stops at a professional project workspace placeholder; real-time collaboration, Socket.IO, and Monaco are reserved for Phase 2.
- API contracts use consistent `{ success, message, data }` and `{ success, message, errors }` envelopes so frontend mutations and error states have one shape.
- Authentication uses JWT bearer tokens with bcrypt password hashes because the requested Phase 1 specification explicitly calls for local JWT auth.
- Workspace authorization is enforced in the API for every workspace and project operation; the frontend mirrors those permissions for a clearer experience.

## Product

Users can register and log in, create and manage workspaces, invite existing users, manage member roles, create and manage projects, and open a read-only collaborative IDE-style project surface.

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- `SESSION_SECRET` and `DATABASE_URL` must be available to the API workflow.
- Run `pnpm --filter @workspace/api-spec run codegen` after changing `lib/api-spec/openapi.yaml`.
- Run `pnpm --filter @workspace/db run push` after changing the Drizzle schema in development.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details

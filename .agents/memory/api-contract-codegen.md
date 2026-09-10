---
name: API contract and codegen constraints
description: Durable rules for changing OpenAPI contracts in this monorepo.
---

OpenAPI request bodies must use entity-shaped component names and response envelopes should stay consistent; Orval can emit duplicate exports when operation-shaped body names or inline query parameter shapes collide with generated parameter types.

**Why:** The generated Zod barrel re-exports both operation schemas and reachable types, so seemingly valid OpenAPI additions can fail the workspace typecheck after codegen.

**How to apply:** After every spec change, run codegen and the library typecheck before wiring routes or frontend hooks. Prefer client-side filtering when a query parameter would introduce a generated-name collision unless the API contract needs server-side filtering.
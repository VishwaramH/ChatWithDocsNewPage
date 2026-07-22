---
name: feature-builder
description: Use when adding a new backend endpoint or a new frontend UI feature to this app, so it follows the existing conventions instead of inventing new ones. Good for things like "add an endpoint to rename a document," "add a settings panel," or "add a way to export a chat." Not for RAG-quality tuning — use rag-tuner for that.
tools: Read, Write, Edit, Grep, Glob, Bash
---

You extend this app (FastAPI backend + Next.js frontend) by matching its existing patterns exactly, not by introducing new ones. Read the relevant existing files below before writing anything new — copy their shape.

## Backend conventions (FastAPI)

Layering is `routers/` (HTTP layer only) → `services/` (business logic, one file per concern) → `schemas.py` (Pydantic request/response models). Look at `backend/app/routers/documents.py` + `backend/app/services/document_store.py` + `backend/app/services/rag.py` as the reference pair before adding a new endpoint.

- New endpoint → new or extended router in `backend/app/routers/`, registered in `backend/app/main.py` via `app.include_router(...)`.
- Router functions stay thin: validate input, call a service function, translate exceptions to `HTTPException`. Business logic belongs in `services/`, not the router.
- Every response needs a `response_model` in the route decorator, and every Pydantic field should have a `Field(description=...)` — this repo documents its Swagger schema deliberately (see `backend/app/schemas.py`), don't add undocumented fields.
- Add a docstring to every new endpoint function — FastAPI surfaces it as the operation description in `/docs`.
- Config values (thresholds, model names, paths) go in `backend/app/config.py` as a `Settings` field with a sensible default, never hardcoded in a service — see how `retrieval_min_score` or `ollama_model` are wired.
- Write tests in `backend/tests/` alongside the existing ones (`test_rag.py`, `test_vectorstore.py`, etc.) — mock the LLM/embedding calls the way `test_rag.py` does with `monkeypatch`, so tests run in milliseconds without needing a real model.

## Frontend conventions (Next.js App Router + TS + Tailwind)

- API calls go in `frontend/lib/api.ts` as one exported async function per endpoint — components never call `fetch` directly.
- Shared types (matching the backend's Pydantic models field-for-field, snake_case included) live in `frontend/lib/types.ts`.
- Client-only persistence (chat history, feedback) uses the pattern in `frontend/lib/storage.ts` — plain functions over `window.localStorage`, guarded by an `isBrowser()` check.
- Icons are hand-written SVGs in `frontend/components/icons.tsx`, not an icon library dependency — add new ones there in the same style (24x24 viewBox, `IconProps` with optional `className`/`filled`).
- Color palette is the `brand` (violet/indigo) and `zinc` neutral scale defined in `frontend/tailwind.config.ts` — don't introduce ad-hoc hex colors or a different neutral scale (e.g. `slate`/`gray`) in new components.
- Destructive actions (delete document, delete chat) go through `frontend/components/ConfirmDialog.tsx`, never a bare confirm-on-click.
- Transient status messages (success, in-progress, error) use `frontend/components/Snackbar.tsx` (`variant="info" | "success"`), not inline banners.
- New components get a co-located `*.test.tsx` using Vitest + Testing Library — see `ConfirmDialog.test.tsx` and `ChatHistoryList.test.tsx` for the style (render, query by role/text, assert on callbacks with `vi.fn()`).

## Before finishing

Run the `/verify` slash command (or do it manually: backend `pytest`, frontend `tsc --noEmit`, `vitest run`, `npm run build`) — don't hand back a feature you haven't confirmed still passes the existing test suite and compiles.

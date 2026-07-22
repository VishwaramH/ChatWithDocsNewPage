# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

**Chat With Your Docs** — a RAG assistant. Upload PDF/TXT/MD documents, ask questions, get answers grounded only in what those documents say, with cited sources and similarity scores. FastAPI backend, Next.js (App Router + TS) frontend, Chroma (embedded) for vectors, `sentence-transformers` for embeddings, and a local Ollama server for generation — no API key, no per-call cost.

**Read `README.md` before making any architecture-level decision.** It documents every non-obvious trade-off (why Ollama over a hosted API, why no LangChain, why the guardrail is code not prompt, what's deliberately out of scope) — don't re-litigate a decision that's already explained there, and don't silently "improve" something documented as an intentional trade-off.

Two repo-scoped subagents and a slash command already exist for common work here — prefer them over rediscovering conventions from scratch:
- **`/verify`** (`.claude/commands/verify.md`) — runs the full backend + frontend check in one shot. Run this before considering any change done.
- **`rag-tuner`** subagent — retrieval/chunking/guardrail debugging.
- **`feature-builder`** subagent — adding a new backend endpoint or frontend feature that matches existing conventions.

## Commands

### Backend (`backend/`)

```bash
pip install -r requirements.txt
uvicorn app.main:app --reload          # dev server, needs backend/.env (copy from ../.env.example)
pytest -v                               # full suite
pytest tests/test_rag.py -v             # one file
pytest -k smalltalk -v                  # by name/keyword
```

**Windows gotcha:** if `pip install` fails on `torch` with `WinError 206: filename too long`, the project path is too deeply nested for Windows' path-length limit. Create the venv outside the project at a short path instead (e.g. `python -m venv C:\ragvenv`) and run `pytest`/`uvicorn` through that interpreter from the `backend/` directory.

Ollama must be running and the model pulled before the backend can answer real questions (`ollama serve`, `ollama pull llama3.1`) — but the backend itself starts fine without it; only `/chat` on a non-smalltalk, retrieval-grounded question needs Ollama.

### Frontend (`frontend/`)

```bash
npm install
npm run dev                             # dev server, needs frontend/.env.local (NEXT_PUBLIC_API_URL=http://localhost:8000)
npx tsc --noEmit                        # type-check
npm test                                # vitest run, full suite
npx vitest run lib/storage.test.ts      # one file
npm run build                           # production build (delete .next afterward, it isn't committed)
```

### Full stack via Docker

```bash
docker compose up --build
docker compose exec ollama ollama pull llama3.1   # one-time, after containers are up
```

## Architecture

### Backend: routers → services → schemas

`app/routers/` is HTTP-only (validate input, call a service, translate exceptions to `HTTPException`). Business logic lives in `app/services/`, one file per concern. Every response has a `response_model` in `app/schemas.py`, and every field carries a `Field(description=...)` — the generated Swagger UI at `/docs` is meant to be genuinely useful, not a formality. Config (thresholds, model names, paths) is centralized in `app/config.py` as `Settings` fields with defaults, never hardcoded in a service.

### The RAG pipeline (`app/services/rag.py::answer_question`)

Runs in this exact order — understand the short-circuits before touching retrieval logic:

1. **Smalltalk check** (`services/smalltalk.py`) — greetings/thanks/farewells are detected and answered directly. No embedding, no retrieval, no LLM call. Matching works by consuming known phrases from the front of the message until nothing's left, so compound messages like "Hi, how are you" are still recognized as pure smalltalk (a single anchored regex over the whole string would miss this).
2. **Retrieval guardrail** — the question is embedded and compared against Chroma. If no chunk clears `retrieval_min_score`, the backend returns a fixed "not in the docs" answer and **never calls the LLM** — this is a code-level check, not a prompt instruction, deliberately, since a prompt can be talked out of "say you don't know."
3. **Generation** — surviving chunks (capped by `max_context_chars`) are handed to `services/llm.py::generate_answer()`, which is the *only* file that knows Ollama exists. Swapping to a different provider means editing this one file — `rag.py` only depends on `generate_answer(system_prompt, user_prompt) -> str`.

`services/vectorstore.py` passes embeddings into Chroma explicitly (computed via `services/embeddings.py`) rather than using Chroma's built-in embedding function, for the same reason — the embedding model is swappable in one file. `services/document_store.py` is a JSON-file registry, not a database — single-user/single-node scope, documented in the README as the first thing to swap for production.

### Frontend structure

`app/page.tsx` owns top-level state (documents, chats list, active chat id) and composes `Sidebar` + `ChatPanel`. `Sidebar` composes `DocumentPanel` (upload/list) and `ChatHistoryList` (search/select/delete). All API calls go through `lib/api.ts` (one function per endpoint) — components never call `fetch` directly. Types in `lib/types.ts` mirror the backend's Pydantic models field-for-field, snake_case included.

**Chat history is entirely client-side** (`lib/storage.ts`, plain functions over `localStorage`) — the backend has no concept of a "conversation," only stateless per-question retrieval. `ChatPanel` loads/saves the active chat's messages on every exchange; a new chat isn't persisted to storage until its first message is sent.

Design-system conventions new components must match: icons are hand-written SVGs in `components/icons.tsx` (no icon library), palette is the `brand` (violet/indigo) + `zinc` neutral scale in `tailwind.config.ts` (not `slate`/`gray`), destructive actions go through `ConfirmDialog` rather than delete-on-click, and transient status messages use `Snackbar` (`variant="info" | "success"`) rather than inline banners.

### Known, deliberate limitations (don't "fix" without asking)

- Stop-generation (the send/stop button toggle in `ChatPanel`) only aborts the frontend's wait via `AbortController` — it does not cancel the backend's in-flight Ollama call, which keeps running server-side. True cancellation would need the RAG pipeline converted to async with client-disconnect polling.
- No conversation memory across turns — each question is answered independently against retrieval.
- No CI pipeline, no auth/rate-limiting, no retry/backoff around the Ollama call (a local model call either succeeds or the server isn't reachable — retrying "connection refused" wouldn't change the outcome).

See README.md sections (f) and (h) for the full, reasoned list of what's in/out of scope.

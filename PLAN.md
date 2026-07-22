# PLAN — Chat With Your Docs (RAG assistant)

Status: approved by user on 2026-07-21. Building end-to-end.

## Tech stack (confirmed)

| Layer | Choice | Reasoning |
|---|---|---|
| Frontend | Next.js (App Router) + TypeScript + Tailwind | Deployable on Vercel free tier, good DX, clean chat UI |
| Backend | FastAPI (Python) | RAG core (chunking, embeddings, Chroma) is Python-native; avoids a JS/Python seam that NestJS would force |
| Vector store | Chroma, embedded, persisted to local disk | Zero infra, good enough for this scope, swappable later |
| Embeddings | sentence-transformers `all-MiniLM-L6-v2` | Free, local, fast, no API cost/key |
| LLM (generation) | Anthropic Claude API (`claude-sonnet-5`) via Anthropic Python SDK | Confirmed by user — "Claude Code" the CLI is not a runtime dependency; actual generation calls go through the Claude API with an `ANTHROPIC_API_KEY` |
| Deployment (submission) | docker-compose (frontend + backend containers) | One-command reproducible run for reviewers |

## Architecture

```
┌─────────────────────┐      HTTP/JSON       ┌──────────────────────────┐
│  Next.js + TS (UI)  │  ───────────────────▶│   FastAPI backend        │
│  - Upload docs      │                       │  - POST /documents       │
│  - Chat interface   │◀───────────────────  │  - GET  /documents        │
│  - Sources/citations│      answer+sources   │  - DELETE /documents/:id │
└─────────────────────┘                       │  - POST /chat            │
                                               │  - GET  /health          │
                                               └───────────┬──────────────┘
                                                           │
                         ┌─────────────────────────────────┼───────────────────────┐
                         ▼                                  ▼                       ▼
                 sentence-transformers              Chroma (embedded,        Anthropic
                 all-MiniLM-L6-v2                    persisted to disk)       Claude API
                 (local embeddings)                 (vector store)           (generation)
```

## RAG pipeline

1. **Ingest**: accept PDF / txt / md upload → extract text → chunk (~800 tokens, ~120 overlap, sentence-aware splitting) → embed each chunk with MiniLM → store `{id, text, embedding, metadata: {source, page, chunk_index}}` in Chroma.
2. **Retrieve**: embed the user question → Chroma similarity search, top-k (k≈5) → filter by a minimum similarity threshold.
3. **Generate**: assemble a grounded prompt (system instructs: answer only from provided context, cite sources by label, say "I don't know" if context is insufficient) → call Claude → return `{answer, sources[]}`.
4. **Guardrails**: low-similarity → refuse/deflect instead of hallucinating; context length capped; every answer traceable to source chunks shown in the UI.

## What's in scope (build this)
- Working end-to-end RAG: upload → chunk → embed → store → retrieve → generate → cite
- Clean, typed frontend chat UI with document upload/list and expandable citations per answer
- Guardrails: no-context refusal, similarity threshold, capped context window
- Structured logging + per-stage timing; `/health` endpoint
- A handful of backend tests (chunking, retrieval) with pytest
- Dockerized (backend Dockerfile, frontend Dockerfile, docker-compose.yml)
- README.md covering all assignment-required sections

## Explicitly deferred (documented in README, not built)
- Auth / multi-user isolation
- Token-level streaming responses
- Hybrid/keyword+vector re-ranking, query rewriting
- Real cloud deployment (AWS/GCP/etc.) — described conceptually in README only
- Extensive edge-case handling (malformed PDFs, huge files, non-English docs)

## Build order
1. `PLAN.md` (this file)
2. Backend: FastAPI app, config, chunking, embeddings, Chroma vectorstore, Anthropic LLM wrapper, RAG orchestration, routers, tests, Dockerfile, requirements.txt
3. Frontend: Next.js app, chat UI, upload UI, API client, Dockerfile
4. Root: docker-compose.yml, .env.example, Makefile
5. README.md (setup, architecture, productionization, RAG/LLM decisions, engineering standards, AI-tool usage, what's next)
6. Manual run-through + screenshots

# Chat With Your Docs

A small, well-engineered RAG assistant: upload PDF/TXT/MD documents, ask questions, get answers grounded in what those documents actually say — with citations, and an honest "I don't know" when the docs don't cover it.

---

## a. Quick setup

**Requirements:** Docker + Docker Compose. No API key, no signup, no cost — generation runs against a local [Ollama](https://ollama.com) server.

```bash
cp .env.example .env
docker compose up --build

# in a second terminal, once containers are up, pull the model (one-time):
docker compose exec ollama ollama pull llama3.1
```

- Frontend: http://localhost:3000
- Backend API + docs: http://localhost:8000/docs
- Health check: http://localhost:8000/health

Upload a PDF/TXT/MD file in the sidebar, then ask a question in the chat. Each answer shows an expandable "Sources" list with the retrieved chunks and their similarity scores.

**Running without Docker** (for active development):

```bash
# install Ollama separately: https://ollama.com/download
ollama pull llama3.1
ollama serve   # if it isn't already running as a background service

# backend
cd backend
pip install -r requirements.txt
cp ../.env.example .env
uvicorn app.main:app --reload

# frontend (separate terminal)
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

**Running the tests:**

```bash
# backend
cd backend
pip install -r requirements.txt
pytest -v

# frontend
cd frontend
npm install
npm test
```

**API docs:** FastAPI generates interactive Swagger UI at `/docs` (and a ReDoc view at `/redoc`) straight from the route definitions — every endpoint has a description, every response field is documented, and you can call `/documents` and `/chat` directly from the browser without curl. Worth opening once just to see the shape of the API before reading the code.

![Swagger UI overview — how answers are grounded, documents endpoints](./screenshots/08_swagger_api_docs_overview.png)
*The auto-generated Swagger UI at `/docs`: the grounding logic (embed → similarity floor → guardrail → LLM) and the smalltalk short-circuit spelled out above the endpoint list, plus the `documents` group (list/upload/delete).*

![Swagger UI — chat, health, and schemas](./screenshots/09_swagger_api_docs_schemas.png)
*The `chat` and `health` endpoint groups, plus the request/response schemas (`ChatRequest`, `ChatResponse`, `SourceChunk`, etc.) that back every documented field.*

---

## b. Architecture overview

```
┌───────────────────────┐        HTTP/JSON        ┌───────────────────────────┐
│   Next.js + TS (UI)   │ ───────────────────────▶ │     FastAPI backend       │
│   - Upload docs       │                          │   - POST /documents       │
│   - Chat interface    │ ◀─────────────────────── │   - GET  /documents       │
│   - Sources/citations │       answer+sources     │   - DELETE /documents/:id │
└───────────────────────┘                          │   - POST /chat            │
                                                    │   - GET  /health          │
                                                    └─────────────┬─────────────┘
                                                                  │
                             ┌────────────────────────────────────┼────────────────────────────────────┐
                             ▼                                    ▼                                     ▼
                 sentence-transformers                  Chroma (embedded,                            Ollama
                 all-MiniLM-L6-v2                       persisted to disk)                        (local LLM,
                 (local embeddings)                     (vector store)                            no API key)
```

![Architecture diagram](./screenshots/ChatWithDocsArchitecture.png)

**Request flow (upload):** file → extract text (`pypdf` for PDF, plain read for txt/md) → sentence-aware chunking → embed each chunk (MiniLM, local) → store `{id, text, embedding, metadata}` in Chroma → record in a small JSON document registry.

**Request flow (chat):** question → embed the question → Chroma similarity search (top-k) → filter by a minimum-similarity floor → if nothing survives, return a fixed "not in the docs" answer without calling the LLM → otherwise assemble a grounded prompt from the surviving chunks → call the local LLM via Ollama → return `{answer, sources[], grounded}`.

Three services, three containers, one `docker-compose.yml`. No message queue, no separate vector DB service — Chroma runs embedded inside the FastAPI process and persists to a Docker volume; Ollama runs as its own container serving an open model over a local HTTP API.

---

## c. Productionizing, scaling, and deploying on a hyperscaler

This is deliberately a single-container-per-service, single-node setup. To take it to production on AWS/GCP/Azure, in the order I'd actually do it:

1. **Split the embedded vector store out.** Chroma embedded is a single-process, single-writer store — fine for a demo, wrong for concurrent users. I'd move to a managed vector service (Pinecone, or a managed pgvector/OpenSearch instance) so multiple backend replicas can share one index without file-lock contention on a shared volume.
2. **Move the document registry off a JSON file.** Same problem — `document_store.py` is a JSON file guarded by an in-process lock, single-writer, single-node. Replace with Postgres (RDS/Cloud SQL) as soon as there's more than one backend replica.
3. **Containers → managed compute.** Push both images to ECR/Artifact Registry and run on ECS Fargate / Cloud Run / GKE Autopilot rather than raw `docker compose`. The backend is stateless once (1) and (2) are done, so it scales horizontally behind a load balancer with zero code changes.
4. **Frontend → the platform it already wants.** Next.js deploys natively to Vercel (its stated target in this assignment) or to a CDN + edge function setup on Cloudflare — no container needed for the frontend at all in that path.
5. **Async ingestion.** Right now, upload → chunk → embed → store happens synchronously inside the HTTP request. For large PDFs that should move to a background job (SQS/Cloud Tasks + a worker) with the upload endpoint returning immediately and the client polling or getting a webhook/SSE update.
6. **LLM serving at scale.** Ollama on a single container is fine for a demo; in production I'd either run it on GPU-backed instances behind an internal load balancer (if staying open-model), or swap `llm.py` to call a hosted API (Bedrock, Vertex, or Anthropic/OpenAI directly) once there's budget for it — the whole point of isolating the LLM call in one file is that this swap doesn't touch retrieval, chunking, or the API contract at all. Either way, secrets (an API key, if hosted) move from a `.env` file to Secrets Manager / Secret Manager / Key Vault, injected at deploy time.
7. **Observability.** Structured JSON logs shipped to CloudWatch/Cloud Logging; the per-stage timing I already log (embedding time, retrieval time, generation time) becomes the seed for real traces (OpenTelemetry) and dashboards (retrieval hit rate, average similarity score, guardrail-triggered rate, LLM latency/cost).
8. **Auth and multi-tenancy.** Today it's single-user with no auth. Production needs per-user document isolation (a `user_id` column/metadata filter on every Chroma query and every registry row) plus a real auth layer (Cognito/Auth0/Clerk) in front of both the API and the upload flow.
9. **Embedding model serving.** Loading `sentence-transformers` inside the API container works for one replica; at scale I'd pull embedding generation into its own small service (or batch it) so it doesn't compete with request-handling CPU/RAM in the same process.

None of this is hard, it's just explicitly not needed for a single-user assignment demo, and I'd rather say that plainly than gold-plate a take-home.

---

## d. RAG/LLM approach & decisions

### Chunking

Sentence-aware, word-count-approximated chunking (`~800` words per chunk, `~120`-word overlap), implemented in `backend/app/services/chunking.py`. I avoided a hard character-count split because it cuts sentences mid-thought, which hurts both embedding quality and how coherent the cited excerpt reads to the user. I approximate tokens as whitespace-split words rather than pulling in a tokenizer — it's within ~30% of true token count, which is close enough for sizing chunks, and it avoids a dependency whose only job is estimating a number I don't need to be exact.

**Trade-off I accepted:** no semantic/structural chunking (headers, tables, code blocks aren't treated specially). For the document types in scope (PDFs, text, markdown) plain sentence-aware chunking covers the common case; a docs-heavy or code-heavy corpus would benefit from format-aware splitting.

### Embedding model

`sentence-transformers/all-MiniLM-L6-v2` — 384 dimensions, runs on CPU, no API key, no per-call cost, ~80MB. I considered OpenAI/Voyage embeddings (better retrieval quality on some benchmarks) but that adds a second paid API dependency for marginal gains at this scale, and the assignment explicitly named `sentence-transformers`. MiniLM is the standard "good enough, free, local" choice for a demo-scale corpus.

**Trade-off I accepted:** MiniLM's retrieval quality is noticeably behind larger embedding models on nuanced/long-context queries. For a corpus of a few documents this doesn't show; it would start to matter with hundreds of documents and closely related content.

### Vector database

Chroma, embedded/persistent (`PersistentClient`, no separate server process). Zero infra to stand up, persists to a Docker volume, and its Python API is direct enough that I didn't need an abstraction layer over it. I pass in my own embeddings (computed via MiniLM) rather than using Chroma's built-in embedding function — that keeps the embedding model swappable in exactly one file (`embeddings.py`) instead of being implicit inside the vector store config.

**Trade-off I accepted:** embedded Chroma is single-process/single-writer — it does not horizontally scale, and concurrent writers across multiple backend replicas would corrupt or lock the store. Documented as the first thing to change in section (c).

### LLM for generation

**Ollama, serving `llama3.1` (8B) locally — no API key, no per-call cost.** I initially built this against the Anthropic API (Claude Sonnet 5) and switched to Ollama specifically to remove the cost barrier to running and evaluating this project — a hard constraint worth being upfront about rather than working around. `llm.py` is a single ~40-line file that calls Ollama's local `/api/chat` endpoint over plain HTTP (via `httpx`, already a dependency) and returns the response text; `rag.py` only knows about `generate_answer(system_prompt, user_prompt) -> str`, so this was a same-day, contained swap that touched exactly one file plus config, not the retrieval or API layer.

**Trade-off I accepted, explicitly:** an 8B open model answers noticeably less reliably than Claude on nuanced synthesis and consistent per-claim citation — it's more prone to summarizing loosely or dropping a citation format on longer contexts. For a demo corpus of a few documents with clear, factual content (the kind of thing in the assignment's scope), it's serviceable; it is not the choice I'd make if answer quality on ambiguous or adversarial questions mattered. Anthropic/OpenAI/Gemini all remain one-file swaps away — same interface, different HTTP call.

**Why Ollama specifically over other free options:** it's the only option that's genuinely zero-cost _and_ zero-API-key — Groq and Gemini's free tiers still require signup and a key, which is a smaller ask but not "none." Ollama also runs the exact same way locally and in Docker (I added it as a third `docker-compose` service), so there's no dev/prod parity gap from the swap.

### Orchestration framework

None — a plain Python function (`rag.py`) that does: embed → retrieve → filter → build prompt → call LLM → assemble response. I considered LangChain/LlamaIndex. For a pipeline this linear (no branching, no agentic tool-use, no multi-step retrieval), a framework buys abstraction I don't need and a dependency surface I'd have to learn well enough to debug. I'd reach for one if the pipeline grew multi-step retrieval, query rewriting, or agentic behavior — none of which this assignment calls for.

### Prompt & context management

- **System prompt** instructs the model to answer only from the provided context, cite the source document per claim, and say so plainly when the context is insufficient (`rag.py::SYSTEM_PROMPT`).
- **Context assembly** labels each retrieved chunk with `[source: <filename>]` before concatenating, and caps total context length (`max_context_chars`, default 12,000 chars) so a pathological top-k result can't blow past the model's effective context or balloon cost.
- No conversation memory across turns yet — each question is answered independently against retrieval. See "what I'd do differently."

### Guardrails

The most important guardrail is structural, not prompt-based: if no retrieved chunk clears a minimum cosine-similarity floor (`RETRIEVAL_MIN_SCORE`, default `0.25`), the backend **never calls the LLM** and returns a fixed "I couldn't find anything relevant" response instead. This is deliberate — a prompt instruction ("say you don't know") is a request the model can still fail to honor; a code-level check that skips the LLM call entirely can't be talked out of it, and it also saves the API call. Secondary guardrails: capped context length, file-type allowlist on upload (`pdf`/`txt`/`md`), and a system prompt that requires per-claim citation.

### Quality & observability

Each retrieved chunk's similarity score is returned to the frontend and shown to the user — the "show your work" of the guardrail, so a user (or a reviewer) can see _why_ an answer was or wasn't grounded, not just trust it. Backend logs structured timing for each stage (embedding time, retrieval count/threshold pass rate, generation time) via Python's `logging` module — the seed for real dashboards in production, per section (c).

**What's not here:** no automated retrieval-quality eval set (e.g., a fixed set of Q&A pairs scored against golden answers), no per-request cost tracking, no LLM-as-judge quality scoring. All would be the next additions for a longer-lived project — see "what I'd do differently."

---

## e. Key technical decisions and why

| Decision                                   | Why                                                                                                                                                                                              |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FastAPI over NestJS                        | The whole RAG core (chunking, embeddings, Chroma) is Python-native. Splitting it across NestJS + a Python subprocess/service would add a language seam for no benefit at this scope.             |
| Chroma embedded, not a separate service    | Zero infra for a single-user demo; explicitly not the production answer (see section c).                                                                                                         |
| Guardrail as code, not just prompt         | A similarity-floor check that skips the LLM call is unconditional; a system-prompt instruction is a request the model could still ignore.                                                        |
| Ollama over a hosted LLM API               | Zero cost, zero API key — a real constraint for this build, not a hypothetical one. Traded away some answer quality/citation consistency; documented as a conscious trade-off, not a hidden one. |
| JSON file for document registry (not a DB) | Single-user, single-node, small assignment scope — a database for a few dozen rows would be premature. Explicitly called out as the first thing to swap for production.                          |
| No LangChain/LlamaIndex                    | The pipeline is a straight line (embed → retrieve → filter → generate); a framework's abstractions would cost more to learn/debug than they'd save here.                                         |
| Sentence-aware chunking, word-count sizing | Avoids mid-sentence cuts without pulling in a tokenizer dependency just to estimate a number that doesn't need to be exact.                                                                      |

---

## f. Engineering standards followed (and some I skipped)

**Followed:**

- Layered backend (`routers` → `services` → `config`), each service module doing one job (chunking, embeddings, vectorstore, extraction, document registry, LLM calls, RAG orchestration).
- Pydantic models for all API request/response shapes, every field carrying a `Field(description=...)`; `pydantic-settings` for typed, validated config instead of scattered `os.environ` reads.
- Backend test suite (40 tests) covering chunking edge cases, vector store add/query/delete against a real (temp) Chroma instance, the RAG guardrail logic, the smalltalk detector (including the compound-phrase and false-positive cases that a naive regex gets wrong), and the Ollama client's error paths — all mocked at the network boundary so the suite runs in a couple of seconds, not against a real model.
- Frontend test suite (Vitest + React Testing Library) covering the localStorage chat-history logic and the two components with the most actual logic in them (search filtering, the delete-confirmation flow) — not everything is covered, see "skipped" below for where I drew the line.
- Structured logging with per-stage timing instead of scattered `print()`.
- Self-documenting API: FastAPI's generated Swagger UI (`/docs`) isn't left as an afterthought — every route has a docstring, a `response_model`, and documented error responses, so `/docs` is genuinely useful for exploring the API rather than just a formality.
- Dockerized all three services (backend, frontend, Ollama) with a single `docker-compose.yml`, health-checked backend, no hardcoded secrets (`.env.example` committed, `.env` gitignored).
- Typed frontend (TypeScript throughout, shared `types.ts` for API contracts) and a thin `api.ts` client instead of `fetch` calls scattered through components.
- Confirmation dialogs before destructive actions (deleting a document or a chat) instead of delete-on-click; success/in-progress feedback surfaced as toasts rather than silent state changes.

**Skipped, deliberately, and why:**

- **No frontend E2E tests** (a real browser driving the full upload → chat flow) — the component/unit tests cover the logic that's actually likely to break silently (search filtering, storage persistence, confirm-then-delete); I verified the full visual flow manually with screenshots instead of investing in Playwright/Cypress test infra for a two-page app.
- **No CI pipeline** (GitHub Actions running tests on push) — straightforward to add, not done here given the assignment's time box.
- **No rate limiting / auth** on the API — single-user local/demo scope; called out explicitly in section (c) as a production requirement.
- **No retry/backoff around the Ollama call** — a local/self-hosted model call either succeeds or the server isn't reachable/hasn't got the model pulled; both are surfaced as a clear error (`LLMUnavailable`) rather than silently retried, since retrying "model not found" or "connection refused" a few times with backoff wouldn't change the outcome.

---

## g. How I used AI tools in this build

I treated this the way I'd treat working with a very fast, very literal junior engineer: I made the calls, they wrote the code. Concretely — I picked the stack going in (Next.js, a Python backend for the RAG core, Chroma, sentence-transformers), and every time there was a real fork in the road, I made the decision rather than letting the tool default to whatever seemed reasonable. FastAPI over NestJS was mine, because splitting the RAG pipeline across a JS backend and a Python subprocess just to say "we used Node" felt like the wrong trade for a demo this size. The guardrail being a code-level check rather than a prompt instruction was a call I insisted on after thinking about how easily an LLM can be talked out of a "say you don't know" instruction. And when I realized partway through that I didn't want to pay for the Anthropic API just to get this assignment running, I asked for free alternatives, was walked through the options (Ollama, Gemini's free tier, Groq), and picked Ollama specifically because it's the only one that's genuinely zero-cost _and_ zero-signup — that's a constraint about my situation, not something an AI would have surfaced on its own.

Where Claude Code genuinely did the heavy lifting was execution: probably 90% of the actual lines in this repo, if I'm honest about it. Once I'd decided _what_ I wanted — a FastAPI service shaped a certain way, a chunking strategy with sentence-aware boundaries, a UI redesign matching some reference screenshots I had lying around — writing the routers, the Pydantic schemas, the React components, the Dockerfiles, and the tests was largely translation from decision to code, and that's exactly the kind of work I don't mind handing off. What I didn't hand off was judgment: whether a trade-off was acceptable, whether a "fix" was actually solving the root cause or just making an error message go away, whether a design decision needed a fallback plan. When Docker Desktop couldn't reach the internet in the dev sandbox, I didn't let that get papered over — I wanted to know it was a sandbox networking issue and not something wrong with the Dockerfiles, and I made sure that got verified by running the actual services directly instead of just trusting a green checkmark.

A few habits I've settled into working this way: I ask for a plan before big changes and read it before saying go, rather than reviewing a wall of diffs after the fact. Before anything that's hard to undo — a UI redesign, a dependency swap — I ask for a git checkpoint first, specifically so "I don't like this" has a real answer (`git revert`, not "let me try to remember what it looked like before"). And I push back on scope creep — if I ask for a bug fix, I don't want a refactor bundled in with it, and I said so a couple of times when the tool wanted to "improve" something I hadn't asked about.

The one thing I was deliberate about **not** doing is letting the tool write this README's reasoning from scratch. The trade-offs, the "why Ollama over Gemini," the "why no LangChain" — those are my calls, and I wrote this document to reflect that, using the assistant to help me organize and phrase it rather than to invent the justifications after the fact.

**Setting it up for next time:** since I expect to keep extending this with Claude Code rather than by hand, I put some effort into making its memory of this repo actually useful instead of starting from zero every session:

- **`CLAUDE.md`** at the repo root — this is the piece that matters most for "memory used effectively." It's not a copy of this README; it's the condensed, task-oriented version — exact commands (including how to run one test, not just "run the tests"), the RAG pipeline's actual call order with the short-circuits called out, which files are safe to treat as isolated (`llm.py`) versus which encode a real invariant (the guardrail in `rag.py`), and the known, deliberate limitations that shouldn't get "fixed" without asking first. Claude Code reads this automatically at the start of every session in this repo, so a future me (or anyone else picking this up) doesn't re-derive the same context from scratch or, worse, re-decide something that was already decided.
- **`/verify`** slash command — runs the full check (backend pytest, frontend type-check, frontend tests, frontend build) in one shot. This is exactly the loop I ran by hand a dozen times while building this, formalized so it doesn't get skipped later.
- **`rag-tuner`** subagent — scoped to retrieval/chunking/guardrail debugging, so if a future answer looks wrong, whoever's driving doesn't have to re-explain how the similarity threshold or the smalltalk detector works before getting help fixing it.
- **`feature-builder`** subagent — encodes the conventions this repo already follows (routers → services → schemas on the backend; the icon set, color palette, and confirm-dialog/snackbar patterns on the frontend) so a new feature added later matches what's already here instead of introducing a fourth way of doing the same thing.

---

## h. What I'd do differently with more time

1. **Conversation memory.** Right now every question is answered independently; a follow-up like "what about the pricing section?" has no idea what "that" refers to. I'd add a short rolling history to the prompt, with the same context-cap discipline.
2. **A real retrieval eval set.** A fixed list of (question, expected-source-document) pairs run against retrieval on every change, so I'd notice if a chunking-parameter tweak silently hurt recall instead of finding out from a user complaint.
3. **Hybrid retrieval.** Pure cosine similarity over dense embeddings misses exact-keyword matches (part numbers, proper nouns, error codes). BM25 + vector search, merged, would meaningfully improve recall on that class of query.
4. **Re-ranking.** A cheap cross-encoder re-rank pass over the top-20 candidates before picking the final top-5 context chunks — bigger win on precision than raising `k` alone.
5. **Streaming responses.** The current chat waits for the full answer before showing anything. Ollama's `/api/chat` supports token-level streaming natively (just flip `"stream": false` to `true` and consume the newline-delimited JSON chunks) — would make the UI feel much more responsive with zero change to the RAG logic underneath.
6. **Swap the document registry and vector store for real services** the moment there's more than one concurrent user — detailed in section (c).
7. **Basic auth + per-user document isolation** — trivial to add, not needed for a single-user demo, but the first thing I'd add before letting anyone else near this.

---

## Screenshots

Captured from a real run of the current app — Ollama-backed, current violet/zinc UI, chat history sidebar and all. Files are in `/screenshots`.

**1. Returning session — documents + chat history**
![Initial state with documents and chat history](./screenshots/01_initial_state_with_documents_and_chat_history.png)
The app with several documents already uploaded and a populated chat history sidebar (including the search-chats box), showing what a returning session looks like rather than an empty first run.

**2. Upload success**
![Upload success snackbar](./screenshots/02_upload_success_snackbar.png)
The success snackbar that appears after a document finishes uploading and processing, confirming the upload without needing to hunt for it in the document list.

**3. Answer in progress**
![Loading skeleton and processing snackbar](./screenshots/03_loading_skeleton_and_processing_snackbar.png)
Mid-flight state for a question in progress: the message-loading skeleton in the chat pane plus the "generating an answer" processing snackbar (which also surfaces the stop button).

**4. Stopped generation**
![Stop generation](./screenshots/04_stop_generation.png)
The result of hitting stop mid-generation: a distinct dashed, muted "Stopped generating." bubble instead of a normal answer or an error, so a cancelled request reads differently from a failed one.

**5. Delete confirmation**
![Delete confirmation dialog](./screenshots/05_delete_confirmation_dialog.png)
The confirmation dialog shown before deleting a document, guarding against an accidental click on a destructive action.

**6. Grounded answer to a question**
![Question with grounded response](./screenshots/06_question_with_grounded_response.png)
Asking "Tell me about the basic react concepts" against the uploaded `react-guide.md`: the answer is grounded in the document's content (trigger/render/commit phases, the virtual DOM) with an inline source citation rather than a generic, ungrounded explanation.

**7. Expanded sources with similarity scores**
![Expanded sources with similarity scores](./screenshots/07_expanded_sources_with_similarity.png)
The same answer with "Sources" expanded, showing the retrieved chunks from `react-guide.md` alongside their similarity scores (55%, 50%, 48%, 46%) — the actual evidence the answer was grounded in, not just a claim of groundedness.

## Demo recording

`recordings/chat-with-docs-demo-final.mp4` is a screen recording of the app running end-to-end — upload, grounded Q&A with cited sources, the no-context guardrail, chat history, and the stop-generation control — as a single continuous walkthrough rather than isolated stills.

Compressed to ~36MB, comfortably under GitHub's 100MB per-file limit, so it pushes normally with the rest of the repo — no Git LFS needed.

import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.routers import chat, documents

settings = get_settings()
logging.basicConfig(
    level=settings.log_level,
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)

API_DESCRIPTION = """
Backend for **Chat With Your Docs** — upload PDF/TXT/MD files, then ask
questions answered only from what those documents actually say.

### How answers are grounded

1. A question is embedded and compared against uploaded document chunks in
   Chroma (cosine similarity).
2. If nothing clears the similarity floor (`RETRIEVAL_MIN_SCORE`), the API
   returns a fixed "not in the docs" answer and **never calls the LLM** —
   this is enforced in code, not just prompted for.
3. Otherwise, the surviving chunks are passed to a local Ollama model as
   context, and the generated answer is returned along with the exact
   chunks (and similarity scores) it was grounded in.

Greetings and other chit-chat ("Hi", "thanks", "who are you?") are detected
before retrieval and answered directly, without touching the vector store
or the LLM.
"""

OPENAPI_TAGS = [
    {
        "name": "documents",
        "description": "Upload, list, and delete the documents that answers are grounded in.",
    },
    {
        "name": "chat",
        "description": "Ask a question and get an answer grounded in uploaded documents.",
    },
    {
        "name": "health",
        "description": "Liveness check for deployment/orchestration tooling.",
    },
]

app = FastAPI(
    title="Chat With Your Docs API",
    description=API_DESCRIPTION,
    version="1.0.0",
    openapi_tags=OPENAPI_TAGS,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(documents.router)
app.include_router(chat.router)


@app.get(
    "/health",
    tags=["health"],
    summary="Liveness check",
    response_description="Always returns ok if the process is up.",
)
def health():
    """Returns 200 as soon as the FastAPI process is serving requests.

    Does not check Chroma, the embedding model, or Ollama connectivity —
    it's a liveness probe, not a readiness probe.
    """
    return {"status": "ok"}

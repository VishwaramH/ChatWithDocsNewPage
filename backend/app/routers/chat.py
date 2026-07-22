import logging

from fastapi import APIRouter, HTTPException

from app.schemas import ChatRequest, ChatResponse
from app.services.llm import LLMUnavailable
from app.services.rag import answer_question

logger = logging.getLogger("rag")
router = APIRouter(tags=["chat"])


@router.post(
    "/chat",
    response_model=ChatResponse,
    summary="Ask a question about uploaded documents",
    response_description="The generated answer, its source chunks, and whether it was grounded.",
    responses={
        400: {"description": "Question was empty or whitespace-only."},
        502: {"description": "The local LLM (Ollama) is unreachable or the configured model isn't pulled."},
    },
)
def chat(request: ChatRequest):
    """Answers a question using retrieval-augmented generation over uploaded documents.

    Three possible outcomes, distinguishable via `grounded` / `is_smalltalk`:

    - **Smalltalk** (`is_smalltalk: true`) — greetings/thanks/farewells answered directly,
      no retrieval or LLM call made.
    - **No relevant context** (`grounded: false`) — no document chunk cleared the similarity
      floor; a fixed "not in the docs" answer is returned without calling the LLM.
    - **Grounded answer** (`grounded: true`) — retrieval found relevant chunks, the LLM
      generated an answer from them, and `sources` lists exactly what it was given.
    """
    if not request.question.strip():
        raise HTTPException(400, "Question must not be empty")
    try:
        return answer_question(request.question)
    except LLMUnavailable as e:
        logger.error("LLM call failed: %s", e)
        raise HTTPException(502, str(e)) from e

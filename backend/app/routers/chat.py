import logging

from fastapi import APIRouter, HTTPException

from app.schemas import ChatRequest, ChatResponse
from app.services.llm import LLMUnavailable
from app.services.rag import answer_question

logger = logging.getLogger("rag")
router = APIRouter(tags=["chat"])


@router.post("/chat", response_model=ChatResponse)
def chat(request: ChatRequest):
    if not request.question.strip():
        raise HTTPException(400, "Question must not be empty")
    try:
        return answer_question(request.question)
    except LLMUnavailable as e:
        logger.error("LLM call failed: %s", e)
        raise HTTPException(502, str(e)) from e

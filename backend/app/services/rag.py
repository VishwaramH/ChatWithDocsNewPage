"""RAG orchestration: ingest documents, retrieve context, generate answers.

Guardrails live here, not in the prompt alone: if retrieval can't find
anything above the similarity floor, we skip the LLM call entirely and
return a fixed "not in the docs" answer rather than letting the model
guess from parametric knowledge.
"""
import logging
import time
import uuid
from datetime import datetime, timezone

from app.config import get_settings
from app.schemas import SourceChunk
from app.services import document_store, extraction, llm
from app.services.chunking import chunk_text
from app.services.embeddings import embed_query, embed_texts
from app.services.smalltalk import smalltalk_reply
from app.services.vectorstore import add_chunks, delete_document, query

logger = logging.getLogger("rag")

SYSTEM_PROMPT = """You are a documentation assistant. Answer the user's question using ONLY the \
context excerpts provided below. Each excerpt is labeled with its source document.

Rules:
- Cite the source document name for every claim you make, e.g. "(source: handbook.pdf)".
- If the context does not contain enough information to answer, say so plainly — do not guess \
or use knowledge from outside the provided context.
- Keep answers concise and directly responsive to the question."""

NO_CONTEXT_ANSWER = (
    "I couldn't find anything relevant to that question in the uploaded documents. "
    "Try rephrasing, or upload a document that covers this topic."
)


def ingest_document(filename: str, content: bytes) -> dict:
    settings = get_settings()
    text = extraction.extract_text(filename, content)
    if not text.strip():
        raise ValueError("No extractable text found in document")

    chunks = chunk_text(text, settings.chunk_size_tokens, settings.chunk_overlap_tokens)
    if not chunks:
        raise ValueError("Document produced no chunks")

    doc_id = str(uuid.uuid4())
    chunk_ids = [f"{doc_id}_{c.chunk_index}" for c in chunks]
    texts = [c.text for c in chunks]

    t0 = time.perf_counter()
    embeddings = embed_texts(texts)
    logger.info("embedded %d chunks in %.2fs", len(texts), time.perf_counter() - t0)

    metadatas = [
        {"doc_id": doc_id, "source": filename, "chunk_index": c.chunk_index} for c in chunks
    ]
    add_chunks(doc_id, chunk_ids, texts, embeddings, metadatas)

    uploaded_at = datetime.now(timezone.utc).isoformat()
    document_store.add_document(doc_id, filename, len(chunks), uploaded_at)

    return {"id": doc_id, "filename": filename, "num_chunks": len(chunks), "uploaded_at": uploaded_at}


def remove_document(doc_id: str) -> bool:
    if document_store.get_document(doc_id) is None:
        return False
    delete_document(doc_id)
    document_store.remove_document(doc_id)
    return True


def _build_context(chunks) -> str:
    parts = []
    total_chars = 0
    settings = get_settings()
    for chunk in chunks:
        block = f"[source: {chunk.metadata.get('source')}]\n{chunk.text}"
        if total_chars + len(block) > settings.max_context_chars:
            break
        parts.append(block)
        total_chars += len(block)
    return "\n\n---\n\n".join(parts)


def answer_question(question: str) -> dict:
    reply = smalltalk_reply(question)
    if reply is not None:
        return {"answer": reply, "sources": [], "grounded": True, "is_smalltalk": True}

    settings = get_settings()

    t0 = time.perf_counter()
    query_embedding = embed_query(question)
    retrieved = query(query_embedding, settings.retrieval_top_k)
    retrieval_ms = (time.perf_counter() - t0) * 1000

    relevant = [c for c in retrieved if c.score >= settings.retrieval_min_score]
    logger.info(
        "retrieval: %d candidates, %d above threshold (%.1fms)",
        len(retrieved),
        len(relevant),
        retrieval_ms,
    )

    if not relevant:
        return {"answer": NO_CONTEXT_ANSWER, "sources": [], "grounded": False}

    context = _build_context(relevant)
    user_prompt = f"Context:\n\n{context}\n\nQuestion: {question}"

    t1 = time.perf_counter()
    answer = llm.generate_answer(SYSTEM_PROMPT, user_prompt)
    logger.info("generation took %.2fs", time.perf_counter() - t1)

    sources = [
        SourceChunk(
            document_id=c.metadata.get("doc_id", ""),
            filename=c.metadata.get("source", "unknown"),
            chunk_index=c.metadata.get("chunk_index", 0),
            text=c.text,
            score=round(c.score, 4),
        )
        for c in relevant
    ]
    return {"answer": answer, "sources": sources, "grounded": True}

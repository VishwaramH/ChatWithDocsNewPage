"""Chroma-backed vector store for document chunks.

Embedded/local Chroma persisted to disk — no separate vector DB service to
run. We pass our own embeddings in (computed via sentence-transformers)
rather than using Chroma's built-in embedding function, so the embedding
model is explicit and swappable in one place (services/embeddings.py).
"""
from dataclasses import dataclass
from functools import lru_cache

import chromadb

from app.config import get_settings


@dataclass
class RetrievedChunk:
    id: str
    text: str
    score: float
    metadata: dict


@lru_cache
def get_client() -> chromadb.ClientAPI:
    settings = get_settings()
    return chromadb.PersistentClient(path=settings.chroma_persist_dir)


@lru_cache
def get_collection():
    settings = get_settings()
    client = get_client()
    return client.get_or_create_collection(
        name=settings.chroma_collection_name,
        metadata={"hnsw:space": "cosine"},
    )


def add_chunks(
    doc_id: str,
    chunk_ids: list[str],
    texts: list[str],
    embeddings: list[list[float]],
    metadatas: list[dict],
) -> None:
    if not chunk_ids:
        return
    get_collection().add(
        ids=chunk_ids,
        embeddings=embeddings,
        documents=texts,
        metadatas=metadatas,
    )


def query(query_embedding: list[float], top_k: int) -> list[RetrievedChunk]:
    collection = get_collection()
    if collection.count() == 0:
        return []
    result = collection.query(
        query_embeddings=[query_embedding],
        n_results=min(top_k, collection.count()),
    )
    out: list[RetrievedChunk] = []
    ids = result["ids"][0]
    docs = result["documents"][0]
    metas = result["metadatas"][0]
    distances = result["distances"][0]
    for i, doc_id_, doc_text, meta, dist in zip(range(len(ids)), ids, docs, metas, distances):
        # Chroma returns cosine *distance* (1 - cosine_similarity); convert to similarity.
        similarity = 1.0 - dist
        out.append(RetrievedChunk(id=doc_id_, text=doc_text, score=similarity, metadata=meta))
    return out


def delete_document(doc_id: str) -> None:
    get_collection().delete(where={"doc_id": doc_id})


def count_chunks_for_document(doc_id: str) -> int:
    result = get_collection().get(where={"doc_id": doc_id})
    return len(result["ids"])

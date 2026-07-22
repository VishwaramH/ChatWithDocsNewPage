"""Local embedding generation via sentence-transformers.

Loaded once per process (the model is ~80MB) and reused across requests.
"""
from functools import lru_cache

from app.config import get_settings


@lru_cache
def get_embedder():
    # Imported lazily: sentence-transformers pulls in torch, which is slow to
    # import and unnecessary for code paths (like tests) that mock embeddings.
    from sentence_transformers import SentenceTransformer

    settings = get_settings()
    return SentenceTransformer(settings.embedding_model_name)


def embed_texts(texts: list[str]) -> list[list[float]]:
    if not texts:
        return []
    model = get_embedder()
    vectors = model.encode(texts, normalize_embeddings=True, show_progress_bar=False)
    return vectors.tolist()


def embed_query(text: str) -> list[float]:
    return embed_texts([text])[0]

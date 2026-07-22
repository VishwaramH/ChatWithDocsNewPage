from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = "llama3.1"
    ollama_timeout_seconds: float = 300.0
    # Ollama's own default is "5m" — if two questions are more than 5 minutes
    # apart, it unloads the model from RAM and the next request pays a silent
    # cold-start cost (reloading a multi-GB model from disk) on top of actual
    # generation time. Keeping it loaded for the length of a normal session
    # avoids that without pinning it in memory forever.
    ollama_keep_alive: str = "30m"

    embedding_model_name: str = "all-MiniLM-L6-v2"

    chroma_persist_dir: str = str(BASE_DIR / "data" / "chroma")
    chroma_collection_name: str = "documents"
    upload_dir: str = str(BASE_DIR / "data" / "uploads")

    chunk_size_tokens: int = 800
    chunk_overlap_tokens: int = 120

    retrieval_top_k: int = 5
    retrieval_min_score: float = 0.25  # cosine similarity floor before we call it "no context"

    max_context_chars: int = 12000

    cors_origins: list[str] = ["http://localhost:3000"]

    log_level: str = "INFO"


@lru_cache
def get_settings() -> Settings:
    return Settings()

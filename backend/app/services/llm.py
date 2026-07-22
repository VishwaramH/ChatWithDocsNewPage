"""Thin wrapper around a local Ollama server for answer generation.

Ollama replaces a paid hosted LLM here: it runs an open model (default
llama3.1) entirely on local/self-hosted hardware, so there's no API key and
no per-call cost. The trade-off is answer quality, especially on nuanced
citation-following — documented in the README.

generate_answer() is the only function the rest of the app depends on
(app/services/rag.py calls it with a system prompt + user prompt and gets a
string back), so swapping to a different provider later means editing only
this file.
"""
import httpx

from app.config import get_settings


class LLMUnavailable(Exception):
    """Raised when the Ollama server can't be reached or the model isn't pulled."""


def generate_answer(system_prompt: str, user_prompt: str) -> str:
    settings = get_settings()
    url = f"{settings.ollama_base_url.rstrip('/')}/api/chat"
    payload = {
        "model": settings.ollama_model,
        "stream": False,
        "keep_alive": settings.ollama_keep_alive,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
    }

    try:
        response = httpx.post(url, json=payload, timeout=settings.ollama_timeout_seconds)
    except httpx.ConnectError as e:
        raise LLMUnavailable(
            f"Could not reach Ollama at {settings.ollama_base_url}. "
            "Is it running? Start it with `ollama serve` (or `docker compose up ollama`)."
        ) from e
    except httpx.TimeoutException as e:
        raise LLMUnavailable(
            f"Ollama did not respond within {settings.ollama_timeout_seconds:.0f}s. "
            f"'{settings.ollama_model}' may be too slow for this machine's hardware, or still "
            "loading into memory on its first call — try again, increase OLLAMA_TIMEOUT_SECONDS, "
            "or switch to a smaller model (e.g. `ollama pull llama3.2` and set OLLAMA_MODEL=llama3.2)."
        ) from e

    if response.status_code == 404:
        raise LLMUnavailable(
            f"Model '{settings.ollama_model}' is not available on this Ollama server. "
            f"Pull it first with `ollama pull {settings.ollama_model}`."
        )
    response.raise_for_status()

    return response.json()["message"]["content"]

"""Lightweight JSON-backed registry of uploaded documents.

This is intentionally not a database: the assignment scope is a single-user,
local/dockerized demo, so a JSON file guarded by a lock is enough to track
"what have I uploaded" without standing up Postgres for a handful of rows.
See README "what I'd do differently" for the production-scale alternative.
"""
import json
import threading
from pathlib import Path

from app.config import get_settings

_lock = threading.Lock()


def _registry_path() -> Path:
    settings = get_settings()
    path = Path(settings.upload_dir).parent / "documents.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    return path


def _read() -> dict:
    path = _registry_path()
    if not path.exists():
        return {}
    with path.open("r", encoding="utf-8") as f:
        return json.load(f)


def _write(data: dict) -> None:
    path = _registry_path()
    with path.open("w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)


def add_document(doc_id: str, filename: str, num_chunks: int, uploaded_at: str) -> None:
    with _lock:
        data = _read()
        data[doc_id] = {
            "id": doc_id,
            "filename": filename,
            "num_chunks": num_chunks,
            "uploaded_at": uploaded_at,
        }
        _write(data)


def list_documents() -> list[dict]:
    with _lock:
        return sorted(_read().values(), key=lambda d: d["uploaded_at"])


def get_document(doc_id: str) -> dict | None:
    with _lock:
        return _read().get(doc_id)


def remove_document(doc_id: str) -> None:
    with _lock:
        data = _read()
        data.pop(doc_id, None)
        _write(data)

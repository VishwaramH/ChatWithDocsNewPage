import shutil
import tempfile

import pytest

from app.config import get_settings
from app.services import vectorstore


@pytest.fixture
def temp_chroma_dir(monkeypatch):
    tmp_dir = tempfile.mkdtemp()
    monkeypatch.setenv("CHROMA_PERSIST_DIR", tmp_dir)
    monkeypatch.setenv("CHROMA_COLLECTION_NAME", "test_documents")
    get_settings.cache_clear()
    vectorstore.get_client.cache_clear()
    vectorstore.get_collection.cache_clear()
    yield tmp_dir
    vectorstore.get_collection.cache_clear()
    vectorstore.get_client.cache_clear()
    get_settings.cache_clear()
    shutil.rmtree(tmp_dir, ignore_errors=True)

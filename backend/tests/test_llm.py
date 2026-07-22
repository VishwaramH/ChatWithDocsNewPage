import httpx
import pytest

from app.services import llm


def test_connection_error_raises_clear_message(monkeypatch):
    def fake_post(*args, **kwargs):
        raise httpx.ConnectError("connection refused")

    monkeypatch.setattr(llm.httpx, "post", fake_post)

    with pytest.raises(llm.LLMUnavailable, match="Is it running"):
        llm.generate_answer("system", "user")


def test_timeout_raises_clear_message(monkeypatch):
    def fake_post(*args, **kwargs):
        raise httpx.ReadTimeout("timed out")

    monkeypatch.setattr(llm.httpx, "post", fake_post)

    with pytest.raises(llm.LLMUnavailable, match="did not respond"):
        llm.generate_answer("system", "user")


def test_missing_model_raises_clear_message(monkeypatch):
    class FakeResponse:
        status_code = 404

    monkeypatch.setattr(llm.httpx, "post", lambda *a, **k: FakeResponse())

    with pytest.raises(llm.LLMUnavailable, match="Pull it first"):
        llm.generate_answer("system", "user")


def test_successful_response_returns_message_content(monkeypatch):
    class FakeResponse:
        status_code = 200

        def raise_for_status(self):
            pass

        def json(self):
            return {"message": {"content": "Paris (source: geo.txt)"}}

    monkeypatch.setattr(llm.httpx, "post", lambda *a, **k: FakeResponse())

    assert llm.generate_answer("system", "user") == "Paris (source: geo.txt)"

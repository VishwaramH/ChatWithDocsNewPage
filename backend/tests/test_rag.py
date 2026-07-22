from app.services import rag
from app.services.vectorstore import RetrievedChunk


def test_smalltalk_skips_retrieval_and_llm_entirely(monkeypatch):
    called = {"embed": False, "llm": False}
    monkeypatch.setattr(rag, "embed_query", lambda q: called.__setitem__("embed", True))
    monkeypatch.setattr(rag.llm, "generate_answer", lambda s, u: called.__setitem__("llm", True))

    result = rag.answer_question("Hi")

    assert result["is_smalltalk"] is True
    assert result["grounded"] is True
    assert result["sources"] == []
    assert called["embed"] is False
    assert called["llm"] is False


def test_no_relevant_chunks_skips_llm_and_returns_guardrail_answer(monkeypatch):
    monkeypatch.setattr(rag, "embed_query", lambda q: [0.0, 0.0, 0.0])
    monkeypatch.setattr(rag, "query", lambda embedding, top_k: [])

    called = {"llm": False}

    def fake_generate_answer(system_prompt, user_prompt):
        called["llm"] = True
        return "should not be reached"

    monkeypatch.setattr(rag.llm, "generate_answer", fake_generate_answer)

    result = rag.answer_question("What is the meaning of life?")

    assert result["grounded"] is False
    assert result["sources"] == []
    assert result["answer"] == rag.NO_CONTEXT_ANSWER
    assert called["llm"] is False


def test_low_similarity_chunks_are_filtered_out(monkeypatch):
    monkeypatch.setattr(rag, "embed_query", lambda q: [0.0, 0.0, 0.0])
    monkeypatch.setattr(
        rag,
        "query",
        lambda embedding, top_k: [
            RetrievedChunk(id="c1", text="irrelevant", score=0.05, metadata={"source": "a.txt"})
        ],
    )
    monkeypatch.setattr(rag.llm, "generate_answer", lambda s, u: "unused")

    result = rag.answer_question("anything")

    assert result["grounded"] is False


def test_relevant_chunks_call_llm_and_return_sources(monkeypatch):
    monkeypatch.setattr(rag, "embed_query", lambda q: [0.0, 0.0, 0.0])
    monkeypatch.setattr(
        rag,
        "query",
        lambda embedding, top_k: [
            RetrievedChunk(
                id="doc1_0",
                text="Paris is the capital of France.",
                score=0.9,
                metadata={"doc_id": "doc1", "source": "geo.txt", "chunk_index": 0},
            )
        ],
    )
    monkeypatch.setattr(rag.llm, "generate_answer", lambda s, u: "Paris (source: geo.txt)")

    result = rag.answer_question("What is the capital of France?")

    assert result["grounded"] is True
    assert result["answer"] == "Paris (source: geo.txt)"
    assert len(result["sources"]) == 1
    assert result["sources"][0].filename == "geo.txt"

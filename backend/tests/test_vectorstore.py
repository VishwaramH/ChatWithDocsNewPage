from app.services import vectorstore


def test_add_and_query_returns_most_similar_chunk_first(temp_chroma_dir):
    vectorstore.add_chunks(
        doc_id="doc1",
        chunk_ids=["doc1_0", "doc1_1"],
        texts=["cats are great pets", "the stock market fell today"],
        embeddings=[[1.0, 0.0, 0.0], [0.0, 1.0, 0.0]],
        metadatas=[
            {"doc_id": "doc1", "source": "a.txt", "chunk_index": 0},
            {"doc_id": "doc1", "source": "a.txt", "chunk_index": 1},
        ],
    )

    results = vectorstore.query([1.0, 0.0, 0.0], top_k=2)

    assert len(results) == 2
    assert results[0].text == "cats are great pets"
    assert results[0].score > results[1].score


def test_query_on_empty_collection_returns_nothing(temp_chroma_dir):
    assert vectorstore.query([1.0, 0.0, 0.0], top_k=5) == []


def test_delete_document_removes_its_chunks(temp_chroma_dir):
    vectorstore.add_chunks(
        doc_id="doc1",
        chunk_ids=["doc1_0"],
        texts=["hello world"],
        embeddings=[[1.0, 0.0, 0.0]],
        metadatas=[{"doc_id": "doc1", "source": "a.txt", "chunk_index": 0}],
    )
    assert vectorstore.count_chunks_for_document("doc1") == 1

    vectorstore.delete_document("doc1")

    assert vectorstore.count_chunks_for_document("doc1") == 0

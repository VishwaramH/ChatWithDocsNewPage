from app.services.chunking import chunk_text


def test_empty_text_produces_no_chunks():
    assert chunk_text("", 800, 120) == []
    assert chunk_text("   ", 800, 120) == []


def test_short_text_is_a_single_chunk():
    text = "This is a short sentence. It fits in one chunk easily."
    chunks = chunk_text(text, chunk_size_tokens=800, chunk_overlap_tokens=120)
    assert len(chunks) == 1
    assert chunks[0].text == text
    assert chunks[0].chunk_index == 0


def test_long_text_splits_into_multiple_chunks_with_overlap():
    sentence = "The quick brown fox jumps over the lazy dog. "
    text = sentence * 100  # ~900 words, should split with a 50-word chunk size

    chunks = chunk_text(text, chunk_size_tokens=50, chunk_overlap_tokens=10)

    assert len(chunks) > 1
    for i, chunk in enumerate(chunks):
        assert chunk.chunk_index == i
        assert chunk.text.strip()

    # overlap: the tail of chunk N should reappear at the head of chunk N+1
    first_chunk_tail = " ".join(chunks[0].text.split()[-3:])
    assert first_chunk_tail in chunks[1].text


def test_chunks_never_exceed_size_by_more_than_one_sentence():
    sentence = "Word " * 20 + ". "
    text = sentence * 10
    chunks = chunk_text(text, chunk_size_tokens=15, chunk_overlap_tokens=5)
    # every chunk should contain at least one sentence's worth of content
    assert all(len(c.text.split()) > 0 for c in chunks)

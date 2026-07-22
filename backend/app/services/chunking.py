"""Sentence-aware text chunking.

We approximate "tokens" as whitespace-split words (1 word ~= 1.3 tokens for
English prose). That's close enough for sizing chunks and avoids pulling in
a tokenizer dependency just to count context length.
"""
import re
from dataclasses import dataclass, field

_SENTENCE_SPLIT_RE = re.compile(r"(?<=[.!?])\s+(?=[A-Z0-9])")


@dataclass
class Chunk:
    text: str
    chunk_index: int
    metadata: dict = field(default_factory=dict)


def _split_sentences(text: str) -> list[str]:
    text = re.sub(r"\s+", " ", text).strip()
    if not text:
        return []
    return [s.strip() for s in _SENTENCE_SPLIT_RE.split(text) if s.strip()]


def _word_count(text: str) -> int:
    return len(text.split())


def chunk_text(
    text: str,
    chunk_size_tokens: int = 800,
    chunk_overlap_tokens: int = 120,
) -> list[Chunk]:
    """Greedily pack sentences into chunks up to `chunk_size_tokens` words,
    carrying the trailing `chunk_overlap_tokens` words of context into the
    next chunk so retrieval doesn't lose meaning at a chunk boundary.
    """
    sentences = _split_sentences(text)
    if not sentences:
        return []

    chunks: list[Chunk] = []
    current: list[str] = []
    current_words = 0

    def flush():
        nonlocal current, current_words
        if not current:
            return
        chunks.append(Chunk(text=" ".join(current), chunk_index=len(chunks)))
        # keep the tail of the current chunk as overlap for the next one
        overlap_sentences: list[str] = []
        overlap_words = 0
        for s in reversed(current):
            w = _word_count(s)
            if overlap_words + w > chunk_overlap_tokens:
                break
            overlap_sentences.insert(0, s)
            overlap_words += w
        current = overlap_sentences
        current_words = overlap_words

    for sentence in sentences:
        sentence_words = _word_count(sentence)
        if current_words + sentence_words > chunk_size_tokens and current:
            flush()
        current.append(sentence)
        current_words += sentence_words

    flush()
    return chunks

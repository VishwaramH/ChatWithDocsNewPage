"""Detects conversational chit-chat (greetings, thanks, farewells) so it can
be answered directly instead of falling through to the retrieval guardrail.

Without this, a message like "Hi" retrieves no relevant document chunks (there
aren't any to find) and trips the same "I couldn't find anything relevant"
guardrail meant for real unanswerable questions — which reads as broken, not
cautious.

Matching works by repeatedly consuming a smalltalk phrase from the front of
the message (skipping separators like ", " in between) until nothing is left.
This is what makes compound messages like "Hi, how are you" or "hi how are
you" (no comma at all) work — they're two smalltalk phrases back to back, not
one exact phrase, so a single anchored regex over the whole string would miss
them. If any leftover text can't be consumed, the whole message is treated as
a real question (a false negative just falls through to normal retrieval,
which is safe; a false positive would wrongly suppress a real answer).
"""
import re

_PATTERNS: list[tuple[str, re.Pattern]] = [
    (
        "greeting",
        re.compile(
            r"(?:hi+|hello+|hey+|yo|sup|good\s*(?:morning|afternoon|evening|night))\b"
            r"(?:\s+(?:there|again|everyone|all)\b)?",
            re.I,
        ),
    ),
    (
        "how_are_you",
        re.compile(r"(?:how'?s it going|how is it going|how are you(?: doing)?|what'?s up)\b", re.I),
    ),
    (
        "about",
        re.compile(
            r"(?:who are you|what are you|what can you do|what can you help(?: me)? with)\b", re.I
        ),
    ),
    ("thanks", re.compile(r"(?:thanks|thank you|thx|ty|appreciate it|cheers)\b", re.I)),
    ("bye", re.compile(r"(?:bye|goodbye|see you|see ya|good night)\b", re.I)),
]

_LEADING_SEPARATOR_RE = re.compile(r"^[\s,.;!?]+")

_CATEGORY_REPLIES = {
    "greeting": "Hello!",
    "how_are_you": (
        "I'm doing well, thanks for asking — I'm just a retrieval assistant, so I don't have "
        "good or bad days."
    ),
    "about": (
        "I'm a documents Q&A assistant — upload PDFs, text, or markdown files and ask me "
        "questions about them. I only answer from what's actually in your documents, and I'll "
        "cite my sources."
    ),
    "thanks": "You're welcome!",
    "bye": "Goodbye! Come back anytime you have more questions about your documents.",
}
_CALL_TO_ACTION = (
    "Upload a document and ask me a question about it — I'll answer using only what's in your "
    "files, with sources cited."
)


def _consume_one(remaining: str) -> tuple[str, str] | None:
    """Match a single smalltalk phrase at the very start of `remaining`.

    Returns (category, rest-of-string-after-the-match) or None if nothing
    matches at position 0.
    """
    for category, pattern in _PATTERNS:
        match = pattern.match(remaining)
        if match:
            return category, remaining[match.end():]
    return None


def _compose_reply(categories: list[str]) -> str:
    seen = list(dict.fromkeys(categories))  # dedupe, keep first-seen order
    parts = [_CATEGORY_REPLIES[c] for c in seen]
    if set(seen) <= {"greeting", "how_are_you"}:
        parts.append(_CALL_TO_ACTION)
    return " ".join(parts)


def smalltalk_reply(question: str) -> str | None:
    """Return a canned reply if `question` is entirely chit-chat, else None."""
    remaining = question.strip()
    if not remaining:
        return None

    categories: list[str] = []
    while remaining:
        result = _consume_one(remaining)
        if result is None:
            return None  # leftover text isn't smalltalk — treat the whole message as a real question
        category, rest = result
        categories.append(category)
        remaining = _LEADING_SEPARATOR_RE.sub("", rest).strip()

    return _compose_reply(categories)

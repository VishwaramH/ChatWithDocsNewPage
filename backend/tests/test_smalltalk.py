import pytest

from app.services.smalltalk import smalltalk_reply


@pytest.mark.parametrize(
    "question",
    ["Hi", "hi!", "Hello", "hey there", "Good morning", "How are you?", "what's up",
     "who are you?", "what can you do", "Thanks!", "thank you", "bye", "goodbye"],
)
def test_recognizes_common_smalltalk(question):
    assert smalltalk_reply(question) is not None


@pytest.mark.parametrize(
    "question",
    [
        "Hi, how are you",
        "Hi how are you",
        "hi how are you?",
        "Hello there, what can you do?",
        "Thanks, bye",
        "hey, who are you",
    ],
)
def test_recognizes_compound_smalltalk(question):
    assert smalltalk_reply(question) is not None


@pytest.mark.parametrize(
    "question",
    [
        "How much is the equipment stipend?",
        "What does the handbook say about remote work?",
        "hiring process for engineers",  # contains "hi" but isn't a greeting
        "history of the company",  # contains "hi" but isn't a greeting
        "Thanks, and what does the handbook say about vacation days?",  # real question tacked on
        "",
    ],
)
def test_does_not_flag_real_questions(question):
    assert smalltalk_reply(question) is None

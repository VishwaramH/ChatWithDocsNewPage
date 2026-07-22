from pydantic import BaseModel, Field


class DocumentOut(BaseModel):
    """A document that has been uploaded, chunked, and embedded into the vector store."""

    id: str = Field(description="Server-generated document ID (UUID4).")
    filename: str = Field(description="Original filename as uploaded.")
    num_chunks: int = Field(description="How many chunks this document was split into.")
    uploaded_at: str = Field(description="ISO 8601 UTC timestamp of when the upload completed.")

    model_config = {
        "json_schema_extra": {
            "examples": [
                {
                    "id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
                    "filename": "employee_handbook.pdf",
                    "num_chunks": 12,
                    "uploaded_at": "2026-01-15T10:30:00+00:00",
                }
            ]
        }
    }


class ChatRequest(BaseModel):
    """A question to answer using only the content of uploaded documents."""

    question: str = Field(
        min_length=1,
        description="The user's question, in natural language.",
        json_schema_extra={"example": "How many vacation days do employees get?"},
    )


class SourceChunk(BaseModel):
    """One retrieved chunk of document text that a chat answer was (or wasn't) grounded in."""

    document_id: str = Field(description="ID of the document this chunk came from.")
    filename: str = Field(description="Filename of the source document, for display.")
    chunk_index: int = Field(description="Position of this chunk within its source document.")
    text: str = Field(description="The chunk's raw text, as stored in the vector index.")
    score: float = Field(
        description="Cosine similarity between the question and this chunk, in [0, 1]. "
        "Higher means more relevant."
    )


class ChatResponse(BaseModel):
    """The assistant's answer to a `/chat` question, plus the evidence it was based on."""

    answer: str = Field(description="The generated answer text.")
    sources: list[SourceChunk] = Field(
        description="Chunks retrieved above the similarity threshold and passed to the LLM as "
        "context. Empty when the guardrail declined to answer, or when the question was "
        "conversational (`is_smalltalk`)."
    )
    grounded: bool = Field(
        description="False only when the retrieval guardrail found no relevant document "
        "content and returned a fixed 'not in the docs' answer without calling the LLM."
    )
    is_smalltalk: bool = Field(
        default=False,
        description="True when the question was recognized as chit-chat (a greeting, thanks, "
        "etc.) and answered directly, without touching retrieval or the LLM.",
    )

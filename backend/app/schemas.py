from pydantic import BaseModel


class DocumentOut(BaseModel):
    id: str
    filename: str
    num_chunks: int
    uploaded_at: str


class ChatRequest(BaseModel):
    question: str


class SourceChunk(BaseModel):
    document_id: str
    filename: str
    chunk_index: int
    text: str
    score: float


class ChatResponse(BaseModel):
    answer: str
    sources: list[SourceChunk]
    grounded: bool
    is_smalltalk: bool = False

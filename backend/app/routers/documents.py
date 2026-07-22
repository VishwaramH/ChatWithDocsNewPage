from fastapi import APIRouter, HTTPException, UploadFile

from app.schemas import DocumentOut
from app.services import document_store
from app.services.extraction import UnsupportedFileType
from app.services.rag import ingest_document, remove_document

router = APIRouter(prefix="/documents", tags=["documents"])

ALLOWED_SUFFIXES = {"pdf", "txt", "md"}


@router.get(
    "",
    response_model=list[DocumentOut],
    summary="List uploaded documents",
    response_description="All documents currently available for retrieval, oldest first.",
)
def list_documents():
    """Returns every document that has been uploaded and embedded so far.

    This is the full set of content `/chat` can draw answers from — nothing
    else is in scope for retrieval.
    """
    return document_store.list_documents()


@router.post(
    "",
    response_model=DocumentOut,
    status_code=201,
    summary="Upload and embed a document",
    response_description="The stored document, including how many chunks it was split into.",
)
async def upload_document(file: UploadFile):
    """Uploads a PDF, TXT, or MD file and makes it available to `/chat`.

    The file is read into memory, its text is extracted, split into
    overlapping chunks, embedded locally (sentence-transformers), and the
    embeddings are stored in Chroma. The raw file itself is **not** saved —
    only the extracted text and its embeddings persist.
    """
    suffix = file.filename.lower().rsplit(".", 1)[-1] if "." in file.filename else ""
    if suffix not in ALLOWED_SUFFIXES:
        raise HTTPException(400, f"Unsupported file type: .{suffix}. Allowed: pdf, txt, md")

    content = await file.read()
    try:
        result = ingest_document(file.filename, content)
    except UnsupportedFileType as e:
        raise HTTPException(400, str(e)) from e
    except ValueError as e:
        raise HTTPException(422, str(e)) from e
    return result


@router.delete(
    "/{doc_id}",
    status_code=204,
    summary="Delete a document",
    response_description="Document and its embedded chunks were removed.",
)
def delete_document_endpoint(doc_id: str):
    """Permanently removes a document's chunks from the vector store and its
    entry from the document registry. Does not affect other documents."""
    if not remove_document(doc_id):
        raise HTTPException(404, "Document not found")

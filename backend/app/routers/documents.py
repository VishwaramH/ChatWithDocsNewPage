from fastapi import APIRouter, HTTPException, UploadFile

from app.schemas import DocumentOut
from app.services import document_store
from app.services.extraction import UnsupportedFileType
from app.services.rag import ingest_document, remove_document

router = APIRouter(prefix="/documents", tags=["documents"])

ALLOWED_SUFFIXES = {"pdf", "txt", "md"}


@router.get("", response_model=list[DocumentOut])
def list_documents():
    return document_store.list_documents()


@router.post("", response_model=DocumentOut, status_code=201)
async def upload_document(file: UploadFile):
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


@router.delete("/{doc_id}", status_code=204)
def delete_document_endpoint(doc_id: str):
    if not remove_document(doc_id):
        raise HTTPException(404, "Document not found")

"""Extract plain text from an uploaded document."""
import io

from pypdf import PdfReader


class UnsupportedFileType(Exception):
    pass


def extract_text(filename: str, content: bytes) -> str:
    suffix = filename.lower().rsplit(".", 1)[-1] if "." in filename else ""

    if suffix == "pdf":
        reader = PdfReader(io.BytesIO(content))
        pages = [page.extract_text() or "" for page in reader.pages]
        return "\n".join(pages)

    if suffix in ("txt", "md"):
        return content.decode("utf-8", errors="ignore")

    raise UnsupportedFileType(f"Unsupported file type: .{suffix}")

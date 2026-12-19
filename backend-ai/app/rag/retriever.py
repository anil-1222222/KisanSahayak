import json
import math
import re
from collections import Counter
from dataclasses import dataclass
from pathlib import Path

from langchain_text_splitters import RecursiveCharacterTextSplitter

DOCS_DIR = Path(__file__).resolve().parent.parent.parent / "data" / "docs"
SUPPORTED_EXTENSIONS = {".md", ".txt", ".json", ".pdf"}
TOKEN_PATTERN = re.compile(r"[\w\u0C80-\u0CFF\u0900-\u097F\u0C00-\u0C7F]+", re.UNICODE)


@dataclass(frozen=True)
class RetrievedChunk:
    source: str
    content: str
    score: float


def _tokenize(text: str) -> list[str]:
    return [tok.lower() for tok in TOKEN_PATTERN.findall(text) if len(tok) > 1]


def _read_document(path: Path) -> str:
    suffix = path.suffix.lower()
    if suffix == ".pdf":
        try:
            from pypdf import PdfReader

            reader = PdfReader(str(path))
            pages = [page.extract_text() or "" for page in reader.pages]
            return "\n".join(pages).strip()
        except Exception:
            return ""
    if suffix == ".json":
        try:
            raw = json.loads(path.read_text(encoding="utf-8"))
            return json.dumps(raw, ensure_ascii=False, indent=2)
        except Exception:
            return ""
    try:
        return path.read_text(encoding="utf-8").strip()
    except Exception:
        return ""


class LocalRagIndex:
    def __init__(self, docs_dir: Path = DOCS_DIR) -> None:
        self.docs_dir = docs_dir
        self.chunks: list[tuple[str, str]] = []
        self.chunk_tfs: list[Counter[str]] = []
        self.idf: dict[str, float] = {}
        self.file_count = 0
        self.reindex()

    def reindex(self) -> dict[str, int]:
        self.docs_dir.mkdir(parents=True, exist_ok=True)
        splitter = RecursiveCharacterTextSplitter(chunk_size=600, chunk_overlap=100)

        chunks: list[tuple[str, str]] = []
        files = [
            p
            for p in sorted(self.docs_dir.rglob("*"))
            if p.is_file() and p.suffix.lower() in SUPPORTED_EXTENSIONS
        ]

        for file_path in files:
            text = _read_document(file_path)
            if not text:
                continue
            rel_name = str(file_path.relative_to(self.docs_dir)).replace("\\", "/")
            for piece in splitter.split_text(text):
                cleaned = piece.strip()
                if cleaned:
                    chunks.append((rel_name, cleaned))

        self.file_count = len(files)
        self.chunks = chunks
        self.chunk_tfs = [Counter(_tokenize(chunk_text)) for _, chunk_text in chunks]

        doc_freq: Counter[str] = Counter()
        for tf in self.chunk_tfs:
            doc_freq.update(tf.keys())

        total_docs = max(len(chunks), 1)
        self.idf = {
            term: math.log((1 + total_docs) / (1 + freq)) + 1.0
            for term, freq in doc_freq.items()
        }
        return {"files": self.file_count, "chunks": len(self.chunks)}

    def retrieve(self, query: str, top_k: int = 4, min_score: float = 0.05) -> list[RetrievedChunk]:
        if not self.chunks or not query.strip():
            return []

        q_tokens = _tokenize(query)
        if not q_tokens:
            return []
        q_tf = Counter(q_tokens)
        q_vec = {t: count * self.idf.get(t, 1.0) for t, count in q_tf.items()}
        q_norm = math.sqrt(sum(v * v for v in q_vec.values())) or 1.0

        scored: list[RetrievedChunk] = []
        for (source, text), tf in zip(self.chunks, self.chunk_tfs):
            dot = sum(q_vec[t] * tf[t] * self.idf.get(t, 1.0) for t in q_vec if t in tf)
            if dot <= 0:
                continue
            d_norm = math.sqrt(sum((cnt * self.idf.get(t, 1.0)) ** 2 for t, cnt in tf.items())) or 1.0
            score = dot / (q_norm * d_norm)
            if score >= min_score:
                scored.append(RetrievedChunk(source=source, content=text, score=round(score, 4)))

        scored.sort(key=lambda item: item.score, reverse=True)
        return scored[:top_k]


_rag_index: LocalRagIndex | None = None


def get_rag_index() -> LocalRagIndex:
    global _rag_index
    if _rag_index is None:
        _rag_index = LocalRagIndex()
    return _rag_index


def retrieve_context(query: str, top_k: int = 4) -> list[RetrievedChunk]:
    return get_rag_index().retrieve(query=query, top_k=top_k)


def reindex_documents() -> dict[str, int]:
    return get_rag_index().reindex()

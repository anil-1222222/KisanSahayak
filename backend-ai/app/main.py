import base64
import os
from pathlib import Path

from typing import Literal

from fastapi import FastAPI, File, Form, HTTPException, Query, Response, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from app.gateway.llm_gateway import gateway_status
from app.graph.workflow import assistant_graph
from app.providers import (
    ProviderNotConfigured,
    ProviderUnavailable,
    analyze_crop_image,
    fetch_market_rates,
    fetch_weather,
    synthesize_speech,
    transcribe_audio,
)
from app.rag.retriever import reindex_documents


def _load_local_env() -> None:
    env_path = Path(__file__).resolve().parent.parent / ".env"
    if not env_path.is_file():
        return
    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key:
            os.environ.setdefault(key, value)


_load_local_env()


class ChatHistoryItem(BaseModel):
    role: Literal["farmer", "user", "assistant"]
    text: str = Field(min_length=1, max_length=4000)


class AskRequest(BaseModel):
    question: str = Field(min_length=1, max_length=2000)
    language: str = Field(default="kn", pattern="^(kn|hi|te|en)$")
    history: list[ChatHistoryItem] = Field(default_factory=list, max_length=30)


class AskResponse(BaseModel):
    answer: str
    intent: str
    needs_verified_source: bool
    status: str
    sources: list[str] = Field(default_factory=list)


class SpeechToTextBase64Request(BaseModel):
    audio_base64: str = Field(min_length=1)
    filename: str = Field(default="question.m4a", max_length=120)
    content_type: str = Field(default="audio/mp4", max_length=80)
    language: str = Field(default="kn", pattern="^(kn|hi|te|en)$")


class SpeechToTextResponse(BaseModel):
    text: str
    language: str


class TextToSpeechRequest(BaseModel):
    text: str = Field(min_length=1, max_length=4000)
    language: str = Field(default="kn", pattern="^(kn|hi|te|en)$")


class DiagnoseCropBase64Request(BaseModel):
    image_base64: str = Field(min_length=1)
    mime_type: str = Field(default="image/jpeg")
    language: str = Field(default="kn", pattern="^(kn|hi|te|en)$")
    question: str = Field(default="", max_length=2000)


app = FastAPI(title="KisanSahayak API", version="0.1.0")
origins = os.getenv("KISANSAHAYAK_CORS_ORIGINS", "http://localhost:8081").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in origins if origin.strip()],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "kisansahayak-api"}


@app.get("/api/v1/gateway/status")
def llm_gateway_status() -> dict:
    return gateway_status()


@app.post("/api/v1/rag/reindex")
def rag_reindex() -> dict[str, int]:
    return reindex_documents()


@app.post("/api/v1/eval/run")
def run_eval() -> dict:
    from evals.evaluate_assistant import run_offline_evaluations

    return run_offline_evaluations()


@app.get("/api/v1/market-rates")
def market_rates(
    commodity: str | None = Query(default=None, max_length=80),
    district: str | None = Query(default=None, max_length=80),
    limit: int = Query(default=20, ge=1, le=100),
    quantity_kg: float = Query(default=100.0, gt=0, le=10000),
) -> dict:
    try:
        return fetch_market_rates(
            commodity=commodity,
            district=district,
            limit=limit,
            quantity_kg=quantity_kg,
        )
    except ProviderNotConfigured as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    except ProviderUnavailable as error:
        raise HTTPException(status_code=502, detail=str(error)) from error


@app.get("/api/v1/weather")
def weather(
    latitude: float = Query(ge=-90, le=90),
    longitude: float = Query(ge=-180, le=180),
) -> dict:
    try:
        return fetch_weather(latitude=latitude, longitude=longitude)
    except ProviderUnavailable as error:
        raise HTTPException(status_code=502, detail=str(error)) from error


@app.post("/api/v1/ask", response_model=AskResponse)
def ask(request: AskRequest) -> AskResponse:
    normalized_history = [
        {
            "role": "assistant" if item.role == "assistant" else "user",
            "content": item.text.strip(),
        }
        for item in request.history[-12:]
        if item.text.strip()
    ]
    state = assistant_graph.invoke(
        {
            "question": request.question,
            "language": request.language,
            "history": normalized_history,
            "intent": "general",
            "answer": "",
            "needs_verified_source": False,
            "status": "pending",
        }
    )
    return AskResponse(
        answer=state["answer"],
        intent=state.get("intent", "general"),
        needs_verified_source=state.get("needs_verified_source", False),
        status=state.get("status", "answered"),
        sources=state.get("rag_sources", []),
    )


@app.post("/api/v1/diagnose-crop")
async def diagnose_crop(
    image: UploadFile = File(...),
    language: str = Form(default="kn"),
    question: str = Form(default=""),
) -> dict:
    if image.content_type not in {"image/jpeg", "image/png", "image/webp"}:
        raise HTTPException(status_code=415, detail="Upload a JPEG, PNG, or WebP image.")
    if language not in {"kn", "hi", "te", "en"}:
        raise HTTPException(status_code=422, detail="Unsupported language. Choose kn, hi, te, or en.")
    image_bytes = await image.read()
    if not image_bytes:
        raise HTTPException(status_code=400, detail="Uploaded image is empty.")
    if len(image_bytes) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Image exceeds 10 MB limit.")
    try:
        return analyze_crop_image(
            image_bytes=image_bytes,
            mime_type=image.content_type or "image/jpeg",
            language=language,
            question=question,
        )
    except ProviderNotConfigured as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    except ProviderUnavailable as error:
        raise HTTPException(status_code=502, detail=str(error)) from error


@app.post("/api/v1/diagnose-crop-base64")
def diagnose_crop_base64(request: DiagnoseCropBase64Request) -> dict:
    if request.mime_type not in {"image/jpeg", "image/png", "image/webp"}:
        raise HTTPException(status_code=415, detail="Upload a JPEG, PNG, or WebP image.")
    raw_b64 = request.image_base64.strip()
    if "," in raw_b64 and raw_b64.startswith("data:"):
        raw_b64 = raw_b64.split(",", 1)[1]
    try:
        image_bytes = base64.b64decode(raw_b64, validate=False)
    except Exception as error:
        raise HTTPException(status_code=400, detail="Invalid base64 image data.") from error
    if not image_bytes:
        raise HTTPException(status_code=400, detail="Uploaded image is empty.")
    if len(image_bytes) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Image exceeds 10 MB limit.")
    try:
        return analyze_crop_image(
            image_bytes=image_bytes,
            mime_type=request.mime_type,
            language=request.language,
            question=request.question,
        )
    except ProviderNotConfigured as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    except ProviderUnavailable as error:
        raise HTTPException(status_code=502, detail=str(error)) from error


@app.post("/api/v1/speech-to-text", response_model=SpeechToTextResponse)
async def speech_to_text(
    audio: UploadFile = File(...),
    language: str = Form(default="kn"),
) -> SpeechToTextResponse:
    if language not in {"kn", "hi", "te", "en"}:
        raise HTTPException(status_code=422, detail="Unsupported language. Choose kn, hi, te, or en.")
    audio_bytes = await audio.read()
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="Audio recording is empty.")
    if len(audio_bytes) > 15 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Audio recording exceeds 15 MB limit.")
    try:
        text = transcribe_audio(
            audio_bytes=audio_bytes,
            filename=audio.filename or "question.m4a",
            content_type=audio.content_type or "audio/mp4",
            language=language,
        )
        return SpeechToTextResponse(text=text, language=language)
    except ProviderNotConfigured as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    except ProviderUnavailable as error:
        raise HTTPException(status_code=502, detail=str(error)) from error


@app.post("/api/v1/speech-to-text-base64", response_model=SpeechToTextResponse)
def speech_to_text_base64(request: SpeechToTextBase64Request) -> SpeechToTextResponse:
    raw_b64 = request.audio_base64.strip()
    if "," in raw_b64 and raw_b64.startswith("data:"):
        raw_b64 = raw_b64.split(",", 1)[1]
    try:
        audio_bytes = base64.b64decode(raw_b64, validate=False)
    except Exception as error:
        raise HTTPException(status_code=400, detail="Invalid base64 audio data.") from error
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="Audio recording is empty.")
    if len(audio_bytes) > 15 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Audio recording exceeds 15 MB limit.")
    try:
        text = transcribe_audio(
            audio_bytes=audio_bytes,
            filename=request.filename or "question.m4a",
            content_type=request.content_type or "audio/mp4",
            language=request.language,
        )
        return SpeechToTextResponse(text=text, language=request.language)
    except ProviderNotConfigured as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    except ProviderUnavailable as error:
        raise HTTPException(status_code=502, detail=str(error)) from error


@app.post("/api/v1/text-to-speech")
def text_to_speech(request: TextToSpeechRequest) -> Response:
    try:
        audio_bytes = synthesize_speech(text=request.text, language=request.language)
        return Response(
            content=audio_bytes,
            media_type="audio/mpeg",
            headers={"Content-Disposition": 'inline; filename="reply.mp3"'},
        )
    except ProviderNotConfigured as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    except ProviderUnavailable as error:
        raise HTTPException(status_code=502, detail=str(error)) from error

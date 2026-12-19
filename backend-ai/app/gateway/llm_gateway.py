import os
from dataclasses import dataclass
from typing import Any

from langchain_core.messages import BaseMessage
from langchain_groq import ChatGroq
from langchain_openai import ChatOpenAI


class GatewayNotConfigured(Exception):
    pass


class GatewayUnavailable(Exception):
    pass


@dataclass(frozen=True)
class GatewayRoute:
    provider: str
    model: str
    base_url: str
    api_key: str


@dataclass(frozen=True)
class GatewayResult:
    content: str
    provider: str
    model: str


def resolve_routes() -> list[GatewayRoute]:
    mode = os.getenv("LLM_PROVIDER", "auto").strip().lower() or "auto"

    groq_key = os.getenv("GROQ_API_KEY", "").strip()
    groq_model = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile").strip() or "llama-3.3-70b-versatile"
    groq_url = os.getenv("GROQ_BASE_URL", "https://api.groq.com/openai/v1").strip().rstrip("/")

    llm_key = os.getenv("LLM_API_KEY", "").strip()
    llm_model = os.getenv("LLM_MODEL", "gpt-4o-mini").strip() or "gpt-4o-mini"
    llm_url = (
        os.getenv("LLM_GATEWAY_URL", "").strip()
        or os.getenv("LLM_BASE_URL", "https://api.openai.com/v1").strip()
    ).rstrip("/")

    groq_route = GatewayRoute("groq", groq_model, groq_url, groq_key) if groq_key else None
    openai_route = GatewayRoute("openai", llm_model, llm_url, llm_key) if llm_key else None

    if mode == "groq":
        return [groq_route] if groq_route else []
    if mode in {"openai", "gateway"}:
        return [openai_route] if openai_route else []

    routes: list[GatewayRoute] = []
    if groq_route:
        routes.append(groq_route)
    if openai_route:
        routes.append(openai_route)
    return routes


def resolve_vision_routes() -> list[GatewayRoute]:
    mode = os.getenv("LLM_PROVIDER", "auto").strip().lower() or "auto"

    groq_key = os.getenv("GROQ_API_KEY", "").strip()
    groq_model = (
        os.getenv("GROQ_VISION_MODEL", "meta-llama/llama-4-scout-17b-16e-instruct").strip()
        or "meta-llama/llama-4-scout-17b-16e-instruct"
    )
    groq_url = os.getenv("GROQ_BASE_URL", "https://api.groq.com/openai/v1").strip().rstrip("/")

    llm_key = os.getenv("LLM_API_KEY", "").strip()
    llm_model = (
        os.getenv("LLM_VISION_MODEL", "").strip()
        or os.getenv("LLM_MODEL", "gpt-4o-mini").strip()
        or "gpt-4o-mini"
    )
    llm_url = (
        os.getenv("LLM_GATEWAY_URL", "").strip()
        or os.getenv("LLM_BASE_URL", "https://api.openai.com/v1").strip()
    ).rstrip("/")

    groq_route = GatewayRoute("groq", groq_model, groq_url, groq_key) if groq_key else None
    openai_route = GatewayRoute("openai", llm_model, llm_url, llm_key) if llm_key else None

    if mode == "groq":
        return [groq_route] if groq_route else []
    if mode in {"openai", "gateway"}:
        return [openai_route] if openai_route else []

    routes: list[GatewayRoute] = []
    if groq_route:
        routes.append(groq_route)
    if openai_route:
        routes.append(openai_route)
    return routes


def gateway_status() -> dict[str, Any]:
    routes = resolve_routes()
    vision_routes = resolve_vision_routes()
    return {
        "mode": os.getenv("LLM_PROVIDER", "auto").strip().lower() or "auto",
        "configured": len(routes) > 0,
        "routes": [
            {"provider": r.provider, "model": r.model, "base_url": r.base_url}
            for r in routes
        ],
        "vision_routes": [
            {"provider": r.provider, "model": r.model, "base_url": r.base_url}
            for r in vision_routes
        ],
    }


def _build_chat_model(route: GatewayRoute, temperature: float, max_tokens: int):
    if route.provider == "groq":
        groq_root_url = route.base_url.rstrip("/")
        if groq_root_url.endswith("/openai/v1"):
            groq_root_url = groq_root_url[: -len("/openai/v1")]
        return ChatGroq(
            api_key=route.api_key,
            model=route.model,
            base_url=groq_root_url,
            temperature=temperature,
            max_tokens=max_tokens,
            timeout=30,
        )
    return ChatOpenAI(
        api_key=route.api_key,
        model=route.model,
        base_url=route.base_url,
        temperature=temperature,
        max_completion_tokens=max_tokens,
        timeout=30,
    )


def gateway_invoke(
    messages: list[BaseMessage],
    temperature: float = 0.2,
    max_tokens: int = 650,
) -> GatewayResult:
    routes = resolve_routes()
    if not routes:
        raise GatewayNotConfigured(
            "Set GROQ_API_KEY or LLM_API_KEY in backend-ai/.env to enable the LLM gateway."
        )

    last_error: Exception | None = None
    for route in routes:
        try:
            model = _build_chat_model(route, temperature=temperature, max_tokens=max_tokens)
            response = model.invoke(messages)
            content = response.content if isinstance(response.content, str) else str(response.content)
            cleaned = content.strip()
            if not cleaned:
                raise GatewayUnavailable(f"{route.provider} returned an empty response.")
            return GatewayResult(content=cleaned, provider=route.provider, model=route.model)
        except Exception as error:
            last_error = error
            continue

    raise GatewayUnavailable("All configured LLM gateway routes failed.") from last_error


def gateway_invoke_vision(
    messages: list[BaseMessage],
    temperature: float = 0.2,
    max_tokens: int = 900,
) -> GatewayResult:
    routes = resolve_vision_routes()
    if not routes:
        raise GatewayNotConfigured(
            "Set GROQ_API_KEY or LLM_API_KEY in backend-ai/.env to enable crop image analysis."
        )

    last_error: Exception | None = None
    for route in routes:
        try:
            model = _build_chat_model(route, temperature=temperature, max_tokens=max_tokens)
            response = model.invoke(messages)
            content = response.content if isinstance(response.content, str) else str(response.content)
            cleaned = content.strip()
            if not cleaned:
                raise GatewayUnavailable(f"{route.provider} vision returned an empty response.")
            return GatewayResult(content=cleaned, provider=route.provider, model=route.model)
        except Exception as error:
            last_error = error
            continue

    raise GatewayUnavailable("All configured vision LLM gateway routes failed.") from last_error

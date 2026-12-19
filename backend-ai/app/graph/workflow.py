import json
from typing import Literal, TypedDict

from langgraph.graph import END, START, StateGraph

from app.providers import (
    ProviderNotConfigured,
    ProviderUnavailable,
    fetch_market_rates,
    find_commodity,
    generate_agent_answer,
)
from app.rag.retriever import retrieve_context
from app.safety.guardrails import check_input_guardrail, check_output_guardrail


class AssistantState(TypedDict, total=False):
    question: str
    language: Literal["kn", "hi", "te", "en"]
    history: list[dict[str, str]]
    intent: Literal["scheme", "crop", "market", "general"]
    answer: str
    needs_verified_source: bool
    status: str
    guardrail_blocked: bool
    rag_context: str
    rag_sources: list[str]
    market_context: str
    market_records: list[dict]
    terminal: bool


def _localized(language: str, values: dict[str, str]) -> str:
    return values.get(language, values["en"])


def input_guardrail_agent(state: AssistantState) -> dict:
    language = state.get("language", "kn")
    decision = check_input_guardrail(state["question"], language=language)
    if not decision.allowed:
        status = (
            "needs_expert_review"
            if decision.reason == "dosage_requires_expert_review"
            else "guardrail_blocked"
        )
        return {
            "guardrail_blocked": True,
            "answer": decision.refusal_text,
            "needs_verified_source": True,
            "status": status,
            "terminal": True,
        }
    return {"guardrail_blocked": False, "terminal": False}


def classify_intent(state: AssistantState) -> dict:
    question = state["question"].lower()
    if any(
        word in question
        for word in (
            "scheme",
            "subsidy",
            "pm-kisan",
            "pm kisan",
            "kisan",
            "krishi bhagya",
            "insurance",
            "fasal bima",
            "raitha samparka",
            "rsk",
            "ಯೋಜನೆ",
            "ಸಬ್ಸಿಡಿ",
            "పథకం",
            "సబ్సిడీ",
            "योजना",
            "सब्सिडी",
        )
    ):
        intent = "scheme"
    elif any(
        word in question
        for word in (
            "price",
            "mandi",
            "rate",
            "market",
            "ಬೆಲೆ",
            "ದರ",
            "ಮಾರುಕಟ್ಟೆ",
            "ధర",
            "మార్కెట్",
            "మండీ",
            "भाव",
            "मंडी",
            "दाम",
        )
    ):
        intent = "market"
    elif any(
        word in question
        for word in (
            "leaf",
            "leaves",
            "curl",
            "yellow",
            "wilt",
            "blight",
            "crop",
            "pest",
            "disease",
            "soil",
            "flower",
            "harvest",
            "grow",
            "ರೋಗ",
            "ಬೆಳೆ",
            "ಮಣ್ಣು",
            "పంట",
            "తెగులు",
            "फसल",
            "मिट्टी",
            "कीट",
        )
    ):
        intent = "crop"
    else:
        intent = "general"
    return {"intent": intent}


def rag_research_agent(state: AssistantState) -> dict:
    if state.get("terminal") or state.get("intent") == "market":
        return {"rag_context": "", "rag_sources": []}

    chunks = retrieve_context(state["question"], top_k=4)
    if not chunks:
        return {"rag_context": "", "rag_sources": []}

    formatted = "\n\n".join(
        f"[Source: {chunk.source} | score={chunk.score}]\n{chunk.content}"
        for chunk in chunks
    )
    sources = list(dict.fromkeys(chunk.source for chunk in chunks))
    return {"rag_context": formatted, "rag_sources": sources}


def market_data_agent(state: AssistantState) -> dict:
    if state.get("terminal") or state.get("intent") != "market":
        return {"market_context": "", "market_records": []}

    language = state.get("language", "kn")
    commodity = find_commodity(state["question"])
    if not commodity:
        return {
            "answer": _localized(
                language,
                {
                    "kn": "ಯಾವ ಬೆಳೆಯ ಬೆಲೆ ಬೇಕು? ಉದಾಹರಣೆಗೆ ಟೊಮೇಟೊ, ಈರುಳ್ಳಿ, ಮಲ್ಲಿಗೆ ಅಥವಾ ರಾಗಿ ಎಂದು ಕೇಳಿ.",
                    "hi": "किस फसल का भाव चाहिए? उदाहरण के लिए टमाटर, प्याज या रागी लिखें।",
                    "te": "ఏ పంట ధర కావాలి? ఉదాహరణకు టమాటా, ఉల్లిపాయ లేదా రాగి అని అడగండి.",
                    "en": "Which crop's price do you need? Try tomato, onion, jasmine, marigold, or ragi.",
                },
            ),
            "needs_verified_source": True,
            "status": "market_commodity_needed",
            "terminal": True,
        }

    try:
        result = fetch_market_rates(commodity=commodity, limit=10)
        market_records = result["records"]
    except ProviderNotConfigured:
        return {
            "answer": _localized(
                language,
                {
                    "kn": "ಲೈವ್ ಮಾರುಕಟ್ಟೆ ದರಗಳಿಗೆ ಸರ್ವರ್‌ನಲ್ಲಿ data.gov.in API ಕೀ ಹೊಂದಿಸಬೇಕು.",
                    "hi": "लाइव मंडी भाव के लिए सर्वर पर data.gov.in API key सेट करना होगा।",
                    "te": "లైవ్ మార్కెట్ ధరల కోసం సర్వర్‌లో data.gov.in API key సెట్ చేయాలి.",
                    "en": "Live mandi rates need a data.gov.in API key configured on the backend.",
                },
            ),
            "needs_verified_source": True,
            "status": "market_provider_not_configured",
            "terminal": True,
        }
    except ProviderUnavailable:
        return {
            "answer": _localized(
                language,
                {
                    "kn": "ಈಗ ಮಾರುಕಟ್ಟೆ ದರಗಳನ್ನು ಪಡೆಯಲಾಗಲಿಲ್ಲ. ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
                    "hi": "अभी मंडी भाव नहीं मिल पाए। कुछ देर बाद फिर कोशिश करें।",
                    "te": "ప్రస్తుతం మార్కెట్ ధరలు అందలేదు. కొద్దిసేపటి తర్వాత మళ్లీ ప్రయత్నించండి.",
                    "en": "Market rates are temporarily unavailable. Please try again shortly.",
                },
            ),
            "needs_verified_source": True,
            "status": "market_provider_unavailable",
            "terminal": True,
        }

    if not market_records:
        return {
            "answer": _localized(
                language,
                {
                    "kn": f"ಕರ್ನಾಟಕದ ಮಾರುಕಟ್ಟೆಗಳಲ್ಲಿ {commodity}ಗೆ ಇತ್ತೀಚಿನ ದರಗಳು ಲಭ್ಯವಿಲ್ಲ.",
                    "hi": f"कर्नाटक मंडियों में {commodity} के हाल के भाव उपलब्ध नहीं हैं।",
                    "te": f"కర్ణాటక మార్కెట్లలో {commodity} తాజా ధరలు అందుబాటులో లేవు.",
                    "en": f"No recent Agmarknet rates were found for {commodity} in Karnataka.",
                },
            ),
            "needs_verified_source": True,
            "status": "market_data_empty",
            "terminal": True,
        }

    market_context = "data.gov.in Agmarknet records, prices in INR per quintal: " + json.dumps(
        market_records, ensure_ascii=False
    )
    return {"market_context": market_context, "market_records": market_records}


def deep_synthesis_agent(state: AssistantState) -> dict:
    if state.get("terminal"):
        return {}

    intent = state.get("intent", "general")
    language = state.get("language", "kn")
    rag_context = state.get("rag_context", "")
    market_context = state.get("market_context", "")
    market_records = state.get("market_records", [])

    combined_context = "\n\n".join(part for part in (market_context, rag_context) if part)

    try:
        answer = generate_agent_answer(
            question=state["question"],
            language=language,
            intent=intent,
            verified_context=combined_context,
            history=state.get("history", []),
        )
        has_grounding = bool(market_records or rag_context)
        status = (
            "answered_with_market_data"
            if intent == "market" and market_records
            else "answered_with_rag"
            if rag_context
            else "answered"
        )
        return {
            "answer": answer,
            "needs_verified_source": not has_grounding,
            "status": status,
        }
    except ProviderNotConfigured:
        if intent == "market" and market_records:
            return {
                "answer": _format_market_rates(market_records, language),
                "needs_verified_source": False,
                "status": "answered_with_market_data",
            }
        return {
            "answer": _localized(
                language,
                {
                    "kn": "ಚಾಟ್ ಏಜೆಂಟ್ ಇನ್ನೂ ಹೊಂದಿಸಲಾಗಿಲ್ಲ. ನಿರ್ವಾಹಕರು ಸರ್ವರ್‌ನಲ್ಲಿ GROQ_API_KEY ಅಥವಾ LLM_API_KEY ಸೇರಿಸಬೇಕು.",
                    "hi": "चैट एजेंट अभी कॉन्फ़िगर नहीं है। सर्वर पर GROQ_API_KEY या LLM_API_KEY सेट करें।",
                    "te": "చాట్ ఏజెంట్ ఇంకా సెటప్ కాలేదు. సర్వర్‌లో GROQ_API_KEY లేదా LLM_API_KEY సెట్ చేయాలి.",
                    "en": "The chat agent is not configured yet. Set GROQ_API_KEY or LLM_API_KEY on the backend.",
                },
            ),
            "needs_verified_source": True,
            "status": "agent_not_configured",
        }
    except ProviderUnavailable:
        return {
            "answer": _localized(
                language,
                {
                    "kn": "ಚಾಟ್ ಸೇವೆ ಈಗ ಲಭ್ಯವಿಲ್ಲ. ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
                    "hi": "चैट सेवा अभी उपलब्ध नहीं है। कुछ देर बाद फिर कोशिश करें।",
                    "te": "చాట్ సేవ ప్రస్తుతం అందుబాటులో లేదు. కొద్దిసేపటి తర్వాత మళ్లీ ప్రయత్నించండి.",
                    "en": "The chat service is temporarily unavailable. Please try again shortly.",
                },
            ),
            "needs_verified_source": True,
            "status": "agent_unavailable",
        }


def output_guardrail_agent(state: AssistantState) -> dict:
    if state.get("terminal"):
        return {}
    answer, flagged = check_output_guardrail(
        answer=state.get("answer", ""),
        intent=state.get("intent", "general"),
        language=state.get("language", "kn"),
    )
    if flagged:
        return {
            "answer": answer,
            "needs_verified_source": True,
            "status": "needs_expert_review",
        }
    return {}


def _format_market_rates(records: list[dict], language: str) -> str:
    lines = []
    for record in records[:5]:
        lines.append(
            f"{record.get('commodity') or 'Crop'} - {record.get('market') or 'Market'}, "
            f"{record.get('district') or 'Karnataka'}: modal ₹{record.get('modal_price') or 'N/A'}, "
            f"min ₹{record.get('min_price') or 'N/A'}, max ₹{record.get('max_price') or 'N/A'} "
            f"per quintal ({record.get('arrival_date') or 'date unavailable'})."
        )
    heading = _localized(
        language,
        {
            "kn": "data.gov.in Agmarknet ನಿಂದ ಇತ್ತೀಚಿನ ಮಾರುಕಟ್ಟೆ ದರಗಳು (ಪ್ರತಿ ಕ್ವಿಂಟಾಲ್):",
            "hi": "data.gov.in Agmarknet से हाल के मंडी भाव (प्रति क्विंटल):",
            "te": "data.gov.in Agmarknet తాజా మార్కెట్ ధరలు (క్వింటాల్‌కు):",
            "en": "Latest Agmarknet mandi rates (INR per quintal):",
        },
    )
    return heading + "\n" + "\n".join(lines)


def _route_after_input_guardrail(state: AssistantState) -> str:
    return END if state.get("terminal") else "classify_intent"


def _route_after_intent(state: AssistantState) -> str:
    return "market_data_agent" if state.get("intent") == "market" else "rag_research_agent"


def _route_after_market(state: AssistantState) -> str:
    return END if state.get("terminal") else "deep_synthesis_agent"


builder = StateGraph(AssistantState)
builder.add_node("input_guardrail_agent", input_guardrail_agent)
builder.add_node("classify_intent", classify_intent)
builder.add_node("rag_research_agent", rag_research_agent)
builder.add_node("market_data_agent", market_data_agent)
builder.add_node("deep_synthesis_agent", deep_synthesis_agent)
builder.add_node("output_guardrail_agent", output_guardrail_agent)

builder.add_edge(START, "input_guardrail_agent")
builder.add_conditional_edges("input_guardrail_agent", _route_after_input_guardrail)
builder.add_conditional_edges("classify_intent", _route_after_intent)
builder.add_edge("rag_research_agent", "deep_synthesis_agent")
builder.add_conditional_edges("market_data_agent", _route_after_market)
builder.add_edge("deep_synthesis_agent", "output_guardrail_agent")
builder.add_edge("output_guardrail_agent", END)

assistant_graph = builder.compile()

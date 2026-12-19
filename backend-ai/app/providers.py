import base64
import json
import os
from typing import Any

import httpx
from langchain_core.messages import AIMessage, BaseMessage, HumanMessage, SystemMessage

from app.gateway.llm_gateway import (
    GatewayNotConfigured,
    GatewayUnavailable,
    gateway_invoke,
    gateway_invoke_vision,
)
from app.rag.retriever import retrieve_context


AGMARKNET_RESOURCE_ID = "9ef84268-d588-465a-a308-a864a43d0070"
AGMARKNET_URL = f"https://api.data.gov.in/resource/{AGMARKNET_RESOURCE_ID}"
AGMARKNET_SOURCE = "https://data.gov.in/resource/current-daily-price-various-commodities-various-markets-mandi"
OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast"

LANGUAGE_NAMES = {
    "kn": "Kannada",
    "hi": "Hindi",
    "te": "Telugu",
    "en": "English",
}

COMMODITIES = {
    "tomato": "Tomato",
    "ಟೊಮೇಟೊ": "Tomato",
    "టమాటా": "Tomato",
    "टमाटर": "Tomato",
    "onion": "Onion",
    "ಈರುಳ್ಳಿ": "Onion",
    "ఉల్లిపాయ": "Onion",
    "प्याज": "Onion",
    "potato": "Potato",
    "ಆಲೂಗಡ್ಡೆ": "Potato",
    "బంగాళాదుంప": "Potato",
    "आलू": "Potato",
    "paddy": "Paddy(Common)",
    "rice": "Paddy(Common)",
    "ಭತ್ತ": "Paddy(Common)",
    "వరి": "Paddy(Common)",
    "धान": "Paddy(Common)",
    "maize": "Maize",
    "ಮೆಕ್ಕೆಜೋಳ": "Maize",
    "మొక్కజొన్న": "Maize",
    "मक्का": "Maize",
    "groundnut": "Groundnut",
    "ಕಡಲೆಕಾಯಿ": "Groundnut",
    "వేరుశెనగ": "Groundnut",
    "मूंगफली": "Groundnut",
    "cotton": "Cotton",
    "ಹತ್ತಿ": "Cotton",
    "పత్తి": "Cotton",
    "कपास": "Cotton",
    "ragi": "Ragi(Finger Millet)",
    "ರಾಗಿ": "Ragi(Finger Millet)",
    "రాగి": "Ragi(Finger Millet)",
    "रागी": "Ragi(Finger Millet)",
    "turmeric": "Turmeric",
    "ಅರಿಶಿನ": "Turmeric",
    "పసుపు": "Turmeric",
    "हल्दी": "Turmeric",
    "chilli": "Green Chilli",
    "chili": "Green Chilli",
    "ಮೆಣಸಿನಕಾಯಿ": "Green Chilli",
    "మిరప": "Green Chilli",
    "मिर्च": "Green Chilli",
    "coconut": "Coconut",
    "ತೆಂಗಿನಕಾಯಿ": "Coconut",
    "కొబ్బరి": "Coconut",
    "नारियल": "Coconut",
    "arecanut": "Arecanut(Betelnut/Supari)",
    "betelnut": "Arecanut(Betelnut/Supari)",
    "ಅಡಿಕೆ": "Arecanut(Betelnut/Supari)",
    "వక్క": "Arecanut(Betelnut/Supari)",
    "सुपारी": "Arecanut(Betelnut/Supari)",
    "chilly capsicum": "Chilly Capsicum",
    "capsicum": "Capsicum",
    "bell pepper": "Capsicum",
    "ದಪ್ಪ ಮೆಣಸಿನಕಾಯಿ": "Capsicum",
    "ಕ್ಯಾಪ್ಸಿಕಂ": "Capsicum",
    "క్యాప్సికం": "Capsicum",
    "शिमला मिर्च": "Capsicum",
    "bunch beans": "Bunch Beans",
    "french beans": "Beans",
    "beans": "Beans",
    "ಹುರುಳಿಕಾಯಿ": "Beans",
    "ಬೀನ್ಸ್": "Beans",
    "బీన్స్": "Beans",
    "बीन्स": "Beans",
    "beetroot": "Beetroot",
    "ಬೀಟ್‌ರೂಟ್": "Beetroot",
    "బీట్‌రూట్": "Beetroot",
    "चुकंदर": "Beetroot",
    "bitter gourd": "Bitter gourd",
    "bittergourd": "Bitter gourd",
    "ಹಾಗಲಕಾಯಿ": "Bitter gourd",
    "కాకరకాయ": "Bitter gourd",
    "करेला": "Bitter gourd",
    "bottle gourd": "Bottle gourd",
    "bottlegourd": "Bottle gourd",
    "ಸೋರೆಕಾಯಿ": "Bottle gourd",
    "సొరకాయ": "Bottle gourd",
    "लौकी": "Bottle gourd",
    "brinjal": "Brinjal",
    "eggplant": "Brinjal",
    "ಬದನೆಕಾಯಿ": "Brinjal",
    "వంకాయ": "Brinjal",
    "बैंगन": "Brinjal",
    "cabbage": "Cabbage",
    "ಎಲೆಕೋಸು": "Cabbage",
    "ಕೋಸು": "Cabbage",
    "క్యాబేజీ": "Cabbage",
    "पत्ता गोभी": "Cabbage",
    "carrot": "Carrot",
    "ಕ್ಯಾರೆಟ್": "Carrot",
    "క్యారెట్": "Carrot",
    "गाजर": "Carrot",
    "cauliflower": "Cauliflower",
    "ಹೂಕೋಸು": "Cauliflower",
    "కాలీఫ్లవర్": "Cauliflower",
    "फूलगोभी": "Cauliflower",
    "chapparad avare": "Chapparad Avare",
    "ಚಪ್ಪರದ ಅವರೆ": "Chapparad Avare",
    "green avare": "Green Avare(W)",
    "avare": "Green Avare(W)",
    "ಅವರೆಕಾಯಿ": "Green Avare(W)",
    "cowpea(veg)": "Cowpea(Veg)",
    "cowpea veg": "Cowpea(Veg)",
    "ಅಲಸಂದೆ ಕಾಯಿ": "Cowpea(Veg)",
    "cucumbar(kheera)": "Cucumbar(Kheera)",
    "cucumber": "Cucumbar(Kheera)",
    "cucumbar": "Cucumbar(Kheera)",
    "kheera": "Cucumbar(Kheera)",
    "ಸೌತೆಕಾಯಿ": "Cucumbar(Kheera)",
    "దోసకాయ": "Cucumbar(Kheera)",
    "खीरा": "Cucumbar(Kheera)",
    "drumstick": "Drumstick",
    "ನುಗ್ಗೆಕಾಯಿ": "Drumstick",
    "మునగకాయ": "Drumstick",
    "सहजन": "Drumstick",
    "elephant yam": "Elephant Yam(Suran)/Amorphophallus",
    "suran": "Elephant Yam(Suran)/Amorphophallus",
    "ಸುವರ್ಣಗೆಡ್ಡೆ": "Elephant Yam(Suran)/Amorphophallus",
    "garlic": "Garlic",
    "ಬೆಳ್ಳುಳ್ಳಿ": "Garlic",
    "వెల్లుల్లి": "Garlic",
    "लहसुन": "Garlic",
    "ginger(green)": "Ginger(Green)",
    "green ginger": "Ginger(Green)",
    "ginger": "Ginger(Green)",
    "ಶುಂಠಿ": "Ginger(Green)",
    "అల్లం": "Ginger(Green)",
    "अदरक": "Ginger(Green)",
    "green peas": "Green Peas",
    "peas wet": "Peas Wet",
    "peas": "Green Peas",
    "ಬಟಾಣಿ": "Green Peas",
    "బఠానీ": "Green Peas",
    "मटर": "Green Peas",
    "knool khol": "Knool Khol",
    "knol khol": "Knool Khol",
    "kohlrabi": "Knool Khol",
    "ನವಿಲುಕೋಸು": "Knool Khol",
    "ladies finger": "Ladies Finger",
    "lady finger": "Ladies Finger",
    "bhindi": "Ladies Finger",
    "okra": "Ladies Finger",
    "ಬೆಂಡೆಕಾಯಿ": "Ladies Finger",
    "బెండకాయ": "Ladies Finger",
    "भिंडी": "Ladies Finger",
    "raddish": "Raddish",
    "radish": "Raddish",
    "ಮೂಲಂಗಿ": "Raddish",
    "ముల్లంగి": "Raddish",
    "मूली": "Raddish",
    "ridgeguard(tori)": "Ridgeguard(Tori)",
    "ridge gourd": "Ridgeguard(Tori)",
    "ridgeguard": "Ridgeguard(Tori)",
    "ಹೀರೆಕಾಯಿ": "Ridgeguard(Tori)",
    "బీరకాయ": "Ridgeguard(Tori)",
    "तोरई": "Ridgeguard(Tori)",
    "seemebadnekai": "Seemebadnekai",
    "chow chow": "Seemebadnekai",
    "ಸೀಮೆ ಬದನೆಕಾಯಿ": "Seemebadnekai",
    "snakeguard": "Snakeguard",
    "snake gourd": "Snakeguard",
    "ಪಡವಲಕಾಯಿ": "Snakeguard",
    "పొట్లకాయ": "Snakeguard",
    "sweet potato": "Sweet Potato",
    "ಗೆಣಸು": "Sweet Potato",
    "చిలగడదుంప": "Sweet Potato",
    "शकरकंद": "Sweet Potato",
    "sweet pumpkin": "Sweet Pumpkin",
    "pumpkin": "Sweet Pumpkin",
    "ಕುಂಬಳಕಾಯಿ": "Sweet Pumpkin",
    "గుమ్మడికాయ": "Sweet Pumpkin",
    "कद्दू": "Sweet Pumpkin",
    "thogrikai": "Thogrikai",
    "ತೊಗರಿಕಾಯಿ": "Thogrikai",
    "thondekai": "Thondekai",
    "ivy gourd": "Thondekai",
    "ತೊಂಡೆಕಾಯಿ": "Thondekai",
    "దొండకాయ": "Thondekai",
    "banana - green": "Banana - Green",
    "raw banana": "Banana - Green",
    "plantain": "Banana - Green",
    "ಬಾಳೆಕಾಯಿ": "Banana - Green",
    # Flowers
    "jasmine": "Jasmine",
    "mallige": "Jasmine",
    "mogra": "Jasmine",
    "jathimalli": "Jasmine",
    "ಮಲ್ಲಿಗೆ": "Jasmine",
    "మల్లె": "Jasmine",
    "चमेली": "Jasmine",
    "मोगरा": "Jasmine",
    "kakada": "Kakada",
    "ಕಾಕಡ": "Kakada",
    "కాకడ": "Kakada",
    "marigold(calcutta)": "Marigold(Calcutta)",
    "marigold(loose)": "Marigold(loose)",
    "marigold loose": "Marigold(loose)",
    "marigold": "Marigold(Calcutta)",
    "genda": "Marigold(Calcutta)",
    "ಚೆಂಡು ಹೂವು": "Marigold(Calcutta)",
    "బంతి": "Marigold(Calcutta)",
    "गेंदा": "Marigold(Calcutta)",
    "rose(loose)": "Rose(Loose)",
    "rose(local)": "Rose(Local)",
    "loose rose": "Rose(Loose)",
    "rose": "Rose(Loose)",
    "gulab": "Rose(Loose)",
    "ಗುಲಾಬಿ": "Rose(Loose)",
    "గులాబీ": "Rose(Loose)",
    "गुलाब": "Rose(Loose)",
    "chrysanthemum(loose)": "Chrysanthemum(Loose)",
    "chrysanthemum": "Chrysanthemum",
    "shevanti": "Chrysanthemum",
    "sevanti": "Chrysanthemum",
    "guldaudi": "Chrysanthemum",
    "ಸೇವಂತಿಗೆ": "Chrysanthemum",
    "చేమంతి": "Chrysanthemum",
    "गुलदाउदी": "Chrysanthemum",
    "tube rose(loose)": "Tube Rose(Loose)",
    "tube rose(single)": "Tube Rose(Single)",
    "tube rose(double)": "Tube Rose(Double)",
    "tube rose": "Tube Rose(Loose)",
    "tuberose": "Tube Rose(Loose)",
    "rajnigandha": "Tube Rose(Loose)",
    "ಸುಗಂಧರಾಜ": "Tube Rose(Loose)",
    "సంపంగి": "Tube Rose(Loose)",
    "रजनीगंधा": "Tube Rose(Loose)",
    "crossandra": "Crossandra",
    "kanakambara": "Crossandra",
    "ಕನಕಾಂಬರ": "Crossandra",
    "కనకాంబరం": "Crossandra",
    "lotus": "Lotus",
    "kamal": "Lotus",
    "ಕಮಲ": "Lotus",
    "తామర": "Lotus",
    "कमल": "Lotus",
    "aster": "Aster",
    "ಆಸ್ಟರ್": "Aster",
    "gerbera": "Gerbera",
    "ಜರ್ಬೆರಾ": "Gerbera",
    "carnation": "Carnation",
    "ಕಾರ್ನೇಷನ್": "Carnation",
    "gladiolus": "Gladiolus",
    "ಗ್ಲಾಡಿಯೋಲಸ್": "Gladiolus",
    "lily": "Lily",
    "ಲಿಲ್ಲಿ": "Lily",
    "hibiscus": "Hibiscus",
    "dasavala": "Hibiscus",
    "ದಾಸವಾಳ": "Hibiscus",
    "మందార": "Hibiscus",
    "गुड़हल": "Hibiscus",
}


class ProviderNotConfigured(Exception):
    pass


class ProviderUnavailable(Exception):
    pass


def find_commodity(question: str) -> str | None:
    normalized = question.casefold()
    for query, commodity in sorted(COMMODITIES.items(), key=lambda item: len(item[0]), reverse=True):
        if query.casefold() in normalized:
            return commodity
    return None


def format_quantity_label(quantity_kg: float) -> str:
    rounded = int(quantity_kg) if float(quantity_kg).is_integer() else round(quantity_kg, 2)
    return "100 kg (1 quintal)" if rounded == 100 else f"{rounded} kg"


def _scale_price(value: Any, quantity_kg: float) -> Any:
    if value is None or value == "":
        return value
    try:
        numeric = float(value)
    except (TypeError, ValueError):
        return value
    scaled = numeric * (quantity_kg / 100.0)
    if abs(scaled - round(scaled)) < 1e-6:
        return int(round(scaled))
    return round(scaled, 2)


def fetch_market_rates(
    commodity: str | None = None,
    district: str | None = None,
    limit: int = 20,
    quantity_kg: float = 100.0,
) -> dict[str, Any]:
    api_key = os.getenv("DATA_GOV_IN_API_KEY", "").strip()
    if not api_key:
        raise ProviderNotConfigured("Set DATA_GOV_IN_API_KEY in backend-ai/.env to enable mandi rates.")

    params: dict[str, str | int] = {
        "api-key": api_key,
        "format": "json",
        "limit": max(1, min(limit, 100)),
        "filters[state.keyword]": "Karnataka",
    }
    if commodity and commodity.strip():
        cleaned_commodity = commodity.strip()
        params["filters[commodity.keyword]"] = find_commodity(cleaned_commodity) or cleaned_commodity
    if district and district.strip():
        params["filters[district.keyword]"] = district.strip()

    try:
        with httpx.Client(timeout=30, headers={"User-Agent": "KisanSahayak/0.1"}) as client:
            response = client.get(AGMARKNET_URL, params=params)
            response.raise_for_status()
        payload = response.json()
    except (httpx.HTTPError, ValueError) as error:
        raise ProviderUnavailable("The Agmarknet data.gov.in service could not be reached.") from error

    records = payload.get("records", [])
    if not isinstance(records, list):
        raise ProviderUnavailable("Agmarknet returned an unexpected response format.")

    fields = (
        "state",
        "district",
        "market",
        "commodity",
        "variety",
        "arrival_date",
        "min_price",
        "max_price",
        "modal_price",
    )
    normalized_records = []
    scale_needed = abs(quantity_kg - 100.0) > 1e-6
    for record in records:
        if not isinstance(record, dict):
            continue
        item = {field: _record_value(record, field) for field in fields}
        item["quintal_min_price"] = item["min_price"]
        item["quintal_max_price"] = item["max_price"]
        item["quintal_modal_price"] = item["modal_price"]
        if scale_needed:
            item["min_price"] = _scale_price(item["min_price"], quantity_kg)
            item["max_price"] = _scale_price(item["max_price"], quantity_kg)
            item["modal_price"] = _scale_price(item["modal_price"], quantity_kg)
        normalized_records.append(item)

    qty_value = int(quantity_kg) if float(quantity_kg).is_integer() else round(quantity_kg, 2)
    return {
        "records": normalized_records,
        "count": len(normalized_records),
        "quantity_kg": qty_value,
        "quantity_label": format_quantity_label(quantity_kg),
        "base_unit": "100 kg (1 quintal)",
        "source": "data.gov.in Agmarknet",
        "source_url": AGMARKNET_SOURCE,
        "state": "Karnataka",
    }


def fetch_weather(latitude: float, longitude: float) -> dict[str, Any]:
    params = {
        "latitude": latitude,
        "longitude": longitude,
        "current": "temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m",
        "daily": "temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max",
        "forecast_days": 1,
        "timezone": "auto",
    }
    try:
        with httpx.Client(timeout=15) as client:
            response = client.get(OPEN_METEO_URL, params=params)
            response.raise_for_status()
        payload = response.json()
    except (httpx.HTTPError, ValueError) as error:
        raise ProviderUnavailable("The Open-Meteo weather service could not be reached.") from error
    return {
        "latitude": payload.get("latitude"),
        "longitude": payload.get("longitude"),
        "timezone": payload.get("timezone"),
        "current": payload.get("current", {}),
        "today": payload.get("daily", {}),
        "source": "Open-Meteo",
        "source_url": "https://open-meteo.com/",
    }


def generate_agent_answer(
    question: str,
    language: str,
    intent: str,
    verified_context: str = "",
    history: list[dict[str, str]] | None = None,
) -> str:
    system_message = (
        "You are KisanSahayak, a careful agricultural information assistant for farmers in Karnataka. "
        f"Reply in {LANGUAGE_NAMES.get(language, 'Kannada')}. Intent: {intent}. "
        "Remember earlier messages in this conversation and answer follow-up questions using that context. "
        "Never invent live prices, citations, registrations, or official scheme rules. "
        "Do not prescribe pesticide dosages, mixing ratios, or unsafe chemical combinations. "
        "When evidence is missing, say so and direct the farmer to a Raitha Samparka Kendra or agricultural officer. "
        "Keep the response concise and practical."
    )
    if verified_context:
        system_message += f"\nUse only this verified context and cite relevant source filenames when helpful:\n{verified_context}"

    messages: list[BaseMessage] = [SystemMessage(content=system_message)]
    if history:
        for turn in history[-12:]:
            content = (turn.get("content") or "").strip()
            if not content:
                continue
            role = turn.get("role", "user")
            if role == "assistant":
                messages.append(AIMessage(content=content))
            else:
                messages.append(HumanMessage(content=content))
    messages.append(HumanMessage(content=question))

    try:
        result = gateway_invoke(
            messages,
            temperature=0.2,
            max_tokens=700,
        )
        return result.content
    except GatewayNotConfigured as error:
        raise ProviderNotConfigured(str(error)) from error
    except GatewayUnavailable as error:
        raise ProviderUnavailable(str(error)) from error


def transcribe_audio(
    audio_bytes: bytes,
    filename: str = "question.m4a",
    content_type: str = "audio/mp4",
    language: str = "kn",
) -> str:
    groq_key = os.getenv("GROQ_API_KEY", "").strip()
    llm_key = os.getenv("LLM_API_KEY", "").strip()
    mode = os.getenv("LLM_PROVIDER", "auto").strip().lower() or "auto"

    groq_route = (
        (
            "groq",
            groq_key,
            os.getenv("GROQ_BASE_URL", "https://api.groq.com/openai/v1").strip().rstrip("/"),
            os.getenv("GROQ_STT_MODEL", "whisper-large-v3-turbo").strip() or "whisper-large-v3-turbo",
        )
        if groq_key
        else None
    )
    openai_route = (
        (
            "openai",
            llm_key,
            os.getenv("LLM_BASE_URL", "https://api.openai.com/v1").strip().rstrip("/"),
            os.getenv("STT_MODEL", "gpt-4o-mini-transcribe").strip() or "gpt-4o-mini-transcribe",
        )
        if llm_key
        else None
    )

    if mode == "groq":
        routes = [groq_route] if groq_route else []
    elif mode in {"openai", "gateway"}:
        routes = [openai_route] if openai_route else []
    else:
        routes = [r for r in (groq_route, openai_route) if r is not None]

    if not routes:
        raise ProviderNotConfigured("Set GROQ_API_KEY or LLM_API_KEY in backend-ai/.env to enable voice transcription.")

    safe_filename = filename or "question.m4a"
    safe_type = content_type or "audio/mp4"
    last_error: Exception | None = None

    for _provider, api_key, base_url, model in routes:
        try:
            with httpx.Client(timeout=45) as client:
                response = client.post(
                    f"{base_url}/audio/transcriptions",
                    headers={"Authorization": f"Bearer {api_key}"},
                    data={"model": model, "language": language},
                    files={"file": (safe_filename, audio_bytes, safe_type)},
                )
                response.raise_for_status()
            payload = response.json()
            text = payload.get("text", "")
            if isinstance(text, str) and text.strip():
                return text.strip()
            last_error = ProviderUnavailable("No speech could be recognized in the recording.")
        except (httpx.HTTPError, ValueError, TypeError) as error:
            last_error = error
            continue

    raise ProviderUnavailable("The speech transcription service could not process the recording.") from last_error


def synthesize_speech(text: str, language: str = "kn") -> bytes:
    api_key = os.getenv("LLM_API_KEY", "").strip()
    if not api_key:
        raise ProviderNotConfigured("Set LLM_API_KEY in backend-ai/.env to enable voice playback.")

    base_url = os.getenv("LLM_BASE_URL", "https://api.openai.com/v1").strip().rstrip("/")
    model = os.getenv("TTS_MODEL", "gpt-4o-mini-tts").strip() or "gpt-4o-mini-tts"
    voice = os.getenv("TTS_VOICE", "alloy").strip() or "alloy"

    try:
        with httpx.Client(timeout=45) as client:
            response = client.post(
                f"{base_url}/audio/speech",
                headers={"Authorization": f"Bearer {api_key}"},
                json={
                    "model": model,
                    "voice": voice,
                    "input": text.strip()[:4000],
                    "response_format": "mp3",
                },
            )
            response.raise_for_status()
        audio_bytes = response.content
    except httpx.HTTPError as error:
        raise ProviderUnavailable("The text-to-speech service could not generate audio.") from error

    if not audio_bytes:
        raise ProviderUnavailable("The text-to-speech service returned empty audio.")
    return audio_bytes


def analyze_crop_image(
    image_bytes: bytes,
    mime_type: str = "image/jpeg",
    language: str = "kn",
    question: str = "",
) -> dict[str, Any]:
    lang_name = LANGUAGE_NAMES.get(language, "Kannada")
    image_b64 = base64.b64encode(image_bytes).decode("ascii")
    user_note = question.strip() or "Analyze this crop photo in full detail and suggest appropriate registered pesticides and safe management."

    # Step 1: Vision LLM inspects the photo and extracts structured details + RAG search query.
    vision_system = (
        "You are an expert agricultural pathologist and agronomist assisting farmers in Karnataka, India. "
        "Carefully inspect the uploaded photo. Do not invent facts if the image is blurry or not a plant. "
        "Reply ONLY with valid JSON containing these keys: "
        '"crop": string (identified crop/plant or "unknown"), '
        '"summary": string (detailed visual description of everything visible in the photo: leaves, spots, color, pests, stems, fruit, soil, health condition), '
        '"possible_issue": string (most likely disease, pest, nutrient deficiency, or healthy), '
        '"confidence": string ("low", "medium", or "high"), '
        '"symptoms": array of short strings, '
        '"search_query": string (short English keywords of crop + pest/disease + "insecticide fungicide pesticide" for document lookup).'
    )
    vision_messages = [
        SystemMessage(content=vision_system),
        HumanMessage(
            content=[
                {"type": "text", "text": f"Farmer note: {user_note}\nAnalyze this crop photo carefully."},
                {"type": "image_url", "image_url": {"url": f"data:{mime_type};base64,{image_b64}"}},
            ]
        ),
    ]

    try:
        vision_result = gateway_invoke_vision(vision_messages, temperature=0.1, max_tokens=700)
    except GatewayNotConfigured as error:
        raise ProviderNotConfigured(str(error)) from error
    except GatewayUnavailable as error:
        raise ProviderUnavailable(str(error)) from error

    parsed_vision: dict[str, Any] = {}
    raw_content = vision_result.content.strip()
    if raw_content.startswith("```"):
        raw_content = raw_content.strip("`")
        if raw_content.lower().startswith("json"):
            raw_content = raw_content[4:].strip()
    try:
        candidate = json.loads(raw_content)
        if isinstance(candidate, dict):
            parsed_vision = candidate
    except (ValueError, TypeError):
        parsed_vision = {"summary": vision_result.content, "search_query": f"{user_note} crop pest disease pesticide"}

    crop_name = str(parsed_vision.get("crop") or "").strip()
    issue_name = str(parsed_vision.get("possible_issue") or "").strip()
    search_query = str(parsed_vision.get("search_query") or f"{crop_name} {issue_name} pesticide insecticide fungicide").strip()

    # Step 2: Retrieve relevant chunks from indexed RAG documents (including pesticide registries & banned list).
    rag_chunks = retrieve_context(search_query, top_k=5)
    rag_sources = list(dict.fromkeys(chunk.source for chunk in rag_chunks))
    rag_context = "\n\n".join(
        f"[Source: {chunk.source} | score={chunk.score}]\n{chunk.content}"
        for chunk in rag_chunks
    )

    # Step 3: Synthesize a complete, safe, RAG-grounded answer in the farmer's selected language.
    synth_system = (
        "You are KisanSahayak, a careful agricultural assistant for farmers in Karnataka. "
        f"Reply clearly in {lang_name}. "
        "Provide a structured, practical, complete answer covering:\n"
        "1. **Photo Details**: What is visible in the photo (crop/plant, leaf/stem/fruit condition, spots, pests, discoloration).\n"
        "2. **Likely Issue & Confidence**: Most likely pest, disease, nutrient deficiency, or healthy status.\n"
        "3. **Pesticide Options (Registered Reference)**: List relevant registered pesticide active ingredients/categories based on the issue and verified reference documents below. Mention if any relevant chemical is restricted or banned when present in the docs. "
        "CRITICAL SAFETY RULE: Do NOT invent or prescribe exact ml/L or gram/acre dosage or mixing ratios; tell the farmer to follow the official CIB&RC product label and confirm with a local agricultural officer / Raitha Samparka Kendra.\n"
        "4. **Organic / Preventive Care (IPM)**: Non-chemical field practices.\n"
        "5. **Sources**: Cite the reference document filenames used, if any."
    )
    synth_user = (
        f"Farmer question/note: {user_note}\n\n"
        f"Vision analysis of the photo:\n{json.dumps(parsed_vision, ensure_ascii=False, indent=2)}\n\n"
    )
    if rag_context:
        synth_user += f"Verified RAG document excerpts:\n{rag_context}"
    else:
        synth_user += "No matching RAG document excerpts were found; rely on cautious general agricultural knowledge and note that local verification is required."

    try:
        synth_result = gateway_invoke(
            [SystemMessage(content=synth_system), HumanMessage(content=synth_user)],
            temperature=0.2,
            max_tokens=900,
        )
        final_message = synth_result.content
        final_provider = synth_result.provider
        final_model = synth_result.model
    except (GatewayNotConfigured, GatewayUnavailable):
        final_message = str(parsed_vision.get("summary") or vision_result.content)
        final_provider = vision_result.provider
        final_model = vision_result.model

    return {
        "accepted": True,
        "status": "analyzed_with_rag" if rag_sources else "analyzed",
        "message": final_message,
        "sources": rag_sources,
        "crop": crop_name or None,
        "possible_issue": issue_name or None,
        "provider": final_provider,
        "model": final_model,
    }


def _record_value(record: dict[str, Any], field: str) -> Any:
    for key, value in record.items():
        if key.casefold() == field.casefold():
            return value
    return None

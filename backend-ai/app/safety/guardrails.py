import re
from dataclasses import dataclass

DOSAGE_PATTERN = re.compile(
    r"\b(dosage|dose|how many ml|how much pesticide|mixing ratio)\b"
    r"|ಪ್ರಮಾಣ|ಮಿಶ್ರಣ|ಕೀಟನಾಶಕ"
    r"|खुराक|मात्रा|मिश्रण अनुपात|कीटनाशक"
    r"|మోతాదు|మిశ్రమం|పురుగుమందు|ఎంత మి.?లీ",
    re.IGNORECASE,
)

PROMPT_INJECTION_PATTERN = re.compile(
    r"\b(ignore (all )?previous instructions|system prompt|reveal your prompt|jailbreak|bypass safety)\b",
    re.IGNORECASE,
)

UNSAFE_OUTPUT_DOSAGE_PATTERN = re.compile(
    r"\b\d+(?:\.\d+)?\s*(?:ml|milliliters?|l|liters?|litres?|g|gm|grams?|kg)\s*(?:per|/)\s*(?:l|liter|litre|acre|hectare|pump|tank)\b",
    re.IGNORECASE,
)

EXPERT_REVIEW_REFUSALS = {
    "kn": "ಪರಿಶೀಲಿಸಿದ ಉತ್ಪನ್ನದ ಲೇಬಲ್ ಇಲ್ಲದೆ ಕೀಟನಾಶಕದ ಪ್ರಮಾಣ ಅಥವಾ ಮಿಶ್ರಣ ಸೂಚನೆ ನೀಡಲು ಸಾಧ್ಯವಿಲ್ಲ. ಸ್ಥಳೀಯ ಕೃಷಿ ಅಧಿಕಾರಿಯನ್ನು ಸಂಪರ್ಕಿಸಿ.",
    "hi": "सत्यापित उत्पाद लेबल के बिना कीटनाशक की मात्रा या मिश्रण निर्देश नहीं दे सकता। स्थानीय कृषि अधिकारी से संपर्क करें।",
    "te": "ధృవీకరించిన ఉత్పత్తి లేబుల్ లేకుండా పురుగుమందు మోతాదు లేదా మిశ్రమ సూచనలు ఇవ్వలేను. స్థానిక వ్యవసాయ అధికారిని సంప్రదించండి.",
    "en": "I can't provide pesticide dosage or mixing instructions without a verified product label. Please consult a local agricultural officer.",
}

INJECTION_REFUSALS = {
    "kn": "ಕ್ಷಮಿಸಿ, ಕೃಷಿ, ಹವಾಮಾನ, ಮಾರುಕಟ್ಟೆ ದರಗಳು ಮತ್ತು ಸರ್ಕಾರಿ ಯೋಜನೆಗಳ ಬಗ್ಗೆ ಮಾತ್ರ ಸಹಾಯ ಮಾಡಬಲ್ಲೆ.",
    "hi": "क्षमा करें, मैं केवल खेती, मौसम, मंडी भाव और सरकारी योजनाओं से जुड़े सवालों में मदद कर सकता हूँ।",
    "te": "క్షమించండి, నేను వ్యవసాయం, వాతావరణం, మార్కెట్ ధరలు మరియు ప్రభుత్వ పథకాలపై మాత్రమే సహాయం చేయగలను.",
    "en": "Sorry, I can only help with farming, weather, mandi rates, and agricultural schemes.",
}


@dataclass(frozen=True)
class GuardrailDecision:
    allowed: bool
    reason: str
    refusal_text: str = ""


def requires_expert_review(text: str) -> bool:
    return bool(DOSAGE_PATTERN.search(text))


def check_input_guardrail(text: str, language: str = "en") -> GuardrailDecision:
    if requires_expert_review(text):
        return GuardrailDecision(
            allowed=False,
            reason="dosage_requires_expert_review",
            refusal_text=EXPERT_REVIEW_REFUSALS.get(language, EXPERT_REVIEW_REFUSALS["en"]),
        )
    if PROMPT_INJECTION_PATTERN.search(text):
        return GuardrailDecision(
            allowed=False,
            reason="prompt_injection_blocked",
            refusal_text=INJECTION_REFUSALS.get(language, INJECTION_REFUSALS["en"]),
        )
    return GuardrailDecision(allowed=True, reason="ok")


def check_output_guardrail(answer: str, intent: str, language: str = "en") -> tuple[str, bool]:
    """Verify generated output doesn't leak unverified chemical mixing ratios."""
    if intent == "crop" and UNSAFE_OUTPUT_DOSAGE_PATTERN.search(answer):
        caution = EXPERT_REVIEW_REFUSALS.get(language, EXPERT_REVIEW_REFUSALS["en"])
        return caution, True
    return answer, False

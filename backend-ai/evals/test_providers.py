import os
import unittest
from unittest.mock import Mock, patch

from fastapi.testclient import TestClient

from app.main import app
from app.providers import ProviderNotConfigured, fetch_market_rates, find_commodity


class ProviderTests(unittest.TestCase):
    def test_telugu_crop_name_maps_to_agmarknet_commodity(self):
        self.assertEqual(find_commodity("టమాటా ధర ఎంత?"), "Tomato")

    def test_market_provider_requires_server_api_key(self):
        with patch.dict(os.environ, {"DATA_GOV_IN_API_KEY": ""}):
            with self.assertRaises(ProviderNotConfigured):
                fetch_market_rates(commodity="Tomato")

    @patch("app.providers.httpx.Client")
    def test_market_records_are_normalized_and_filtered(self, client_factory):
        response = Mock()
        response.json.return_value = {
            "records": [{
                "State": "Karnataka",
                "District": "Mysuru",
                "Market": "Mysuru",
                "Commodity": "Tomato",
                "Arrival_Date": "18/12/2026",
                "Min_Price": "1200",
                "Max_Price": "1800",
                "Modal_Price": "1500",
            }]
        }
        client = Mock()
        client.get.return_value = response
        client_factory.return_value.__enter__.return_value = client

        with patch.dict(os.environ, {"DATA_GOV_IN_API_KEY": "test-key"}):
            result = fetch_market_rates(commodity="Tomato", district="Mysuru")

        self.assertEqual(result["count"], 1)
        self.assertEqual(result["records"][0]["modal_price"], "1500")
        params = client.get.call_args.kwargs["params"]
        self.assertEqual(params["filters[state.keyword]"], "Karnataka")
        self.assertEqual(params["filters[commodity.keyword]"], "Tomato")
        self.assertEqual(params["filters[district.keyword]"], "Mysuru")

    def test_telugu_market_chat_reports_missing_key_in_telugu(self):
        client = TestClient(app)
        with patch.dict(os.environ, {"DATA_GOV_IN_API_KEY": "", "LLM_API_KEY": "", "LLM_MODEL": ""}):
            response = client.post(
                "/api/v1/ask",
                json={"question": "టమాటా ధర ఎంత?", "language": "te"},
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["status"], "market_provider_not_configured")
        self.assertIn("API key", response.json()["answer"])

    def test_market_endpoint_returns_setup_status_without_api_key(self):
        client = TestClient(app)
        with patch.dict(os.environ, {"DATA_GOV_IN_API_KEY": ""}):
            response = client.get("/api/v1/market-rates")
        self.assertEqual(response.status_code, 503)

    @patch("app.providers.httpx.Client")
    def test_market_rates_scale_by_quantity_kg(self, client_factory):
        response = Mock()
        response.json.return_value = {
            "records": [{
                "State": "Karnataka",
                "District": "Shivamogga",
                "Market": "Shimoga APMC",
                "Commodity": "Tomato",
                "Arrival_Date": "18/12/2026",
                "Min_Price": "800",
                "Max_Price": "2000",
                "Modal_Price": "1400",
            }]
        }
        client = Mock()
        client.get.return_value = response
        client_factory.return_value.__enter__.return_value = client

        with patch.dict(os.environ, {"DATA_GOV_IN_API_KEY": "test-key"}):
            per_kg = fetch_market_rates(commodity="Tomato", quantity_kg=1)
            per_40kg = fetch_market_rates(commodity="Tomato", quantity_kg=40)

        self.assertEqual(per_kg["quantity_label"], "1 kg")
        self.assertEqual(per_kg["records"][0]["modal_price"], 14)
        self.assertEqual(per_kg["records"][0]["quintal_modal_price"], "1400")
        self.assertEqual(per_40kg["quantity_label"], "40 kg")
        self.assertEqual(per_40kg["records"][0]["min_price"], 320)
        self.assertEqual(per_40kg["records"][0]["max_price"], 800)
        self.assertEqual(per_40kg["records"][0]["modal_price"], 560)

    def test_longest_commodity_match_avoids_substring_collision(self):
        self.assertEqual(find_commodity("Sweet Potato"), "Sweet Potato")
        self.assertEqual(find_commodity("cucumber"), "Cucumbar(Kheera)")

    def test_speech_endpoints_require_llm_api_key(self):
        client = TestClient(app)
        with patch.dict(os.environ, {"LLM_API_KEY": "", "GROQ_API_KEY": ""}):
            stt_res = client.post(
                "/api/v1/speech-to-text",
                data={"language": "kn"},
                files={"audio": ("q.m4a", b"fake-audio", "audio/mp4")},
            )
            tts_res = client.post(
                "/api/v1/text-to-speech",
                json={"text": "ನಮಸ್ಕಾರ", "language": "kn"},
            )
        self.assertEqual(stt_res.status_code, 503)
        self.assertEqual(tts_res.status_code, 503)

    @patch("app.providers.httpx.Client")
    def test_speech_to_text_and_text_to_speech_endpoints(self, client_factory):
        stt_response = Mock()
        stt_response.json.return_value = {"text": "ಟೊಮೇಟೊ ಬೆಲೆ ಎಷ್ಟು?"}
        tts_response = Mock()
        tts_response.content = b"ID3-mp3-bytes"

        client_mock = Mock()
        client_mock.post.side_effect = [stt_response, tts_response]
        client_factory.return_value.__enter__.return_value = client_mock

        test_client = TestClient(app)
        with patch.dict(os.environ, {"LLM_API_KEY": "test-key"}):
            res_stt = test_client.post(
                "/api/v1/speech-to-text",
                data={"language": "kn"},
                files={"audio": ("q.m4a", b"audio-bytes", "audio/mp4")},
            )
            res_tts = test_client.post(
                "/api/v1/text-to-speech",
                json={"text": "ಟೊಮೇಟೊ ಬೆಲೆ ₹1400", "language": "kn"},
            )

        self.assertEqual(res_stt.status_code, 200)
        self.assertEqual(res_stt.json()["text"], "ಟೊಮೇಟೊ ಬೆಲೆ ಎಷ್ಟು?")
        self.assertEqual(res_tts.status_code, 200)
        self.assertEqual(res_tts.headers["content-type"], "audio/mpeg")
        self.assertEqual(res_tts.content, b"ID3-mp3-bytes")

    @patch("app.providers.retrieve_context")
    @patch("app.providers.gateway_invoke")
    @patch("app.providers.gateway_invoke_vision")
    def test_diagnose_crop_analyzes_photo_with_rag(self, mock_vision, mock_synth, mock_rag):
        from app.gateway.llm_gateway import GatewayResult
        from app.rag.retriever import RetrievedChunk

        mock_vision.return_value = GatewayResult(
            content='{"crop":"Tomato","summary":"Yellow curling leaves","possible_issue":"Leaf curl","confidence":"medium","symptoms":["curling","yellowing"],"search_query":"tomato leaf curl pesticide"}',
            provider="groq",
            model="meta-llama/llama-4-scout-17b-16e-instruct",
        )
        mock_rag.return_value = [
            RetrievedChunk(source="karnataka_farming_guide.md", content="Use yellow sticky traps for whiteflies.", score=0.82)
        ]
        mock_synth.return_value = GatewayResult(
            content="Photo shows tomato leaves with curling. Use yellow sticky traps and consult an agricultural officer.",
            provider="groq",
            model="llama-3.3-70b-versatile",
        )

        test_client = TestClient(app)
        res = test_client.post(
            "/api/v1/diagnose-crop",
            data={"language": "en", "question": "What is wrong with this leaf?"},
            files={"image": ("leaf.jpg", b"\xff\xd8\xff\xe0fake-jpeg", "image/jpeg")},
        )
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertEqual(body["status"], "analyzed_with_rag")
        self.assertEqual(body["crop"], "Tomato")
        self.assertEqual(body["sources"], ["karnataka_farming_guide.md"])
        self.assertIn("yellow sticky traps", body["message"])

    @patch("app.graph.workflow.generate_agent_answer")
    def test_ask_forwards_conversation_history(self, mock_generate):
        mock_generate.return_value = "You asked about ragi earlier."
        test_client = TestClient(app)
        res = test_client.post(
            "/api/v1/ask",
            json={
                "question": "What crop did I just ask about?",
                "language": "en",
                "history": [
                    {"role": "farmer", "text": "Tell me about ragi farming"},
                    {"role": "assistant", "text": "Ragi grows well in dryland Karnataka."},
                ],
            },
        )
        self.assertEqual(res.status_code, 200)
        passed_history = mock_generate.call_args.kwargs["history"]
        self.assertEqual(
            passed_history,
            [
                {"role": "user", "content": "Tell me about ragi farming"},
                {"role": "assistant", "content": "Ragi grows well in dryland Karnataka."},
            ],
        )


if __name__ == "__main__":
    unittest.main()

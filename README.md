# KisanSahayak MVP

An Expo mobile client and FastAPI/LangGraph service for a Kannada-first farming assistant, with Kannada, Hindi, Telugu, and English chat selection. Live market data and generated chat answers use configurable server-side providers; their credentials are never placed in the app.

## Run locally

Backend (Python 3.10+):

```powershell
cd backend-ai
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
# Edit .env and add provider keys, then:
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000 --env-file .env
```

The API health check is at `http://localhost:8000/health` and the interactive API docs are at `http://localhost:8000/docs`.

Provider setup:

- For live Karnataka mandi rates, request a data.gov.in API key and set `DATA_GOV_IN_API_KEY` in `backend-ai/.env`.
- For generated agent replies, set `LLM_API_KEY` and `LLM_MODEL`; `LLM_BASE_URL` defaults to the OpenAI API and can point to another OpenAI-compatible endpoint or LiteLLM proxy.
- Weather uses Open-Meteo and needs coordinates, but no API key.
- Keep all provider credentials in `backend-ai/.env`; never put them in the Expo app's `EXPO_PUBLIC_*` variables.

Mobile app (Node.js LTS):

```powershell
cd mobile-app
npm install
npm run start
```

Set `EXPO_PUBLIC_API_URL` in `mobile-app/.env` to the backend URL reachable by the device. For Android Studio's emulator use `http://10.0.2.2:8000`; a physical phone needs the computer's LAN IP. Copy `.env.example` to `.env` and adjust it.

## Current behavior

- Home screen actions for chat, crop photo upload, market search, and a tap-to-load weather panel. The greeting displays Anil.
- Chat supports Kannada, Hindi, Telugu, and English. General answers use a configured OpenAI-compatible model through LangGraph; without model credentials, the app clearly reports that the agent is not configured.
- Market search queries the official data.gov.in Agmarknet resource for Karnataka; chat routes recognized crop-price questions to the same data source. Without a data.gov.in key, it reports the setup requirement instead of showing sample prices.
- The weather panel requests foreground location permission and fetches current conditions and today's forecast from Open-Meteo.
- The most recent 20 exchanges are stored on-device in SQLite.
- Crop photos are accepted by the API, but vision analysis is not configured.
- Dosage and pesticide-mixing requests in supported languages are redirected to a local agricultural officer; the app does not generate application rates.

## Not connected yet

Speech capture/transcription and audio playback, ICAR/government document retrieval and citations, vision diagnosis, and production-grade safety/evaluation remain integration work. The dosage check is a basic keyword guardrail, not comprehensive pesticide safety. Do not use this scaffold as the sole basis for crop-treatment decisions.

Run the backend's focused safety tests from `backend-ai`:

```powershell
python -m unittest discover -s evals
```

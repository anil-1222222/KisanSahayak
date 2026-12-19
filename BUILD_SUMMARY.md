# KisanSahayak Build Summary

Checked: 2026-12-18

## What Was Built

KisanSahayak is an Expo SDK 58 mobile app connected to FastAPI and LangGraph. Chat offers Kannada, Hindi, Telugu, and English. Agmarknet market data and OpenAI-compatible agent chat are implemented as configurable server-side integrations.

The mobile app provides a home screen greeting Anil, multilingual text chat, crop-photo upload, a searchable mandi screen, a permission-gated local weather lookup, and a SQLite history cache limited to the latest 20 exchanges.

The backend provides LangGraph routing for market questions and model chat, Agmarknet and Open-Meteo clients, Telugu-aware dosage guardrails, and a crop-image upload endpoint that reports vision analysis is not configured.

## Files Created

Root:
- `.gitignore` - excludes local environments, dependencies, caches, and SQLite files.
- `README.md` - setup instructions, current behavior, and integration gaps.
- `BUILD_SUMMARY.md` - this handoff document.
- `kisansahayak-expo-qr.png` - QR code for opening the mobile app in Expo Go.

Mobile app:
- `mobile-app/app.json` - Expo app identity and native plugin configuration.
- `mobile-app/package.json` and `mobile-app/package-lock.json` - Expo SDK 58 dependencies and scripts, including Expo Location.
- `mobile-app/tsconfig.json` and `mobile-app/expo-env.d.ts` - TypeScript setup; Expo generated the environment types file.
- `mobile-app/app/_layout.tsx` - Expo Router root layout.
- `mobile-app/app/index.tsx` - Anil greeting, chat/camera/market actions, and local weather.
- `mobile-app/app/chat.tsx` - multilingual text chat with provider status labels.
- `mobile-app/app/mandi.tsx` - commodity/district search and Agmarknet price rows.
- `mobile-app/services/api.ts` - chat, market, weather, and image backend functions.
- `mobile-app/services/cache.ts` - SQLite storage for recent chat exchanges.
- `mobile-app/.env.example` - example API URL setting.
- `mobile-app/.env` - local API URL for this machine; ignored by Git.

Backend:
- `backend-ai/requirements.txt` - Python backend dependencies.
- `backend-ai/.env.example` - example backend environment settings.
- `backend-ai/app/__init__.py` - Python package marker.
- `backend-ai/app/main.py` - FastAPI endpoints and request validation.
- `backend-ai/app/providers.py` - Agmarknet, Open-Meteo, and OpenAI-compatible provider clients.
- `backend-ai/app/graph/__init__.py` - graph package marker.
- `backend-ai/app/graph/workflow.py` - LangGraph intent classification, market lookup, and agent response.
- `backend-ai/app/safety/__init__.py` - safety package marker.
- `backend-ai/app/safety/guardrails.py` - basic dosage-keyword detection.
- `backend-ai/evals/test_dosages.py` - focused dosage guardrail tests.
- `backend-ai/evals/test_providers.py` - provider normalization and API setup-state tests.

Generated local folders include `mobile-app/node_modules`, `mobile-app/.expo`, and `backend-ai/.venv`; these are not source files and are excluded from Git.

## API Endpoints

- `GET /health` - returns service health.
- `GET /api/v1/market-rates` - live Karnataka Agmarknet records; requires `DATA_GOV_IN_API_KEY`.
- `GET /api/v1/weather` - live Open-Meteo conditions for supplied coordinates; no key required.
- `POST /api/v1/ask` - accepts question and `kn`, `hi`, `te`, or `en`; market questions use Agmarknet and general questions use the configured model.
- `POST /api/v1/diagnose-crop` - accepts JPEG, PNG, or WebP uploads; currently confirms receipt but does not analyze the image.

## Run Locally

Backend, from the project root in PowerShell:

```powershell
cd backend-ai
Copy-Item .env.example .env
# Add DATA_GOV_IN_API_KEY and/or LLM settings to .env
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --env-file .env
```

Mobile app, in a second terminal:

```powershell
cd mobile-app
npm run start -- --tunnel ngrok --port 8082
```

Open the Expo URL or scan `kisansahayak-expo-qr.png` with Expo Go. Keep both terminals running. The app reads `EXPO_PUBLIC_API_URL` from `mobile-app/.env`.

## Current Public Links

These temporary development tunnels were checked on 2026-12-18:

- Expo Go app: `exps://ad21qv0-anonymous-8082.exp.direct`
- Backend API: `https://common-bushes-punch.loca.lt`
- Backend health: `https://common-bushes-punch.loca.lt/health`
- Backend interactive docs: `https://common-bushes-punch.loca.lt/docs`

The links stop working when their tunnel processes end. The API has no authentication and is for development only; do not send private or production data.

## Checks Performed

- `npm run typecheck` - passed.
- `npx expo install --check` - passed; packages aligned with Expo SDK 58.
- `npx expo export --platform android --output-dir <temporary-directory>` - passed and produced an Android bundle.
- `python -m unittest discover -s evals` - 9 tests passed.
- Public Expo tunnel status and backend `/health` endpoint - HTTP 200.
- Open-Meteo returned current weather for Bengaluru during a live smoke check.
- Agmarknet returned HTTP 503 without a key, as designed; the app reports the missing key instead of showing sample rates.

## Not Implemented Yet

- Voice recording, speech-to-text, translation, and spoken audio playback.
- Real crop-disease inference or image diagnosis.
- ICAR/government-document ingestion, retrieval, citations, or verified subsidy answers.
- Production authentication, rate limiting, and robust agricultural safety evaluation.

Market rates need a data.gov.in API key, and general agent replies need an OpenAI-compatible model key and model name. Those credentials are not present in the repository; configure them in `backend-ai/.env`.

The guardrail is a small keyword check, not a comprehensive pesticide or chemical-safety system. Do not rely on this scaffold for treatment or dosage decisions.

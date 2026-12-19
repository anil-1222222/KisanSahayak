import Constants from "expo-constants";
import { File } from "expo-file-system";
import { Platform } from "react-native";

function resolveApiBaseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    const host = hostUri.split(":")[0];
    if (host) {
      return `http://${host}:8000`;
    }
  }
  return "http://localhost:8000";
}

export const API_BASE_URL = resolveApiBaseUrl();
const REQUEST_TIMEOUT_MS = 45000;

export type AssistantReply = {
  answer: string;
  intent: string;
  needs_verified_source: boolean;
  status: string;
};

export type AssistantLanguage = "kn" | "hi" | "te" | "en";

export type ConversationTurn = {
  role: "farmer" | "assistant";
  text: string;
};

export type MarketRate = {
  state: string | null;
  district: string | null;
  market: string | null;
  commodity: string | null;
  variety: string | null;
  arrival_date: string | null;
  min_price: string | number | null;
  max_price: string | number | null;
  modal_price: string | number | null;
  quintal_min_price?: string | number | null;
  quintal_max_price?: string | number | null;
  quintal_modal_price?: string | number | null;
};

export type MarketRatesResult = {
  records: MarketRate[];
  count: number;
  quantity_kg: number;
  quantity_label: string;
  base_unit: string;
  source: string;
  source_url: string;
  state: string;
};

async function requestFetch(path: string, init?: RequestInit, timeoutMs = REQUEST_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      signal: controller.signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error(`Request to ${API_BASE_URL} timed out. Please try again.`);
    }
    throw new Error(
      `Could not connect to backend at ${API_BASE_URL}. Check EXPO_PUBLIC_API_URL and make sure the server is running.`,
    );
  } finally {
    clearTimeout(timeoutId);
  }
}

async function errorMessage(response: Response, fallback: string) {
  const body = await response.json().catch(() => null) as { detail?: string } | null;
  return body?.detail ?? `${fallback} (${response.status})`;
}

export async function askAssistant(
  question: string,
  language: AssistantLanguage = "kn",
  history: ConversationTurn[] = [],
): Promise<AssistantReply> {
  const response = await requestFetch("/api/v1/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      question,
      language,
      history: history.slice(-12).map((item) => ({
        role: item.role,
        text: item.text.slice(0, 4000),
      })),
    }),
  });
  if (!response.ok) throw new Error(await errorMessage(response, "Assistant request failed"));
  return response.json() as Promise<AssistantReply>;
}

export async function fetchMarketRates(commodity = "", district = "", quantityKg = 100): Promise<MarketRatesResult> {
  const safeQty = Number.isFinite(quantityKg) && quantityKg > 0 ? quantityKg : 100;
  const query = new URLSearchParams({ limit: "30", quantity_kg: String(safeQty) });
  if (commodity.trim()) query.set("commodity", commodity.trim());
  if (district.trim()) query.set("district", district.trim());
  const response = await requestFetch(`/api/v1/market-rates?${query.toString()}`);
  if (!response.ok) throw new Error(await errorMessage(response, "Market rates request failed"));
  return response.json() as Promise<MarketRatesResult>;
}

export async function fetchWeather(latitude: number, longitude: number) {
  const query = new URLSearchParams({ latitude: String(latitude), longitude: String(longitude) });
  const response = await requestFetch(`/api/v1/weather?${query.toString()}`);
  if (!response.ok) throw new Error(await errorMessage(response, "Weather request failed"));
  return response.json() as Promise<{
    current: Record<string, number | string>;
    today: Record<string, number | string[]>;
    timezone: string;
    source: string;
    source_url: string;
  }>;
}

export type CropDiagnosisResult = {
  accepted?: boolean;
  message: string;
  status: string;
  sources?: string[];
  crop?: string | null;
  possible_issue?: string | null;
  provider?: string;
  model?: string;
};

export async function diagnoseCrop(
  uri: string,
  mimeType = "image/jpeg",
  language: AssistantLanguage = "kn",
  question = "",
  base64Data?: string | null,
): Promise<CropDiagnosisResult> {
  const allowedType = mimeType === "image/png" || mimeType === "image/webp" ? mimeType : "image/jpeg";
  let imageBase64 = base64Data?.trim() || "";

  if (!imageBase64) {
    if (Platform.OS === "web") {
      const fileResponse = await fetch(uri);
      const blob = await fileResponse.blob();
      imageBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const result = typeof reader.result === "string" ? reader.result : "";
          resolve(result.includes(",") ? result.split(",")[1] : result);
        };
        reader.onerror = () => reject(new Error("Could not read selected image."));
        reader.readAsDataURL(blob);
      });
    } else {
      imageBase64 = await new File(uri).base64();
    }
  }

  if (!imageBase64) {
    throw new Error("Could not read image data. Please try another photo.");
  }

  const response = await requestFetch(
    "/api/v1/diagnose-crop-base64",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        image_base64: imageBase64,
        mime_type: allowedType,
        language,
        question: question.trim(),
      }),
    },
    90000,
  );
  if (!response.ok) throw new Error(await errorMessage(response, "Image analysis failed"));
  return response.json() as Promise<CropDiagnosisResult>;
}

export async function transcribeSpeech(
  uri: string,
  language: AssistantLanguage = "kn",
): Promise<{ text: string; language: string }> {
  let audioBase64 = "";
  let filename = "question.m4a";
  let contentType = "audio/mp4";

  if (Platform.OS === "web") {
    const fileResponse = await fetch(uri);
    const blob = await fileResponse.blob();
    const ext = blob.type.includes("webm") ? "webm" : blob.type.includes("ogg") ? "ogg" : "m4a";
    filename = `question.${ext}`;
    contentType = blob.type || (ext === "webm" ? "audio/webm" : ext === "ogg" ? "audio/ogg" : "audio/mp4");
    audioBase64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = typeof reader.result === "string" ? reader.result : "";
        resolve(result.includes(",") ? result.split(",")[1] : result);
      };
      reader.onerror = () => reject(new Error("Could not read voice recording."));
      reader.readAsDataURL(blob);
    });
  } else {
    const lowerUri = uri.toLowerCase();
    const ext = lowerUri.endsWith(".wav")
      ? "wav"
      : lowerUri.endsWith(".3gp")
        ? "3gp"
        : lowerUri.endsWith(".webm")
          ? "webm"
          : "m4a";
    filename = `question.${ext}`;
    contentType =
      ext === "wav"
        ? "audio/wav"
        : ext === "3gp"
          ? "audio/3gpp"
          : ext === "webm"
            ? "audio/webm"
            : "audio/mp4";
    audioBase64 = await new File(uri).base64();
  }

  if (!audioBase64) {
    throw new Error("Could not read voice recording. Please try again.");
  }

  const response = await requestFetch(
    "/api/v1/speech-to-text-base64",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        audio_base64: audioBase64,
        filename,
        content_type: contentType,
        language,
      }),
    },
    60000,
  );
  if (!response.ok) throw new Error(await errorMessage(response, "Speech transcription failed"));
  return response.json() as Promise<{ text: string; language: string }>;
}

export async function synthesizeSpeechAudio(
  text: string,
  language: AssistantLanguage = "kn",
): Promise<ArrayBuffer> {
  const trimmed = text.trim().slice(0, 4000);
  if (!trimmed) {
    throw new Error("Nothing to speak.");
  }
  const response = await requestFetch("/api/v1/text-to-speech", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: trimmed, language }),
  });
  if (!response.ok) throw new Error(await errorMessage(response, "Voice playback failed"));
  return response.arrayBuffer();
}

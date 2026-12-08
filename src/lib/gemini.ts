import { GoogleGenAI } from "@google/genai";

const DEFAULT_MODEL_CANDIDATES = [
  "gemini-3.5-flash-lite",
  "gemini-3.5-flash",
  "gemini-2.5-flash",
];

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && !key.includes("your-gemini-api-key"));
}

export function getGeminiClient(): GoogleGenAI | null {
  if (!isGeminiConfigured()) return null;
  return new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY!.trim() });
}

function stripCodeFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }
  return trimmed;
}

export function parseGeminiError(err: unknown): {
  isRetryableModelError: boolean;
  isTransientOutage: boolean;
  message: string;
} {
  const raw = err instanceof Error ? err.message : String(err);
  let extracted = raw;

  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string } };
    if (parsed?.error?.message) {
      extracted = parsed.error.message;
    }
  } catch {
    // raw wasn't JSON
  }

  const isNotFound = raw.includes("404") || raw.includes("NOT_FOUND");
  const isTransient =
    raw.includes("503") ||
    raw.includes("UNAVAILABLE") ||
    raw.includes("429") ||
    raw.includes("RESOURCE_EXHAUSTED") ||
    raw.toLowerCase().includes("high demand");

  return {
    isRetryableModelError: isNotFound || isTransient,
    isTransientOutage: isTransient,
    message: extracted,
  };
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function generateGeminiJson<T>(
  prompt: string,
  systemInstruction: string
): Promise<T | null> {
  const client = getGeminiClient();
  if (!client) return null;

  const envModel = process.env.GEMINI_MODEL?.trim();
  const candidates = envModel
    ? [envModel, ...DEFAULT_MODEL_CANDIDATES.filter((m) => m !== envModel)]
    : DEFAULT_MODEL_CANDIDATES;

  let lastError: unknown;

  for (let i = 0; i < candidates.length; i++) {
    const model = candidates[i];
    try {
      const response = await client.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          temperature: 0.2,
        },
      });

      const text = response.text;
      if (!text) {
        throw new Error("Gemini returned an empty response.");
      }

      return JSON.parse(stripCodeFences(text)) as T;
    } catch (err) {
      lastError = err;
      const info = parseGeminiError(err);
      if (!info.isRetryableModelError) {
        throw new Error(info.message);
      }
      if (info.isTransientOutage && i < candidates.length - 1) {
        await sleep(300);
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Failed to generate content with Gemini.");
}

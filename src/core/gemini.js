import { CATEGORIES } from "./expenses.js";

export const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";

/**
 * Build the Google AI Studio Gemini REST endpoint URL.
 * @param {string} model
 * @returns {string}
 */
export function buildGeminiEndpoint(model = DEFAULT_GEMINI_MODEL) {
  const safeModel = encodeURIComponent(model.trim() || DEFAULT_GEMINI_MODEL);
  return `https://generativelanguage.googleapis.com/v1beta/models/${safeModel}:generateContent`;
}

/**
 * Extract plain text from a Gemini generateContent JSON response.
 * @param {object} payload
 * @returns {string}
 */
export function extractGeminiText(payload) {
  const parts = payload?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) {
    throw new Error("Unexpected response format from Gemini API.");
  }
  return parts
    .map((part) => (typeof part.text === "string" ? part.text : ""))
    .join("\n")
    .trim();
}

async function callGemini({ apiKey, model, prompt, fetchImpl = fetch }) {
  const trimmedKey = String(apiKey ?? "").trim();
  if (!trimmedKey) {
    throw new Error("Add your Google AI Studio Gemini API key in AI Settings first.");
  }

  const response = await fetchImpl(buildGeminiEndpoint(model), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": trimmedKey,
    },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 512,
      },
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = data?.error?.message || `Gemini API request failed (${response.status})`;
    throw new Error(message);
  }

  return extractGeminiText(data);
}

/**
 * Ask Gemini (Google AI Studio) to classify an expense into one of CATEGORIES.
 * @param {{apiKey: string, model?: string, title: string, notes?: string, fetchImpl?: typeof fetch}} opts
 * @returns {Promise<string>}
 */
export async function suggestExpenseCategory({ apiKey, model, title, notes = "", fetchImpl }) {
  const prompt = [
    "Classify the following personal expense into exactly ONE category from this list:",
    CATEGORIES.join(", "),
    "",
    `Title: ${title}`,
    `Notes: ${notes || "None"}`,
    "",
    "Reply with ONLY the exact category name from the list above.",
  ].join("\n");

  const raw = await callGemini({ apiKey, model, prompt, fetchImpl });
  const matched = CATEGORIES.find((cat) => raw.toLowerCase().includes(cat.toLowerCase()));
  return matched || "Other";
}

/**
 * Ask Gemini (Google AI Studio) for concise budgeting insights on current expenses.
 * @param {{apiKey: string, model?: string, expenses: Array, fetchImpl?: typeof fetch}} opts
 * @returns {Promise<string>}
 */
export async function generateSpendingInsights({ apiKey, model, expenses, fetchImpl }) {
  if (!expenses.length) {
    throw new Error("Add at least one expense before requesting AI insights.");
  }

  const compact = expenses.slice(0, 40).map((e) => ({
    date: e.date,
    title: e.title,
    category: e.category,
    amount: e.amount,
  }));

  const prompt = [
    "You are a practical personal finance assistant.",
    "Analyze these expenses and provide 3 concise, actionable bullet points (total spending pattern, biggest category, and one savings suggestion).",
    "Keep the response plain text under 120 words.",
    "",
    JSON.stringify(compact),
  ].join("\n");

  return callGemini({ apiKey, model, prompt, fetchImpl });
}

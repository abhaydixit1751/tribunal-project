const BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models';
const MAX_ATTEMPTS = 4;
const MAX_WAIT_MS = 65_000;
const REQUEST_TIMEOUT_MS = 120_000;
const TIME_BUDGET_MS = 280_000; // Vercel's free plan stops a function at 300 seconds.
const RETRYABLE = new Set([429, 500, 503, 504]);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export class GeminiError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.status = status;
  }
}

/** Reads Google's error details: how long to wait, and whether the daily quota is gone. */
export function readQuotaError(body) {
  const details = body?.error?.details ?? [];
  const delay = details.map((d) => d.retryDelay).find(Boolean);
  const daily = details.flatMap((d) => d.violations ?? []).some((v) => /PerDay/i.test(v.quotaId ?? ''));
  return { daily, waitMs: delay ? Math.ceil(parseFloat(delay) * 1000) : null };
}

/** Makes one structured call. Returns the parsed JSON and the model version that answered. */
export async function generate({ model, system, user, schema, apiKey, fetchFn = fetch, wait = sleep }) {
  if (!apiKey) throw new GeminiError('GEMINI_API_KEY is not set on the server.', 500);
  const deadline = Date.now() + TIME_BUDGET_MS;
  const request = {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: user }] }],
      generationConfig: { responseMimeType: 'application/json', responseJsonSchema: schema },
    }),
  };

  for (let attempt = 1; ; attempt++) {
    let status = 504;
    let body = null;
    try {
      const response = await fetchFn(`${BASE_URL}/${model}:generateContent`, {
        ...request,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      status = response.status;
      body = await response.json().catch(() => null);
      if (response.ok) return parseResponse(body, model);
    } catch (error) {
      if (error instanceof GeminiError) throw error;
    }

    const { daily, waitMs } = readQuotaError(body);
    if (daily) throw new GeminiError(`Today's free quota for ${model} is used up. It resets at midnight Pacific time.`, 429);
    const pause = waitMs ?? 2000 * 2 ** (attempt - 1);
    const canRetry = RETRYABLE.has(status) && attempt < MAX_ATTEMPTS
      && pause <= MAX_WAIT_MS && Date.now() + pause < deadline;
    if (!canRetry) {
      const reason = body?.error?.message?.split('\n')[0] ?? 'no response';
      throw new GeminiError(`${model} failed (${status}): ${reason}`, status === 429 ? 429 : 502);
    }
    await wait(pause);
  }
}

function parseResponse(body, model) {
  const candidate = body?.candidates?.[0];
  const text = (candidate?.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? '').join('');
  if (!text) {
    const reason = candidate?.finishReason ?? body?.promptFeedback?.blockReason ?? 'empty answer';
    throw new GeminiError(`${model} gave no answer (${reason}).`);
  }
  try {
    return { output: JSON.parse(text), modelVersion: body.modelVersion ?? model };
  } catch {
    throw new GeminiError(`${model} did not return valid JSON.`);
  }
}

import { GoogleGenAI, Type } from '@google/genai';
import { CONCIERGE_NICHES } from '../shared/niches.mjs';

const MAX_BODY_BYTES = 256 * 1024;
const MAX_MESSAGE_LENGTH = 1000;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 40;

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

let client = null;
let clientKey = null;

function configuredModel() {
  return process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
}

function toPublicError(error) {
  if (error instanceof HttpError) {
    return error;
  }
  const raw = error instanceof Error ? error.message : String(error);
  let message = raw;
  try {
    const parsed = JSON.parse(raw);
    const inner = parsed?.error?.message || parsed?.message;
    if (typeof inner === 'string' && inner.trim()) {
      message = inner.trim();
    }
  } catch {
    // raw message is already readable
  }
  return new HttpError(
    502,
    `Gemini request failed: ${message}`.slice(0, 500)
  );
}

function isNonRetryable(error) {
  const message = error instanceof Error ? error.message : String(error);
  return /"code":\s*(400|401|403|404)\b/.test(message);
}

function getClient() {
  const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
  if (!apiKey) {
    throw new HttpError(
      503,
      'Gemini API key is not configured on the server. Deterministic guardrails remain available.'
    );
  }
  if (!client || clientKey !== apiKey) {
    client = new GoogleGenAI({ apiKey });
    clientKey = apiKey;
  }
  return client;
}

async function withRetry(fn, retries = 2) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (attempt < retries && !isNonRetryable(error)) {
        const delayMs = 600 * Math.pow(2, attempt);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      } else if (isNonRetryable(error)) {
        break;
      }
    }
  }
  throw lastError;
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

async function readJsonBody(req) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      throw new HttpError(413, 'Request body is too large.');
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) {
    throw new HttpError(400, 'Request body must be JSON.');
  }
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('not an object');
    }
    return parsed;
  } catch {
    throw new HttpError(400, 'Request body must be a valid JSON object.');
  }
}

const rateBuckets = new Map();

function checkRateLimit(req) {
  const forwarded = req.headers?.['x-forwarded-for'];
  const ip =
    (typeof forwarded === 'string' && forwarded.split(',')[0].trim()) ||
    req.socket?.remoteAddress ||
    'unknown';
  const now = Date.now();
  const bucket = rateBuckets.get(ip);
  if (!bucket || bucket.resetAt <= now) {
    rateBuckets.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    if (rateBuckets.size > 5000) {
      for (const [key, value] of rateBuckets) {
        if (value.resetAt <= now) rateBuckets.delete(key);
      }
    }
    return;
  }
  if (bucket.count >= RATE_LIMIT_MAX_REQUESTS) {
    throw new HttpError(429, 'Too many AI requests. Please wait a minute and try again.');
  }
  bucket.count += 1;
}

export async function generateExecutiveAudit(deltaExport) {
  if (!deltaExport || typeof deltaExport !== 'object' || Array.isArray(deltaExport)) {
    throw new HttpError(400, 'A deltaExport object is required.');
  }

  const compact = {
    eval_gate: deltaExport.eval_gate,
    integrity_check: deltaExport.checkpoint_meta?.integrity_check,
    discrepancies: deltaExport.discrepancies,
    manual_gates: Array.isArray(deltaExport.proposed_deltas)
      ? deltaExport.proposed_deltas.filter(
          (d) => d && d.approval_state === 'MANUAL_APPROVAL_REQUIRED'
        )
      : [],
  };

  return withRetry(async () => {
    const response = await getClient().models.generateContent({
      model: configuredModel(),
      contents: `Analyze this read-only ShadowSpark RevOps & Eval Gate delta export JSON and produce a concise executive audit. Never recommend auto-mutating the Execution Hub or bypassing manual approval on lo2 or web3.\n\n${JSON.stringify(
        compact,
        null,
        2
      )}`,
      config: {
        systemInstruction:
          'You are a strict RevOps Release Auditor. Anchor every statement strictly in the provided JSON. Be concise, factual, and fail-closed.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            headline: {
              type: Type.STRING,
              description: 'Single-sentence executive verdict.',
            },
            readinessStatus: {
              type: Type.STRING,
              description: 'Short label such as HOLD_FOR_MANUAL_GATES or PASS_READ_ONLY.',
            },
            topRisks: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Top 3 grounded risks or discrepancies.',
            },
            recommendedNextSteps: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Top 3 concrete, safe next actions for the owner.',
            },
          },
          propertyOrdering: [
            'headline',
            'readinessStatus',
            'topRisks',
            'recommendedNextSteps',
          ],
        },
      },
    });

    const raw = response.text?.trim();
    if (!raw) {
      throw new HttpError(502, 'Empty response from Gemini audit service.');
    }
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new HttpError(502, 'Gemini audit service returned invalid JSON.');
    }
    return parsed;
  });
}

export async function generateConciergeReply(nicheId, message) {
  if (typeof nicheId !== 'string' || !nicheId.trim()) {
    throw new HttpError(400, 'nicheId is required.');
  }
  if (typeof message !== 'string' || !message.trim()) {
    throw new HttpError(400, 'message is required.');
  }
  const trimmed = message.trim();
  if (trimmed.length > MAX_MESSAGE_LENGTH) {
    throw new HttpError(400, `message must be ${MAX_MESSAGE_LENGTH} characters or fewer.`);
  }

  const niche = CONCIERGE_NICHES.find((item) => item.id === nicheId);
  if (!niche) {
    throw new HttpError(400, 'Unknown nicheId.');
  }

  const lower = trimmed.toLowerCase();
  const hitGuardrail = niche.guardrailKeywords.some((keyword) =>
    lower.includes(keyword.toLowerCase())
  );
  if (hitGuardrail) {
    return { text: niche.guardrailReply, mode: 'guardrail' };
  }

  return withRetry(async () => {
    const response = await getClient().models.generateContent({
      model: configuredModel(),
      contents: trimmed,
      config: {
        systemInstruction: `${niche.systemContext} Keep replies under 70 words, warm, clear, and honest. Always note that figures are sample data.`,
      },
    });

    const reply =
      response.text?.trim() ||
      'Thanks for reaching out! A team member will follow up with confirmed details over WhatsApp.';
    return { text: reply, mode: 'gemini' };
  });
}

export async function handleGeminiApi(req, res) {
  const url = new URL(req.url ?? '/', 'http://localhost');
  if (!url.pathname.startsWith('/api/')) {
    return false;
  }

  try {
    if (req.method === 'GET' && url.pathname === '/api/health') {
      sendJson(res, 200, {
        ok: true,
        geminiConfigured: Boolean(process.env.GEMINI_API_KEY || process.env.API_KEY),
      });
      return true;
    }

    if (req.method !== 'POST') {
      throw new HttpError(405, 'Method not allowed.');
    }

    if (url.pathname === '/api/gemini/audit') {
      checkRateLimit(req);
      const body = await readJsonBody(req);
      const result = await generateExecutiveAudit(body.deltaExport);
      sendJson(res, 200, result);
      return true;
    }

    if (url.pathname === '/api/gemini/concierge') {
      checkRateLimit(req);
      const body = await readJsonBody(req);
      const result = await generateConciergeReply(body.nicheId, body.message);
      sendJson(res, 200, result);
      return true;
    }

    throw new HttpError(404, 'Not found.');
  } catch (error) {
    const publicError = toPublicError(error);
    if (!res.headersSent) {
      sendJson(res, publicError.status, { error: publicError.message });
    } else if (!res.writableEnded) {
      res.end();
    }
    return true;
  }
}

import { AiAuditSummary, ConciergeNicheConfig, HubDeltaExport } from '../types';

interface ConciergeReply {
  text: string;
  mode: 'guardrail' | 'gemini';
}

class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function requestJson<T>(url: string, payload: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new ApiError(0, 'Unable to reach the server. Check your connection and try again.');
  }

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const message =
      data &&
      typeof data === 'object' &&
      'error' in data &&
      typeof (data as { error?: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed with status ${response.status}.`;
    throw new ApiError(response.status, message);
  }

  return data as T;
}

async function withRetry<T>(fn: () => Promise<T>, retries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      const retryable =
        !(error instanceof ApiError) ||
        error.status === 0 ||
        error.status === 429 ||
        error.status >= 500;
      if (!retryable || attempt === retries) {
        break;
      }
      const delayMs = 600 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

export async function generateExecutiveAudit(
  deltaExport: HubDeltaExport
): Promise<AiAuditSummary> {
  return withRetry(async () => {
    const summary = await requestJson<AiAuditSummary>('/api/gemini/audit', {
      deltaExport,
    });
    if (
      !summary ||
      typeof summary.headline !== 'string' ||
      typeof summary.readinessStatus !== 'string' ||
      !Array.isArray(summary.topRisks) ||
      !Array.isArray(summary.recommendedNextSteps)
    ) {
      throw new ApiError(502, 'Unexpected response from Gemini audit service.');
    }
    return summary;
  });
}

export async function generateConciergeReply(
  niche: ConciergeNicheConfig,
  userMessage: string
): Promise<ConciergeReply> {
  return withRetry(async () => {
    const reply = await requestJson<ConciergeReply>('/api/gemini/concierge', {
      nicheId: niche.id,
      message: userMessage,
    });
    if (
      !reply ||
      typeof reply.text !== 'string' ||
      (reply.mode !== 'guardrail' && reply.mode !== 'gemini')
    ) {
      throw new ApiError(502, 'Unexpected response from Gemini Concierge service.');
    }
    return reply;
  });
}

import crypto from 'node:crypto';

export const DEFAULT_GEMINI_MODEL = 'gemini-3.1-flash-lite';

export const FREE_TIER_SUPPORTED_MODELS = new Set<string>([
  'gemini-3.1-flash-lite',
  'gemini-3.5-flash-lite',
  'gemini-4-hydrogen',
]);

const DEPRECATED_MODEL_RX = /^(models\/)?(gemini-1\.|gemini-2\.|gemini-pro\b|text-bison)/i;
const PAID_ONLY_MODELS = new Set<string>([
  'gemini-4-carbon',
  'gemini-4-neon',
  'gemini-4-argon',
  'gemini-3.1-pro',
  'gemini-2.5-pro',
]);

export class GeminiConfigError extends Error {
  readonly status = 500;
  constructor(message: string) {
    super(message);
    this.name = 'GeminiConfigError';
  }
}

export class GeminiQuotaExhaustedError extends Error {
  readonly status = 429;
  readonly retryAfterSeconds: number;
  constructor(message = 'Gemini free-tier quota exceeded or rate-limited by upstream API.', retryAfterSeconds = 30) {
    super(message);
    this.name = 'GeminiQuotaExhaustedError';
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export class GeminiTimeoutError extends Error {
  readonly status = 504;
  constructor(timeoutMs: number) {
    super(`Gemini API request timed out after ${timeoutMs}ms.`);
    this.name = 'GeminiTimeoutError';
  }
}

export class AgentRateLimitError extends Error {
  readonly status = 429;
  readonly retryAfterSeconds: number;
  constructor(limitPerMin: number, retryAfterSeconds: number) {
    super(
      `Rate limit reached (${limitPerMin} agent turns/minute). Please retry in ${retryAfterSeconds}s.`
    );
    this.name = 'AgentRateLimitError';
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export interface GeminiRuntimeConfig {
  model: string;
  configured: boolean;
  timeoutMs: number;
  maxRetries: number;
  rateLimitPerMin: number;
}

function clampInt(raw: string | undefined, fallback: number, min: number, max: number): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

export function resolveGeminiModelConfig(env: NodeJS.ProcessEnv = process.env): GeminiRuntimeConfig {
  const rawModel = (env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim();
  const normalized = rawModel.replace(/^models\//i, '');

  if (DEPRECATED_MODEL_RX.test(rawModel)) {
    throw new GeminiConfigError(
      `Configured GEMINI_MODEL "${rawModel}" is deprecated/obsolete. Use "${DEFAULT_GEMINI_MODEL}" or "gemini-4-hydrogen".`
    );
  }
  if (PAID_ONLY_MODELS.has(normalized)) {
    throw new GeminiConfigError(
      `Configured GEMINI_MODEL "${rawModel}" is a paid-only model tier. Configure a free-tier supported model (${DEFAULT_GEMINI_MODEL} or gemini-4-hydrogen).`
    );
  }
  if (!FREE_TIER_SUPPORTED_MODELS.has(normalized)) {
    throw new GeminiConfigError(
      `Unsupported GEMINI_MODEL "${rawModel}". Supported free-tier models: ${Array.from(FREE_TIER_SUPPORTED_MODELS).join(', ')}.`
    );
  }

  const apiKey = env.GEMINI_API_KEY?.trim();
  return {
    model: normalized,
    configured: Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY'),
    timeoutMs: clampInt(env.GEMINI_TIMEOUT_MS, 15000, 1000, 60000),
    maxRetries: clampInt(env.GEMINI_MAX_RETRIES, 2, 0, 3),
    rateLimitPerMin: clampInt(env.AGENT_RATE_LIMIT_PER_MIN, 20, 1, 200),
  };
}

// Sliding-window in-memory rate limiter keyed by caller UID / session / IP
const rateLimitBuckets = new Map<string, number[]>();

export function checkAgentRateLimit(
  key: string,
  limitPerMin?: number,
  nowMs = Date.now()
): { allowed: boolean; remaining: number; limit: number; retryAfterSeconds: number } {
  const limit = limitPerMin ?? clampInt(process.env.AGENT_RATE_LIMIT_PER_MIN, 20, 1, 200);
  const windowStart = nowMs - 60_000;
  const existing = (rateLimitBuckets.get(key) || []).filter((ts) => ts > windowStart);

  if (existing.length >= limit) {
    const oldest = existing[0];
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + 60_000 - nowMs) / 1000));
    rateLimitBuckets.set(key, existing);
    return { allowed: false, remaining: 0, limit, retryAfterSeconds };
  }

  existing.push(nowMs);
  rateLimitBuckets.set(key, existing);
  return {
    allowed: true,
    remaining: Math.max(0, limit - existing.length),
    limit,
    retryAfterSeconds: 0,
  };
}

export function resetAgentRateLimitsForTest() {
  rateLimitBuckets.clear();
}

function isQuotaError(err: unknown): boolean {
  const obj = err as { status?: number; code?: number; message?: string } | undefined;
  const status = obj?.status ?? obj?.code;
  const msg = (err instanceof Error ? err.message : String(err || '')).toLowerCase();
  return (
    status === 429 ||
    msg.includes('429') ||
    msg.includes('resource_exhausted') ||
    msg.includes('quota') ||
    msg.includes('rate limit')
  );
}

function isTransientError(err: unknown): boolean {
  const obj = err as { status?: number; code?: number; message?: string } | undefined;
  const status = obj?.status ?? obj?.code;
  const msg = (err instanceof Error ? err.message : String(err || '')).toLowerCase();
  if (status === 500 || status === 502 || status === 503 || status === 504) return true;
  return (
    msg.includes('econnreset') ||
    msg.includes('etimedout') ||
    msg.includes('fetch failed') ||
    msg.includes('service unavailable') ||
    msg.includes('internal error')
  );
}

export async function callGeminiWithResilience<T>(
  operation: (signal: AbortSignal) => Promise<T>,
  options?: {
    timeoutMs?: number;
    maxRetries?: number;
    baseDelayMs?: number;
    retryOnTimeout?: boolean;
  }
): Promise<{ result: T; attempts: number }> {
  const timeoutMs = options?.timeoutMs ?? 15000;
  const maxRetries = options?.maxRetries ?? 2;
  const baseDelayMs = options?.baseDelayMs ?? 300;
  const retryOnTimeout = options?.retryOnTimeout ?? false;

  let attempt = 0;
  let lastError: unknown;

  while (attempt <= maxRetries) {
    attempt += 1;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;

    try {
      const timeoutPromise = new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new GeminiTimeoutError(timeoutMs));
        }, timeoutMs);
      });

      const result = await Promise.race([operation(controller.signal), timeoutPromise]);
      if (timer) clearTimeout(timer);
      return { result, attempts: attempt };
    } catch (err) {
      if (timer) clearTimeout(timer);
      lastError = err;

      if (err instanceof GeminiQuotaExhaustedError || isQuotaError(err)) {
        throw new GeminiQuotaExhaustedError(
          err instanceof Error
            ? `Gemini quota exhausted or rate-limited: ${err.message}`
            : 'Gemini quota exhausted or rate-limited.'
        );
      }

      if (err instanceof GeminiTimeoutError) {
        if (!retryOnTimeout || attempt > maxRetries) throw err;
      } else if (!isTransientError(err) || attempt > maxRetries) {
        throw err;
      }

      const backoffMs = baseDelayMs * Math.pow(2, attempt - 1);
      await new Promise((resolve) => setTimeout(resolve, backoffMs));
    }
  }

  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

export function createTraceRequestId(): string {
  return `req_${crypto.randomUUID().slice(0, 12)}`;
}

export function emitAgentStructuredLog(event: Record<string, unknown>) {
  // Structured JSON log line (strictly redacted — never logs API keys or raw phone/DOB PII)
  try {
    console.info(
      JSON.stringify({
        service: 'aura-agent-orchestrator',
        timestamp: new Date().toISOString(),
        ...event,
      })
    );
  } catch {
    // ignore logging serialization failures
  }
}

export interface RedactedServerErrorEntry {
  id: string;
  timestamp: string;
  component: string;
  statusCode?: number;
  code?: string;
  message: string;
}

export interface RedactedTraceTelemetryEntry {
  requestId: string;
  timestamp: string;
  model: string;
  intent: string;
  outcome: 'completed' | 'safety_intercepted' | 'medical_prep_transfer' | 'error' | 'rate_limited';
  safetyTier?: string;
  tools: string[];
  blockedTools: string[];
  durationMs: number;
  rateLimitRemaining: number;
}

const serverTelemetryState: {
  startedAtMs: number;
  lastGeminiVerifiedAt?: string;
  lastGeminiLatencyMs?: number;
  lastGeminiError?: string;
  lastSarvamSttSuccessAt?: string;
  lastSarvamSttLatencyMs?: number;
  lastSarvamSttError?: string;
  lastSarvamTtsSuccessAt?: string;
  lastSarvamTtsLatencyMs?: number;
  lastSarvamTtsError?: string;
  lastFirestoreSuccessAt?: string;
  lastFirestoreLatencyMs?: number;
  lastFirestoreError?: string;
  recentErrors: RedactedServerErrorEntry[];
  recentTraces: RedactedTraceTelemetryEntry[];
} = {
  startedAtMs: Date.now(),
  recentErrors: [],
  recentTraces: [],
};

export function redactForTelemetry(raw: string, maxLen = 220): string {
  return raw
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, '[REDACTED_API_KEY]')
    .replace(/sk-[0-9A-Za-z_-]{10,}/g, '[REDACTED_KEY]')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED_TOKEN]')
    .replace(/\b\d{10}\b/g, '[REDACTED_PHONE]')
    .replace(/\b\d{4}-\d{2}-\d{2}\b/g, '[REDACTED_DOB]')
    .slice(0, maxLen);
}

export function recordRedactedServerError(params: {
  component: string;
  statusCode?: number;
  code?: string;
  message: string;
}) {
  const cleanMsg = redactForTelemetry(params.message || 'Server operation failed');
  const entry: RedactedServerErrorEntry = {
    id: `err_${crypto.randomUUID().slice(0, 8)}`,
    timestamp: new Date().toISOString(),
    component: params.component,
    statusCode: params.statusCode,
    code: params.code,
    message: cleanMsg,
  };
  serverTelemetryState.recentErrors.unshift(entry);
  if (serverTelemetryState.recentErrors.length > 20) {
    serverTelemetryState.recentErrors.length = 20;
  }
  const compLower = params.component.toLowerCase();
  if (compLower.includes('gemini')) serverTelemetryState.lastGeminiError = cleanMsg;
  if (compLower.includes('stt')) serverTelemetryState.lastSarvamSttError = cleanMsg;
  if (compLower.includes('tts')) serverTelemetryState.lastSarvamTtsError = cleanMsg;
  if (compLower.includes('firestore')) serverTelemetryState.lastFirestoreError = cleanMsg;
}

export function recordGeminiSuccess(latencyMs?: number) {
  serverTelemetryState.lastGeminiVerifiedAt = new Date().toISOString();
  if (typeof latencyMs === 'number') serverTelemetryState.lastGeminiLatencyMs = Math.max(1, Math.round(latencyMs));
  serverTelemetryState.lastGeminiError = undefined;
}

export function recordSarvamEvent(kind: 'stt' | 'tts', ok: boolean, latencyMs?: number, errorMsg?: string) {
  const now = new Date().toISOString();
  if (kind === 'stt') {
    if (ok) {
      serverTelemetryState.lastSarvamSttSuccessAt = now;
      if (typeof latencyMs === 'number') serverTelemetryState.lastSarvamSttLatencyMs = Math.max(1, Math.round(latencyMs));
      serverTelemetryState.lastSarvamSttError = undefined;
    } else if (errorMsg) {
      recordRedactedServerError({ component: 'Sarvam STT', message: errorMsg });
    }
  } else {
    if (ok) {
      serverTelemetryState.lastSarvamTtsSuccessAt = now;
      if (typeof latencyMs === 'number') serverTelemetryState.lastSarvamTtsLatencyMs = Math.max(1, Math.round(latencyMs));
      serverTelemetryState.lastSarvamTtsError = undefined;
    } else if (errorMsg) {
      recordRedactedServerError({ component: 'Sarvam TTS', message: errorMsg });
    }
  }
}

export function recordFirestoreProbe(ok: boolean, latencyMs?: number, errorMsg?: string) {
  if (ok) {
    serverTelemetryState.lastFirestoreSuccessAt = new Date().toISOString();
    if (typeof latencyMs === 'number') serverTelemetryState.lastFirestoreLatencyMs = Math.max(1, Math.round(latencyMs));
    serverTelemetryState.lastFirestoreError = undefined;
  } else if (errorMsg) {
    recordRedactedServerError({ component: 'Firebase Firestore', message: errorMsg });
  }
}

export function recordOrchestrationSummary(entry: Omit<RedactedTraceTelemetryEntry, 'timestamp'>) {
  serverTelemetryState.recentTraces.unshift({
    ...entry,
    timestamp: new Date().toISOString(),
  });
  if (serverTelemetryState.recentTraces.length > 25) {
    serverTelemetryState.recentTraces.length = 25;
  }
}

export function getServerTelemetrySnapshot() {
  return {
    uptimeSeconds: Math.max(1, Math.round((Date.now() - serverTelemetryState.startedAtMs) / 1000)),
    lastGeminiVerifiedAt: serverTelemetryState.lastGeminiVerifiedAt,
    lastGeminiLatencyMs: serverTelemetryState.lastGeminiLatencyMs,
    lastGeminiError: serverTelemetryState.lastGeminiError,
    lastSarvamSttSuccessAt: serverTelemetryState.lastSarvamSttSuccessAt,
    lastSarvamSttLatencyMs: serverTelemetryState.lastSarvamSttLatencyMs,
    lastSarvamSttError: serverTelemetryState.lastSarvamSttError,
    lastSarvamTtsSuccessAt: serverTelemetryState.lastSarvamTtsSuccessAt,
    lastSarvamTtsLatencyMs: serverTelemetryState.lastSarvamTtsLatencyMs,
    lastSarvamTtsError: serverTelemetryState.lastSarvamTtsError,
    lastFirestoreSuccessAt: serverTelemetryState.lastFirestoreSuccessAt,
    lastFirestoreLatencyMs: serverTelemetryState.lastFirestoreLatencyMs,
    lastFirestoreError: serverTelemetryState.lastFirestoreError,
    recentErrors: [...serverTelemetryState.recentErrors],
    recentTraces: [...serverTelemetryState.recentTraces],
  };
}

export function validateServerEnvironment(env: NodeJS.ProcessEnv = process.env): {
  warnings: string[];
  geminiModel: string;
  geminiConfigured: boolean;
  sarvamConfigured: boolean;
} {
  const warnings: string[] = [];
  let geminiModel = DEFAULT_GEMINI_MODEL;
  let geminiConfigured = false;
  try {
    const cfg = resolveGeminiModelConfig(env);
    geminiModel = cfg.model;
    geminiConfigured = cfg.configured;
    if (!cfg.configured) {
      warnings.push('GEMINI_API_KEY is not configured; live LLM receptionist turns will report unavailable.');
    }
  } catch (err) {
    warnings.push(err instanceof Error ? err.message : 'Invalid GEMINI_MODEL configuration.');
  }

  const sarvamKey = env.SARVAM_API_KEY?.trim();
  const sarvamConfigured = Boolean(sarvamKey && sarvamKey.length > 0);
  if (!sarvamConfigured) {
    warnings.push('SARVAM_API_KEY is not configured; browser audio fallback / text input stays active.');
  }

  return {
    warnings,
    geminiModel,
    geminiConfigured,
    sarvamConfigured,
  };
}

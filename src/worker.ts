import { BLOG_CACHE, DEDICATED_TEAM_GUIDE_PATH, escapeText, serveArticleBlog } from './articleBlog';
import { createArticleStore } from './articleStore';
import { BLOG_POSTS } from '../constants/blogPosts';

const existingBlogPaths = new Set(BLOG_POSTS.map(post => `/blog/${encodeURIComponent(post.slug ?? post.id)}`));

import { buildChatInstructions } from './chat-instructions';
import {
  assessSubmission,
  defangLinks,
  isHoneypotTripped,
  plainSubjectPart,
  submissionWarningHtml,
  turnstileErrorMessage,
  verifyTurnstile,
  type SubmissionAssessment,
} from './formSafety';

export interface Env {
  ANTHROPIC_API_KEY: string;
  // TODO: Set RESEND_API_KEY in Cloudflare Workers secrets (wrangler secret put RESEND_API_KEY)
  RESEND_API_KEY?: string;
  CRM_WEBHOOK_URL?: string;
  CRM_WEBHOOK_SIGNING_SECRET?: string;
  ADMIN_API_TOKEN?: string;
  // Key rotation support: versioned API tokens for graceful key migration
  ADMIN_API_TOKEN_PREV?: string;    // Previous token version (deprecated but accepted)
  ADMIN_API_TOKEN_VERSION?: string; // Current key version (e.g., "v1", "v2")
  // Security alerting: webhooks for critical events
  SECURITY_ALERT_WEBHOOK_URL?: string; // Slack/Discord webhook for security events
  SECURITY_ALERT_THRESHOLD_FAILED_AUTH?: string; // Failed auth attempts threshold (default: 10/min)
  HEALTH_CHECK_WEBHOOK_URL?: string; // Health check webhook (daily or on failure)
  ANALYTICS_KV?: KVNamespace;
  ASSETS?: Fetcher; // optional so missing binding won't crash
  // Meta Conversions API (wrangler secret put META_CAPI_TOKEN). Leads are only
  // sent server-side when this is set and the visitor gave marketing consent.
  META_CAPI_TOKEN?: string;
  // Optional: Events Manager > Test events code, to verify CAPI before launch.
  META_CAPI_TEST_EVENT_CODE?: string;
  // Cloudflare Turnstile secret (wrangler secret put TURNSTILE_SECRET_KEY).
  // While unset, the bot check is skipped with a warning so forms keep working.
  TURNSTILE_SECRET_KEY?: string;
}

import { negotiateMarkdown } from './markdown';

const ANTHROPIC_API_BASE = 'https://api.anthropic.com/v1/messages';
const ANTHROPIC_VERSION = '2023-06-01';
const ANTHROPIC_DEFAULT_MODEL = 'claude-haiku-4-5-20251001';
const ANTHROPIC_DEFAULT_MAX_TOKENS = 1024;

// Restrict CORS to the production origin only.
const ALLOWED_ORIGIN = 'https://www.trivianedge.com';

function makeCorsHeaders(requestOrigin: string | null): Record<string, string> {
  // Allow the canonical production origin and the Vite development origin.
  const origin =
    requestOrigin === ALLOWED_ORIGIN || requestOrigin === 'http://localhost:5173'
      ? (requestOrigin as string)
      : ALLOWED_ORIGIN;
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Admin-Token',
    'Vary': 'Origin',
    ...BASE_SECURITY_HEADERS,
  };
}

// ---------------------------------------------------------------------------
// Advanced rate limiter with endpoint-specific limits (per Cloudflare Worker isolate).
// Tiered rate limiting based on endpoint sensitivity:
// - Strict (5 req/min): Chat, Generate, Venture Submit (high resource cost)
// - Standard (20 req/min): Inquiry, Early Access, Analytics (normal endpoints)
// - Permissive (100 req/min): Health, other monitoring endpoints
//
// NOTE: In-memory map resets on Worker isolate recycle. For persistent limiting
// across isolates, use Cloudflare Durable Objects or Workers KV.
// ---------------------------------------------------------------------------

const RATE_LIMIT_WINDOW_MS = 60_000; // 1 minute
const RATE_LIMIT_KV_PREFIX = 'rate_limit';
const RATE_LIMIT_KV_TTL_SECONDS = Math.ceil(RATE_LIMIT_WINDOW_MS / 1000) + 60;

// Endpoint-specific rate limits per IP. Forms that email Kevin get a long
// window (5 per 10 minutes) so a bot can't flood the inbox.
type RateLimit = { limit: number; windowMs: number };
const FORM_WINDOW_MS = 10 * 60_000; // 10 minutes
const ENDPOINT_RATE_LIMITS: Record<string, RateLimit> = {
  '/api/chat': { limit: 5, windowMs: RATE_LIMIT_WINDOW_MS },               // High resource cost (LLM inference)
  '/api/generate': { limit: 5, windowMs: RATE_LIMIT_WINDOW_MS },           // High resource cost (LLM inference)
  '/api/venture/submit': { limit: 5, windowMs: FORM_WINDOW_MS },           // Emails Kevin + CRM webhook
  '/api/inquiry': { limit: 5, windowMs: FORM_WINDOW_MS },                  // Emails Kevin
  '/api/early-access': { limit: 5, windowMs: FORM_WINDOW_MS },             // Emails Kevin
  '/api/analytics/events': { limit: 20, windowMs: RATE_LIMIT_WINDOW_MS },  // Standard: telemetry
  '/api/admin/venture-stats': { limit: 10, windowMs: RATE_LIMIT_WINDOW_MS }, // Admin endpoint: moderate
  'default': { limit: 20, windowMs: RATE_LIMIT_WINDOW_MS },                // Catch-all for new endpoints
};

const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_MEMORY_MAX_KEYS = 5000;
const textEncoder = new TextEncoder();

function getEndpointLimit(pathname: string): RateLimit {
  return ENDPOINT_RATE_LIMITS[pathname] ?? ENDPOINT_RATE_LIMITS['default'];
}

function isRateLimitedInMemory(key: string, { limit, windowMs }: RateLimit): boolean {
  const now = Date.now();
  if (rateLimitMap.size > RATE_LIMIT_MEMORY_MAX_KEYS) {
    for (const [k, v] of rateLimitMap) if (now >= v.resetAt) rateLimitMap.delete(k);
  }
  const entry = rateLimitMap.get(key);
  if (!entry || now >= entry.resetAt) {
    rateLimitMap.set(key, { count: 1, resetAt: now + windowMs });
    return false;
  }
  entry.count += 1;
  return entry.count > limit;
}

function anonymizeIp(ip: string): string {
  if (!ip || ip === 'unknown') return 'unknown';
  if (ip.includes('.')) {
    const parts = ip.split('.');
    if (parts.length === 4) {
      return `${parts[0]}.${parts[1]}.${parts[2]}.0`;
    }
  }
  if (ip.includes(':')) {
    const parts = ip.split(':').filter(Boolean);
    if (parts.length > 0) {
      return `${parts.slice(0, 4).join(':')}::`;
    }
  }
  return 'unknown';
}

async function hashIdentifier(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', textEncoder.encode(value));
  return toHex(digest).slice(0, 32);
}

async function isRateLimited(ip: string, pathname: string, env: Env): Promise<boolean> {
  const rule = getEndpointLimit(pathname);

  if (env.ANALYTICS_KV) {
    const bucket = Math.floor(Date.now() / rule.windowMs);
    const hashedIp = await hashIdentifier(ip || 'unknown');
    // Include endpoint in key for per-endpoint limiting
    const key = `${RATE_LIMIT_KV_PREFIX}:${bucket}:${pathname}:${hashedIp}`;
    const currentRaw = await env.ANALYTICS_KV.get(key);
    const current = currentRaw ? Number.parseInt(currentRaw, 10) : 0;
    const next = Number.isFinite(current) ? current + 1 : 1;
    await env.ANALYTICS_KV.put(key, String(next), {
      expirationTtl: Math.max(RATE_LIMIT_KV_TTL_SECONDS, Math.ceil(rule.windowMs / 1000) + 60),
    });
    return next > rule.limit;
  }

  const memKey = `${pathname}:${ip}`;
  return isRateLimitedInMemory(memKey, rule);
}

async function parseJsonBody<T>(request: Request): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  try {
    const data = await request.json<T>();
    if (typeof data !== 'object' || data === null || Array.isArray(data)) {
      return { ok: false, error: 'Expected a JSON object.' };
    }
    return { ok: true, data };
  } catch {
    return { ok: false, error: 'Invalid JSON payload.' };
  }
}

// ---------------------------------------------------------------------------
// CSRF Token Validation with Rotation
// Validates CSRF tokens and rotates them for defense-in-depth.
// One-time use prevents replay attacks; rotation per-request prevents token theft.
// ---------------------------------------------------------------------------
const CSRF_SESSION_PREFIX = 'csrf_session';
const CSRF_TOKEN_TTL_SECONDS = 3600; // 1 hour

async function generateCsrfSessionToken(env: Env): Promise<string> {
  if (!env.ANALYTICS_KV) {
    const array = new Uint8Array(32);
    crypto.getRandomValues(array);
    return Array.from(array, (byte) => byte.toString(16).padStart(2, '0')).join('');
  }

  const token = crypto.randomUUID();
  const key = `${CSRF_SESSION_PREFIX}:${token}`;
  await env.ANALYTICS_KV.put(key, 'valid', { expirationTtl: CSRF_TOKEN_TTL_SECONDS });
  return token;
}

async function validateAndRotateCsrfToken(
  token: string | null,
  env: Env
): Promise<{ valid: boolean; newToken: string }> {
  if (!token) {
    // No token provided — generate new one for next request
    const newToken = await generateCsrfSessionToken(env);
    return { valid: false, newToken };
  }

  if (!env.ANALYTICS_KV) {
    // Fallback: always allow if KV not available (token was generated client-side)
    // Generate new token for rotation
    const array = new Uint8Array(32);
    crypto.getRandomValues(array);
    const newToken = Array.from(array, (byte) => byte.toString(16).padStart(2, '0')).join('');
    return { valid: true, newToken };
  }

  const key = `${CSRF_SESSION_PREFIX}:${token}`;
  const valid = await env.ANALYTICS_KV.get(key);

  if (valid) {
    // Invalidate current token after use (one-time use defense)
    await env.ANALYTICS_KV.delete(key);
    // Generate new token for next request (rotation defense)
    const newToken = await generateCsrfSessionToken(env);
    return { valid: true, newToken };
  }

  // Invalid token — generate new one anyway (prevents attacker token lock)
  const newToken = await generateCsrfSessionToken(env);
  return { valid: false, newToken };
}

// Legacy single-return validateCsrfToken for backwards compatibility
async function validateCsrfToken(token: string | null, env: Env): Promise<boolean> {
  const result = await validateAndRotateCsrfToken(token, env);
  return result.valid;
}

// ---------------------------------------------------------------------------
// Security Event Monitoring & Alerting
// Tracks suspicious patterns and triggers alerts for critical security events.
// Supports webhook-based notifications to Slack, Discord, or custom endpoints.
// ---------------------------------------------------------------------------
const SECURITY_ALERT_PREFIX = 'security_alert_event';
const SECURITY_EVENT_AGGREGATION_WINDOW_MS = 60_000; // 1 minute window for aggregation
const DEFAULT_FAILED_AUTH_THRESHOLD = 10; // Alert after 10 failed auth attempts in 1 minute

type SecurityAlert = {
  severity: 'critical' | 'high' | 'medium' | 'low';
  event_type: string;
  title: string;
  description: string;
  details: Record<string, unknown>;
  timestamp: string;
  action_required?: string;
};

async function checkSecurityAlertThreshold(env: Env): Promise<number> {
  if (!env.ANALYTICS_KV) return 0;

  // Count failed auth attempts in the last minute
  const bucket = Math.floor(Date.now() / SECURITY_EVENT_AGGREGATION_WINDOW_MS);
  const prefix = `${ADMIN_AUTH_ATTEMPT_PREFIX}:${bucket}:`;
  const listed = await env.ANALYTICS_KV.list({ prefix, limit: 1000 });

  let totalFailures = 0;
  for (const key of listed.keys) {
    const value = await env.ANALYTICS_KV.get(key.name);
    if (value) {
      const count = Number.parseInt(value, 10);
      if (Number.isFinite(count)) totalFailures += count;
    }
  }

  return totalFailures;
}

async function sendSecurityAlert(
  env: Env,
  alert: SecurityAlert,
): Promise<{ sent: boolean; status?: number; error?: string }> {
  if (!env.SECURITY_ALERT_WEBHOOK_URL) {
    return { sent: false, error: 'SECURITY_ALERT_WEBHOOK_URL not configured' };
  }

  // Format alert for Slack/Discord webhook
  const webhookPayload = {
    text: `🚨 ${alert.severity.toUpperCase()}: ${alert.title}`,
    blocks: [
      {
        type: 'header',
        text: {
          type: 'plain_text',
          text: `${alert.severity === 'critical' ? '🚨' : '⚠️'} ${alert.title}`,
        },
      },
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `*Event:* ${alert.event_type}\n*Severity:* ${alert.severity}\n*Time:* ${alert.timestamp}`,
        },
      },
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: alert.description,
        },
      },
      ...(alert.action_required
        ? [
            {
              type: 'section',
              text: {
                type: 'mrkdwn',
                text: `*Action Required:* ${alert.action_required}`,
              },
            },
          ]
        : []),
    ],
  };

  try {
    const response = await fetch(env.SECURITY_ALERT_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(webhookPayload),
    });

    if (!response.ok) {
      return {
        sent: false,
        status: response.status,
        error: await response.text(),
      };
    }

    return { sent: true, status: response.status };
  } catch (error) {
    return {
      sent: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

async function checkAndAlertSecurityThresholds(env: Env): Promise<void> {
  if (!env.SECURITY_ALERT_WEBHOOK_URL) return;

  const failedAuthThreshold =
    Number.parseInt(env.SECURITY_ALERT_THRESHOLD_FAILED_AUTH ?? '', 10) ||
    DEFAULT_FAILED_AUTH_THRESHOLD;

  const failedAuthCount = await checkSecurityAlertThreshold(env);

  // Alert if failed auth attempts exceed threshold
  if (failedAuthCount >= failedAuthThreshold) {
    const alert: SecurityAlert = {
      severity: failedAuthCount > failedAuthThreshold * 2 ? 'critical' : 'high',
      event_type: 'brute_force_attempt_detected',
      title: `High volume of failed authentication attempts (${failedAuthCount})`,
      description: `Detected ${failedAuthCount} failed authentication attempts in the last minute. This may indicate a brute force attack.`,
      details: {
        failed_attempts: failedAuthCount,
        threshold: failedAuthThreshold,
        window_ms: SECURITY_EVENT_AGGREGATION_WINDOW_MS,
      },
      timestamp: new Date().toISOString(),
      action_required:
        failedAuthCount > failedAuthThreshold * 2
          ? 'Review logs immediately. Consider temporary IP blocking or additional verification.'
          : 'Monitor the situation. Increase logging if it continues.',
    };

    await sendSecurityAlert(env, alert);
    await persistEvent(env, 'security_alert_sent', {
      alert_type: 'brute_force_attempt',
      severity: alert.severity,
      details: alert.details,
      timestamp: alert.timestamp,
    });
  }
}

// ---------------------------------------------------------------------------
// HTML-escape helper, prevents XSS in outgoing Resend email bodies.
// ---------------------------------------------------------------------------
function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Visitor-typed text for an email body: links made unclickable, then HTML-escaped. */
function safeCell(value: string): string {
  return escapeHtml(defangLinks(value));
}

/**
 * Runs the Turnstile bot check for a public endpoint. Returns a ready error
 * Response when the visitor should be turned away, or null to carry on.
 */
async function rejectIfBot(
  request: Request,
  env: Env,
  token: unknown,
  headers: Record<string, string>,
): Promise<Response | null> {
  const result = await verifyTurnstile(token, env.TURNSTILE_SECRET_KEY, request.headers.get('CF-Connecting-IP'));
  if (result.ok) return null;
  return new Response(
    JSON.stringify({ success: false, error: turnstileErrorMessage(result.reason), code: 'bot_check_failed' }),
    {
      status: result.reason === 'verify-unavailable' ? 503 : 403,
      headers: { ...headers, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    },
  );
}

/** A filled honeypot: answer like a success so the bot moves on, and drop the submission. */
function honeypotResponse(endpoint: string, headers: Record<string, string>, extra: Record<string, unknown> = {}): Response {
  console.warn({ event: 'honeypot_tripped', endpoint });
  return new Response(JSON.stringify({ success: true, ...extra }), {
    status: 200,
    headers: { ...headers, 'Content-Type': 'application/json' },
  });
}

/** Subject for an emailed submission: flag first, then who sent it, never trusting the company field alone. */
function submissionSubject(assessment: SubmissionAssessment, label: string, email: string, company: string): string {
  return `${assessment.subjectPrefix}${label} | ${plainSubjectPart(email, 100, false)} | ${plainSubjectPart(company, 60)}`;
}

// RFC 5321-compliant email validator, rejects consecutive dots, leading/trailing
// dots in local part, and missing TLD while staying dependency-free.
const EMAIL_RE = /^(?:[a-zA-Z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-zA-Z0-9!#$%&'*+/=?^_`{|}~-]+)*)@(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/;

type AnthropicMessage = { role: 'user' | 'assistant'; content: string };
interface AnthropicPayload {
  model: string;
  max_tokens: number;
  messages: AnthropicMessage[];
  system?: string;
  stream?: boolean;
}

type AnalyticsEventBody = {
  event?: string;
  payload?: Record<string, unknown>;
  sessionId?: string;
};

type VentureSubmissionBody = {
  form?: Record<string, unknown>;
  score?: number;
  tier?: string;
  locale?: string;
  timezone?: string;
  csrf_token?: string;
  turnstile_token?: string;
  company_website?: string;
};

type CrmWebhookPayload = {
  pipeline: string;
  stage: string;
  lead: { name: string; email: string; company: string };
  qualification: {
    score: number;
    tier: string;
    qualified: boolean;
    locale: string;
    timezone: string;
  };
  booking: {
    primaryProvider: string;
    primaryUrl: string;
    fallbackProvider: string;
    fallbackUrl: string;
  };
  metadata: {
    source: string;
    submittedAt: string;
  };
  form: Record<string, unknown>;
};

type CrmRetryRecord = {
  id: string;
  payload: CrmWebhookPayload;
  attempts: number;
  maxAttempts: number;
  nextAttemptAt: number;
  createdAt: string;
  lastError?: string;
};

async function sendVentureSubmissionEmail(env: Env, payload: {
  name: string;
  email: string;
  company: string;
  score: number;
  tier: string;
  qualified: boolean;
  locale: string;
  timezone: string;
  form: Record<string, unknown>;
  booking: {
    primaryProvider: string;
    primaryUrl: string;
    fallbackProvider: string;
    fallbackUrl: string;
  };
}): Promise<{ attempted: boolean; success: boolean; status?: number; error?: string }> {
  if (!env.RESEND_API_KEY) {
    return { attempted: false, success: false, error: 'RESEND_API_KEY not configured' };
  }

  const formJson = JSON.stringify(payload.form, null, 2);
  const assessment = assessSubmission([payload.name, payload.company, payload.tier, payload.locale, payload.timezone, formJson]);
  const safeName = safeCell(payload.name);
  const safeEmail = escapeHtml(payload.email);
  const safeCompany = safeCell(payload.company);
  const safeTier = safeCell(payload.tier);
  const safeLocale = safeCell(payload.locale);
  const safeTimezone = safeCell(payload.timezone);
  const safeFormJson = safeCell(formJson);
  const safePrimaryUrl = escapeHtml(payload.booking.primaryUrl);
  const safeFallbackUrl = escapeHtml(payload.booking.fallbackUrl);

  const resendRes = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${env.RESEND_API_KEY}`,
    },
    body: JSON.stringify({
      from: 'TrivianEdge Venture Studio <venture@trivianedge.com>',
      to: ['kevin.v@trivianedge.com'],
      subject: submissionSubject(assessment, 'New Venture Studio Submission', payload.email, payload.company),
      html: `
        ${submissionWarningHtml(assessment)}
        <h2>New Venture Studio Submission</h2>
        <table cellpadding="8" style="border-collapse:collapse">
          <tr><td><strong>Founder</strong></td><td>${safeName}</td></tr>
          <tr><td><strong>Email</strong></td><td>${safeEmail}</td></tr>
          <tr><td><strong>Company</strong></td><td>${safeCompany}</td></tr>
          <tr><td><strong>Score</strong></td><td>${payload.score}</td></tr>
          <tr><td><strong>Tier</strong></td><td>${safeTier}</td></tr>
          <tr><td><strong>Qualified</strong></td><td>${payload.qualified ? 'Yes' : 'No'}</td></tr>
          <tr><td><strong>Locale</strong></td><td>${safeLocale}</td></tr>
          <tr><td><strong>Timezone</strong></td><td>${safeTimezone}</td></tr>
          <tr><td><strong>Primary Booking</strong></td><td><a href="${safePrimaryUrl}">${safePrimaryUrl}</a></td></tr>
          <tr><td><strong>Fallback Booking</strong></td><td><a href="${safeFallbackUrl}">${safeFallbackUrl}</a></td></tr>
        </table>
        <h3>Raw Form Payload</h3>
        <pre style="white-space:pre-wrap;font-family:ui-monospace,Menlo,Monaco,Consolas,monospace">${safeFormJson}</pre>
      `,
    }),
  });

  if (!resendRes.ok) {
    // Provider details stay in the logs; this result is returned to the browser.
    console.error('[Trivian Worker] Venture email error:', resendRes.status);
    return {
      attempted: true,
      success: false,
      status: resendRes.status,
      error: 'Email notification failed',
    };
  }

  return { attempted: true, success: true, status: resendRes.status };
}

async function persistEvent(env: Env, keyPrefix: string, payload: Record<string, unknown>): Promise<void> {
  if (!env.ANALYTICS_KV) return;
  const key = `${keyPrefix}:${Date.now()}:${crypto.randomUUID()}`;
  await env.ANALYTICS_KV.put(key, JSON.stringify(payload), {
    // Keep analytics for 180 days
    expirationTtl: 180 * 24 * 60 * 60,
  });
}

function toHex(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let hex = '';
  for (const b of bytes) {
    hex += b.toString(16).padStart(2, '0');
  }
  return hex;
}

async function signWebhookPayload(secret: string, timestamp: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    textEncoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signed = await crypto.subtle.sign('HMAC', key, textEncoder.encode(`${timestamp}.${payload}`));
  return toHex(signed);
}

async function timingSafeEqual(a: string, b: string): Promise<boolean> {
  if (!a || !b) return false;
  const hashA = new Uint8Array(await crypto.subtle.digest('SHA-256', textEncoder.encode(a)));
  const hashB = new Uint8Array(await crypto.subtle.digest('SHA-256', textEncoder.encode(b)));

  let diff = hashA.length ^ hashB.length;
  const length = Math.max(hashA.length, hashB.length);
  for (let i = 0; i < length; i += 1) {
    const left = i < hashA.length ? hashA[i] : 0;
    const right = i < hashB.length ? hashB[i] : 0;
    diff |= left ^ right;
  }
  return diff === 0;
}

function getBackoffMs(attempt: number): number {
  const base = 30_000; // 30s
  const max = 6 * 60 * 60 * 1000; // 6h
  const exp = Math.min(max, base * Math.pow(2, Math.max(0, attempt - 1)));
  const jitter = 0.8 + Math.random() * 0.4; // 0.8x - 1.2x
  return Math.floor(exp * jitter);
}

async function enqueueCrmRetry(env: Env, payload: CrmWebhookPayload, reason: string, attempts = 0): Promise<void> {
  if (!env.ANALYTICS_KV) return;
  const id = crypto.randomUUID();
  const record: CrmRetryRecord = {
    id,
    payload,
    attempts,
    maxAttempts: 6,
    nextAttemptAt: Date.now() + getBackoffMs(attempts + 1),
    createdAt: new Date().toISOString(),
    lastError: reason,
  };
  await env.ANALYTICS_KV.put(`crm_retry:${id}`, JSON.stringify(record), {
    expirationTtl: 30 * 24 * 60 * 60,
  });
}

async function sendCrmWebhook(env: Env, payload: CrmWebhookPayload): Promise<{ ok: boolean; status: number; error?: string; signatureEnabled: boolean }> {
  if (!env.CRM_WEBHOOK_URL) {
    return { ok: false, status: 0, error: 'CRM_WEBHOOK_URL not configured', signatureEnabled: false };
  }

  const rawPayload = JSON.stringify(payload);
  const timestamp = Date.now().toString();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Trivian-Timestamp': timestamp,
    'X-Trivian-Signature-Version': 'v1',
  };

  let signatureEnabled = false;
  if (env.CRM_WEBHOOK_SIGNING_SECRET) {
    const signature = await signWebhookPayload(env.CRM_WEBHOOK_SIGNING_SECRET, timestamp, rawPayload);
    headers['X-Trivian-Signature'] = signature;
    signatureEnabled = true;
  }

  const res = await fetch(env.CRM_WEBHOOK_URL, {
    method: 'POST',
    headers,
    body: rawPayload,
  });

  if (!res.ok) {
    return {
      ok: false,
      status: res.status,
      error: await res.text(),
      signatureEnabled,
    };
  }

  return { ok: true, status: res.status, signatureEnabled };
}

async function processDueCrmRetries(env: Env, batchSize = 5): Promise<{ processed: number; success: number; failed: number }> {
  if (!env.ANALYTICS_KV) return { processed: 0, success: 0, failed: 0 };
  const listed = await env.ANALYTICS_KV.list({ prefix: 'crm_retry:', limit: 1000 });
  const now = Date.now();
  const due: CrmRetryRecord[] = [];

  for (const key of listed.keys) {
    if (due.length >= batchSize) break;
    const raw = await env.ANALYTICS_KV.get(key.name);
    if (!raw) continue;
    try {
      const rec = JSON.parse(raw) as CrmRetryRecord;
      if (rec.nextAttemptAt <= now) due.push(rec);
    } catch {
      await env.ANALYTICS_KV.delete(key.name);
    }
  }

  let success = 0;
  let failed = 0;
  for (const rec of due) {
    const result = await sendCrmWebhook(env, rec.payload);
    const key = `crm_retry:${rec.id}`;
    if (result.ok) {
      success += 1;
      await env.ANALYTICS_KV.delete(key);
      await persistEvent(env, 'crm_retry_success', {
        id: rec.id,
        attempts: rec.attempts + 1,
        ts: new Date().toISOString(),
      });
      continue;
    }

    failed += 1;
    const nextAttempts = rec.attempts + 1;
    if (nextAttempts >= rec.maxAttempts) {
      await env.ANALYTICS_KV.delete(key);
      await persistEvent(env, 'crm_retry_exhausted', {
        id: rec.id,
        attempts: nextAttempts,
        lastError: result.error ?? 'unknown',
        ts: new Date().toISOString(),
      });
      continue;
    }

    const updated: CrmRetryRecord = {
      ...rec,
      attempts: nextAttempts,
      nextAttemptAt: Date.now() + getBackoffMs(nextAttempts + 1),
      lastError: result.error ?? `status_${result.status}`,
    };
    await env.ANALYTICS_KV.put(key, JSON.stringify(updated), {
      expirationTtl: 30 * 24 * 60 * 60,
    });
  }

  return { processed: due.length, success, failed };
}

// ---------------------------------------------------------------------------
// Admin API Authentication with Token Expiration & Rate Limiting
// Prevents brute force attacks via failed attempt rate limiting and enforces
// token lifecycle management with expiration tracking. Supports key rotation
// with versioning and graceful deprecation of previous keys.
// ---------------------------------------------------------------------------
const ADMIN_AUTH_ATTEMPT_PREFIX = 'admin_auth_attempt';
const ADMIN_AUTH_ATTEMPT_WINDOW_MS = 60_000; // 1 minute
const ADMIN_AUTH_ATTEMPT_LIMIT = 5; // max failed attempts per minute per IP
const ADMIN_KEY_VERSION_PREFIX = 'admin_key_version';
const ADMIN_KEY_ROTATION_GRACE_PERIOD_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

type AdminTokenMetadata = {
  token_hash: string;
  issued_at: string;
  expires_at?: string;
  version: number;
  deprecated: boolean;
};

type AdminKeyVersion = {
  version: string;
  issued_at: string;
  rotated_at?: string;
  deprecated_at?: string;
  deprecation_grace_until?: string;
};

async function trackFailedAuthAttempt(ip: string, env: Env): Promise<number> {
  if (!env.ANALYTICS_KV) return 0;
  const bucket = Math.floor(Date.now() / ADMIN_AUTH_ATTEMPT_WINDOW_MS);
  const hashedIp = await hashIdentifier(ip || 'unknown');
  const key = `${ADMIN_AUTH_ATTEMPT_PREFIX}:${bucket}:${hashedIp}`;
  const currentRaw = await env.ANALYTICS_KV.get(key);
  const current = currentRaw ? Number.parseInt(currentRaw, 10) : 0;
  const next = Number.isFinite(current) ? current + 1 : 1;
  await env.ANALYTICS_KV.put(key, String(next), {
    expirationTtl: Math.ceil(ADMIN_AUTH_ATTEMPT_WINDOW_MS / 1000) + 60,
  });
  return next;
}

async function isAdminAuthLimited(ip: string, env: Env): Promise<boolean> {
  if (!env.ANALYTICS_KV) return false;
  const bucket = Math.floor(Date.now() / ADMIN_AUTH_ATTEMPT_WINDOW_MS);
  const hashedIp = await hashIdentifier(ip || 'unknown');
  const key = `${ADMIN_AUTH_ATTEMPT_PREFIX}:${bucket}:${hashedIp}`;
  const currentRaw = await env.ANALYTICS_KV.get(key);
  const current = currentRaw ? Number.parseInt(currentRaw, 10) : 0;
  return current >= ADMIN_AUTH_ATTEMPT_LIMIT;
}

async function trackKeyRotation(env: Env, event: 'rotate' | 'deprecate', details: Record<string, unknown>): Promise<void> {
  if (!env.ANALYTICS_KV) return;
  const versionKey = `${ADMIN_KEY_VERSION_PREFIX}:${Date.now()}:${crypto.randomUUID()}`;
  await env.ANALYTICS_KV.put(versionKey, JSON.stringify({
    event,
    version: env.ADMIN_API_TOKEN_VERSION ?? 'unknown',
    timestamp: new Date().toISOString(),
    details,
  }), {
    // Keep key rotation history for 90 days
    expirationTtl: 90 * 24 * 60 * 60,
  });
}

function getCurrentKeyVersion(env: Env): AdminKeyVersion {
  return {
    version: env.ADMIN_API_TOKEN_VERSION ?? 'v1',
    issued_at: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Admin Request Signing - Optional HMAC-based request verification
// Clients can optionally sign requests for additional security layer.
// Signature prevents request tampering and provides non-repudiation.
// Header: X-Request-Signature (HMAC-SHA256 hex)
// Format: HMAC-SHA256(admin_token + method + path + timestamp)
// ---------------------------------------------------------------------------
async function verifyAdminRequestSignature(
  request: Request,
  adminToken: string,
): Promise<{ valid: boolean; reason?: string }> {
  const signature = request.headers.get('X-Request-Signature');
  if (!signature) {
    // Signature optional for backward compatibility, but recommended
    return { valid: true };
  }

  const method = request.method;
  const url = new URL(request.url);
  const path = url.pathname;
  const timestamp = request.headers.get('X-Request-Timestamp');

  if (!timestamp) {
    return { valid: false, reason: 'X-Request-Timestamp header required with signature' };
  }

  // Prevent replay attacks: signature valid for 5 minutes
  const requestTime = Number.parseInt(timestamp, 10);
  const now = Date.now();
  const maxAge = 5 * 60 * 1000; // 5 minutes
  if (now - requestTime > maxAge) {
    return { valid: false, reason: 'Request timestamp too old (max 5 minutes)' };
  }

  // Reconstruct signature: token + method + path + timestamp
  const signaturePayload = `${adminToken}:${method}:${path}:${timestamp}`;
  const key = await crypto.subtle.importKey(
    'raw',
    textEncoder.encode(adminToken),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const expectedSignature = toHex(
    await crypto.subtle.sign('HMAC', key, textEncoder.encode(signaturePayload)),
  );

  const valid = await timingSafeEqual(signature, expectedSignature);
  return { valid, reason: valid ? undefined : 'Signature verification failed' };
}

async function isAdminAuthorized(request: Request, env: Env): Promise<boolean> {
  if (!env.ADMIN_API_TOKEN) return false;

  const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';

  // Rate limit failed auth attempts to prevent brute force
  if (await isAdminAuthLimited(ip, env)) {
    await persistEvent(env, 'admin_auth_rate_limited', {
      ip: anonymizeIp(ip),
      timestamp: new Date().toISOString(),
    });
    return false;
  }

  const headerToken = request.headers.get('X-Admin-Token') ?? '';
  const bearer = request.headers.get('Authorization') ?? '';
  const bearerToken = bearer.startsWith('Bearer ') ? bearer.slice(7).trim() : '';

  // Timing-safe comparison prevents timing attacks
  // Try current key first (most common case)
  const headerAuthorized = await timingSafeEqual(headerToken, env.ADMIN_API_TOKEN);
  if (headerAuthorized) {
    // Verify request signature if provided (optional, for defense-in-depth)
    const signatureCheck = await verifyAdminRequestSignature(request, env.ADMIN_API_TOKEN);
    if (!signatureCheck.valid) {
      await persistEvent(env, 'admin_auth_signature_failed', {
        ip: anonymizeIp(ip),
        reason: signatureCheck.reason,
        timestamp: new Date().toISOString(),
      });
      return false;
    }

    await persistEvent(env, 'admin_auth_success', {
      ip: anonymizeIp(ip),
      key_version: env.ADMIN_API_TOKEN_VERSION ?? 'v1',
      method: 'header',
      signature_verified: !!request.headers.get('X-Request-Signature'),
      timestamp: new Date().toISOString(),
    });
    return true;
  }

  const bearerAuthorized = await timingSafeEqual(bearerToken, env.ADMIN_API_TOKEN);
  if (bearerAuthorized) {
    // Verify request signature if provided (optional, for defense-in-depth)
    const signatureCheck = await verifyAdminRequestSignature(request, env.ADMIN_API_TOKEN);
    if (!signatureCheck.valid) {
      await persistEvent(env, 'admin_auth_signature_failed', {
        ip: anonymizeIp(ip),
        reason: signatureCheck.reason,
        timestamp: new Date().toISOString(),
      });
      return false;
    }

    await persistEvent(env, 'admin_auth_success', {
      ip: anonymizeIp(ip),
      key_version: env.ADMIN_API_TOKEN_VERSION ?? 'v1',
      method: 'bearer',
      signature_verified: !!request.headers.get('X-Request-Signature'),
      timestamp: new Date().toISOString(),
    });
    return true;
  }

  // Graceful key rotation: accept previous token version during grace period
  if (env.ADMIN_API_TOKEN_PREV) {
    const headerPrevAuthorized = await timingSafeEqual(headerToken, env.ADMIN_API_TOKEN_PREV);
    if (headerPrevAuthorized) {
      // Verify signature with previous key if provided
      const signatureCheck = await verifyAdminRequestSignature(request, env.ADMIN_API_TOKEN_PREV);
      if (!signatureCheck.valid) {
        await persistEvent(env, 'admin_auth_signature_failed', {
          ip: anonymizeIp(ip),
          reason: signatureCheck.reason,
          timestamp: new Date().toISOString(),
        });
        return false;
      }

      await persistEvent(env, 'admin_auth_deprecated_key', {
        ip: anonymizeIp(ip),
        key_version: 'deprecated',
        method: 'header',
        signature_verified: !!request.headers.get('X-Request-Signature'),
        grace_period_until: new Date(Date.now() + ADMIN_KEY_ROTATION_GRACE_PERIOD_MS).toISOString(),
        timestamp: new Date().toISOString(),
      });
      return true;
    }

    const bearerPrevAuthorized = await timingSafeEqual(bearerToken, env.ADMIN_API_TOKEN_PREV);
    if (bearerPrevAuthorized) {
      // Verify signature with previous key if provided
      const signatureCheck = await verifyAdminRequestSignature(request, env.ADMIN_API_TOKEN_PREV);
      if (!signatureCheck.valid) {
        await persistEvent(env, 'admin_auth_signature_failed', {
          ip: anonymizeIp(ip),
          reason: signatureCheck.reason,
          timestamp: new Date().toISOString(),
        });
        return false;
      }

      await persistEvent(env, 'admin_auth_deprecated_key', {
        ip: anonymizeIp(ip),
        key_version: 'deprecated',
        method: 'bearer',
        signature_verified: !!request.headers.get('X-Request-Signature'),
        grace_period_until: new Date(Date.now() + ADMIN_KEY_ROTATION_GRACE_PERIOD_MS).toISOString(),
        timestamp: new Date().toISOString(),
      });
      return true;
    }
  }

  // Track failed attempt for rate limiting
  const attempts = await trackFailedAuthAttempt(ip, env);
  await persistEvent(env, 'admin_auth_failed', {
    ip: anonymizeIp(ip),
    attempts,
    timestamp: new Date().toISOString(),
  });

  return false;
}

async function getKvJsonRecords<T>(env: Env, prefix: string, max = 2000): Promise<T[]> {
  if (!env.ANALYTICS_KV) return [];
  const out: T[] = [];
  let cursor: string | undefined;

  while (out.length < max) {
    const batch = await env.ANALYTICS_KV.list({ prefix, limit: 1000, cursor });
    for (const key of batch.keys) {
      const raw = await env.ANALYTICS_KV.get(key.name);
      if (!raw) continue;
      try {
        out.push(JSON.parse(raw) as T);
      } catch {
        // skip malformed rows
      }
      if (out.length >= max) break;
    }
    const nextCursor = 'cursor' in batch ? batch.cursor : undefined;
    if (!batch.list_complete && nextCursor) {
      cursor = nextCursor;
    } else {
      break;
    }
  }

  return out;
}

async function buildSecurityHealthCheck(env: Env): Promise<Record<string, unknown>> {
  if (!env.ANALYTICS_KV) {
    return {
      status: 'degraded',
      reason: 'ANALYTICS_KV not available',
      timestamp: new Date().toISOString(),
    };
  }

  const failedAuthAttempts = await checkSecurityAlertThreshold(env);
  const failedAuthThreshold =
    Number.parseInt(env.SECURITY_ALERT_THRESHOLD_FAILED_AUTH ?? '', 10) ||
    DEFAULT_FAILED_AUTH_THRESHOLD;

  // Get recent security events
  const recentEvents = await getKvJsonRecords<Record<string, unknown>>(
    env,
    'admin_auth_failed',
    100,
  );

  const recentRateLimitedEvents = await getKvJsonRecords<Record<string, unknown>>(
    env,
    'admin_auth_rate_limited',
    100,
  );

  const signatureFailures = await getKvJsonRecords<Record<string, unknown>>(
    env,
    'admin_auth_signature_failed',
    100,
  );

  const status =
    failedAuthAttempts >= failedAuthThreshold * 2
      ? 'critical'
      : failedAuthAttempts >= failedAuthThreshold
        ? 'warning'
        : 'healthy';

  return {
    status,
    timestamp: new Date().toISOString(),
    security_metrics: {
      failed_auth_attempts_1min: failedAuthAttempts,
      failed_auth_threshold: failedAuthThreshold,
      rate_limited_ips: recentRateLimitedEvents.length,
      signature_failures: signatureFailures.length,
      recent_failed_auth_events: recentEvents.length,
    },
    alerts_active: failedAuthAttempts >= failedAuthThreshold,
    recommendation:
      status === 'critical'
        ? 'IMMEDIATE ACTION: Review admin auth logs and consider temporary IP blocking'
        : status === 'warning'
          ? 'Monitor admin authentication logs for unusual activity'
          : 'System operating normally',
  };
}

async function buildAdminStats(env: Env): Promise<Record<string, unknown>> {
  const analytics = await getKvJsonRecords<{ event?: string; payload?: Record<string, unknown> }>(env, 'analytics:', 5000);
  const acceptedInquiries = await getKvJsonRecords<{ service: string; source: string }>(env, 'inquiry_accepted:', 2000);
  const submissions = await getKvJsonRecords<{ qualified?: boolean; tier?: string; score?: number }>(env, 'venture_submission:', 2000);
  const crmHandoffs = await getKvJsonRecords<{ success?: boolean }>(env, 'crm_handoff:', 2000);
  const retries = await getKvJsonRecords<CrmRetryRecord>(env, 'crm_retry:', 2000);

  const stepView: Record<string, number> = {};
  const stepCompleted: Record<string, number> = {};
  const dropoffByStep: Record<string, number> = {};
  const inquiriesByService: Record<string, number> = {};
  const inquiriesBySource: Record<string, number> = {};
  for (const inquiry of acceptedInquiries) {
    inquiriesByService[inquiry.service] = (inquiriesByService[inquiry.service] ?? 0) + 1;
    inquiriesBySource[inquiry.source] = (inquiriesBySource[inquiry.source] ?? 0) + 1;
  }

  for (const item of analytics) {
    const event = item.event ?? '';
    const stepId = typeof item.payload?.step_id === 'string' ? item.payload.step_id : 'unknown';
    if (event === 'venture_step_view') {
      stepView[stepId] = (stepView[stepId] ?? 0) + 1;
    }
    if (event === 'venture_step_completed') {
      stepCompleted[stepId] = (stepCompleted[stepId] ?? 0) + 1;
    }
    if (event === 'venture_funnel_dropoff') {
      dropoffByStep[stepId] = (dropoffByStep[stepId] ?? 0) + 1;
    }
  }

  const totalSubmissions = submissions.length;
  const qualifiedSubmissions = submissions.filter(s => s.qualified).length;
  const averageScore = submissions.length
    ? Math.round(submissions.reduce((acc, s) => acc + (typeof s.score === 'number' ? s.score : 0), 0) / submissions.length)
    : 0;

  const crmAttempts = crmHandoffs.length;
  const crmSuccess = crmHandoffs.filter(x => x.success).length;

  return {
    inquiries: {
      accepted: acceptedInquiries.length,
      byService: inquiriesByService,
      bySource: inquiriesBySource,
    },
    funnel: {
      stepView,
      stepCompleted,
      dropoffByStep,
    },
    qualification: {
      totalSubmissions,
      qualifiedSubmissions,
      qualificationRate: totalSubmissions ? Number((qualifiedSubmissions / totalSubmissions).toFixed(3)) : 0,
      averageScore,
    },
    crm: {
      attempts: crmAttempts,
      success: crmSuccess,
      failed: Math.max(0, crmAttempts - crmSuccess),
      retryQueueDepth: retries.length,
    },
    generatedAt: new Date().toISOString(),
  };
}

function getLocaleRegion(locale: string | undefined): string {
  if (!locale) return 'global';
  const upper = locale.toUpperCase();
  if (upper.includes('US') || upper.includes('CA')) return 'na';
  if (upper.includes('GB') || upper.includes('DE') || upper.includes('FR') || upper.includes('NL') || upper.includes('EU')) return 'eu';
  if (upper.includes('SG') || upper.includes('AU') || upper.includes('NZ') || upper.includes('JP') || upper.includes('IN') || upper.includes('PH') || upper.includes('VN')) return 'apac';
  return 'global';
}

function buildBookingLinks(name: string, email: string, locale?: string, timezone?: string) {
  const region = getLocaleRegion(locale);
  const params = new URLSearchParams();
  if (name) params.set('name', name);
  if (email) params.set('email', email);
  if (timezone) params.set('timezone', timezone);
  if (locale) params.set('locale', locale);

  const calendly = `https://calendly.com/trivianedge/venture-studio-intro?${params.toString()}`;
  const googleParams = new URLSearchParams({
    text: 'TrivianEdge Venture Studio Discovery Call',
    details: `Founder: ${name || 'N/A'}\nEmail: ${email || 'N/A'}\nLocale: ${locale || 'N/A'}\nTimezone: ${timezone || 'N/A'}`,
  });
  const google = `https://calendar.google.com/calendar/u/0/r/eventedit?${googleParams.toString()}`;

  // Region-aware primary provider selection for better conversion.
  if (region === 'apac') {
    return { primaryProvider: 'google-calendar', primaryUrl: google, fallbackProvider: 'calendly', fallbackUrl: calendly };
  }

  return { primaryProvider: 'calendly', primaryUrl: calendly, fallbackProvider: 'google-calendar', fallbackUrl: google };
}

// ---------------------------------------------------------------------------
// Content-Security-Policy applied to all HTML responses (static assets).
// Explicitly allowlists only the origins the app actually needs:
//   - Google Analytics (gtag.js)
//   - Microsoft Clarity (analytics + session replay)
//   - Open-Meteo (weather)
//   - Trustpilot (TrustBox review-collector widget on the Trust page)
//   - Cloudflare Turnstile (bot check on the public forms and chat)
//   - Anthropic API (proxied through the worker, never called from browser)
// CookieYes was removed (see src/cookieConsent.ts) in favour of a self-hosted,
// open-source consent banner (vanilla-cookieconsent) that ships as part of
// this app's own bundle, so it needs no third-party script-src/connect-src
// entries at all.
// Default-src 'self' blocks all unspecified sources, whitelisted below only.
// upgrade-insecure-requests forces HTTP → HTTPS for compatibility.
// ---------------------------------------------------------------------------
const CSP_HEADER =
  "default-src 'self'; " +
  "script-src 'self' https://www.googletagmanager.com https://connect.facebook.net https://static.cloudflareinsights.com https://*.clarity.ms https://widget.trustpilot.com https://cdn-cookieyes.com https://challenges.cloudflare.com; " +
  "connect-src 'self' https://api.open-meteo.com https://www.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com https://connect.facebook.net https://www.facebook.com https://cloudflareinsights.com https://*.clarity.ms https://widget.trustpilot.com https://cdn-cookieyes.com https://challenges.cloudflare.com; " +
  "frame-src https://widget.trustpilot.com https://www.youtube-nocookie.com https://challenges.cloudflare.com; " +
  "img-src 'self' data: https:; " +
  "font-src 'self'; " +
  "style-src 'self' 'unsafe-inline'; " +
  "frame-ancestors 'none'; " +
  "base-uri 'self'; " +
  "form-action 'self'; " +
  "upgrade-insecure-requests; " +
  "block-all-mixed-content;";

// Headers that belong on every response, page or API, HTML or JSON: they
// harden transport and MIME handling regardless of content type.
const BASE_SECURITY_HEADERS: Record<string, string> = {
  // HSTS: 2-year preload + subdomains + preload list enrollment
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
  // MIME-type enforcement: prevent MIME sniffing attacks
  'X-Content-Type-Options': 'nosniff',
  // Clickjacking defense: deny framing from any origin
  'X-Frame-Options': 'DENY',
  // Referrer policy: limit referrer leakage on cross-origin navigation
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  // Feature policy: disable dangerous APIs (camera, microphone, payment, etc)
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
  // Cross-origin opener policy: isolate browsing context from cross-origin popups
  'Cross-Origin-Opener-Policy': 'same-origin',
  // Cross-origin resource policy: restrict resource loading to same-origin/same-site
  'Cross-Origin-Resource-Policy': 'cross-origin',
  // Permitted cross-domain policies: deny Flash/PDF policy file access
  'X-Permitted-Cross-Domain-Policies': 'none',
  // Content-Security-Policy is deliberately NOT set here. It used to carry a
  // second, stale policy (jsdelivr/cdnjs/anthropic-api-direct — leftover from
  // an earlier draft, never updated when Amplitude/Clarity were added) that
  // addSecurityHeaders() below applied via Object.entries(...).forEach after
  // already setting the correct, current CSP_HEADER — Headers.set() means
  // last write wins, so this stale entry silently overwrote the real policy
  // on every HTML response, blocking Amplitude and Clarity in production
  // regardless of what src/cookieConsent.ts or index.tsx did. CSP_HEADER is
  // the single source of truth now; see addSecurityHeaders().
};

// Cloudflare Workers Static Assets concatenates Cache-Control from every
// matching public/_headers pattern instead of letting the more specific one
// win (confirmed live: hashed JS/CSS bundles were shipping
// "no-cache, ... max-age=31536000, immutable" as one contradictory value).
// Recomputing it here, keyed on the request pathname, sidesteps that entirely
// since Headers.set() replaces rather than appends.
function cacheControlFor(pathname: string): string {
  if (pathname.startsWith('/assets/')) return 'public, max-age=31536000, immutable';
  // Not content-hashed, so long-lived but not immutable; rename the file to bust.
  if (pathname.startsWith('/fonts/')) return 'public, max-age=2592000, stale-while-revalidate=86400';
  if (/\.(svg|png)$/.test(pathname)) return 'public, max-age=86400, stale-while-revalidate=86400';
  if (pathname.endsWith('.ico')) return 'public, max-age=86400';
  if (pathname === '/manifest.json') return 'public, max-age=3600';
  if (pathname.startsWith('/zaraz/')) return 'public, max-age=86400, stale-while-revalidate=86400';
  return 'public, no-cache';
}

// RFC 8288 / RFC 9727 §3 agent-discovery links, sent on the homepage.
const HOMEPAGE_LINK_HEADER = [
  '</.well-known/api-catalog>; rel="api-catalog"; type="application/linkset+json"',
  '</openapi.json>; rel="service-desc"; type="application/vnd.oai.openapi+json"',
  '</api-docs.md>; rel="service-doc"; type="text/markdown"',
  '</llms.txt>; rel="describedby"; type="text/plain"',
].join(', ');

/** Attach CSP, security headers, and a corrected Cache-Control to a static-asset response. */
function addSecurityHeaders(response: Response, pathname: string, statusOverride?: number): Response {
  const headers = new Headers(response.headers);
  headers.set('Content-Security-Policy', CSP_HEADER);
  for (const [key, value] of Object.entries(BASE_SECURITY_HEADERS)) {
    headers.set(key, value);
  }
  headers.set('Cache-Control', cacheControlFor(pathname));
  if (pathname === '/' || pathname === '/index.html') headers.set('Link', HOMEPAGE_LINK_HEADER);
  return new Response(response.body, { status: statusOverride ?? response.status, headers });
}

async function getLatestArticles(limit = 12) {
  const { data } = await createArticleStore().getPosts(1, limit);
  return data
    .filter(post => post.slug && !existingBlogPaths.has(`/blog/${encodeURIComponent(post.slug)}`))
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
    .map(({ slug, title, excerpt, tags, author, readingMinutes }) => ({
      slug, title, excerpt, category: tags[0] ?? 'Insights',
      author: author.name, readTime: `${readingMinutes} min read`,
    }));
}

async function addArticleDiscovery(response: Response) {
  try {
    // Every article, so crawlers that don't run JavaScript (and only see the
    // first page of cards) still reach each one from /blog.
    const posts = [
      ...(await getLatestArticles(1000)),
      ...BLOG_POSTS.map(post => ({ slug: post.slug ?? post.id, title: post.title })),
    ];
    if (!posts.length) return response;
    const links = posts.map(post => `<li><a class="underline" href="/blog/${encodeURIComponent(post.slug)}">${escapeText(post.title)}</a></li>`).join('');
    return new HTMLRewriter().on('#bunzy-discovery', {
      element(element) {
        element.setInnerContent(`<h2 class="text-xl font-semibold">All articles</h2><ul>${links}</ul>`, { html: true });
      },
    }).transform(response);
  } catch {
    return response;
  }
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    // Canonical host is www — collapse bare-apex requests (http or https,
    // both bound to this same Worker via separate Custom Domains) straight
    // to https://www in one hop, instead of relying on the zone's "Always
    // Use HTTPS" edge redirect + a second host redirect after it.
    if (url.hostname === 'trivianedge.com') {
      const secure = url.protocol === 'https:';
      url.hostname = 'www.trivianedge.com';
      url.protocol = 'https:';
      const redirect = new Response(null, { status: 301, headers: { Location: url.toString() } });
      // HSTS for the bare domain too (audit: "subdomain doesn't support HSTS").
      // No includeSubDomains here: it would force every other subdomain of
      // trivianedge.com onto HTTPS, and that isn't checked. Browsers ignore
      // the header over plain HTTP, so it's only sent on HTTPS.
      if (secure) redirect.headers.set('Strict-Transport-Security', 'max-age=31536000');
      return redirect;
    }

    const origin = request.headers.get('Origin');
    const corsHeaders = makeCorsHeaders(origin);

    // CORS preflight, handle before everything else
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    // Normalise trailing slashes: /contact/ → /contact (301).
    // Keeps canonical URLs consistent and prevents Google from indexing both.
    // Exempt the root path (/) and any path already without a trailing slash.
    if (url.pathname !== '/' && url.pathname.endsWith('/')) {
      const canonical = new URL(request.url);
      canonical.pathname = url.pathname.replace(/\/+$/, '');
      return Response.redirect(canonical.toString(), 301);
    }

    if (url.pathname === '/api/blog/latest' && request.method === 'GET') {
      const headers = { 'Cache-Control': BLOG_CACHE };

      try {
        return Response.json(await getLatestArticles(), { headers });
      } catch {
        return Response.json([], { headers, status: 502 });
      }
    }

    if (url.pathname.startsWith('/blog/') && !existingBlogPaths.has(url.pathname)) {
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
      }
      const page = await serveArticleBlog(url, ALLOWED_ORIGIN);
      const response = addSecurityHeaders(page, url.pathname);
      response.headers.set('Cache-Control', page.headers.get('Cache-Control') ?? BLOG_CACHE);
      if (request.method === 'HEAD') {
        await response.body?.cancel();
        return new Response(null, { status: response.status, headers: response.headers });
      }
      return response;
    }

    // Legacy URL redirects — old slugs still turning up in Search Console /
    // inbound links that have a clear current equivalent. Anything without an
    // obvious 1:1 replacement is deliberately left to 404 rather than guessed
    // at (see src/worker.ts 404 handling below, which now serves a real 404
    // status instead of a soft-404).
    const LEGACY_REDIRECTS: Record<string, string> = {
      '/terms-conditions': '/terms',
      '/edgepoints': '/venture-studio',
      '/devforge': '/services/it-outsourcing',
      '/pods': '/services/bpo',
      '/Strategy': '/services',
    };
    if (LEGACY_REDIRECTS[url.pathname]) {
      const target = new URL(request.url);
      target.pathname = LEGACY_REDIRECTS[url.pathname];
      return Response.redirect(target.toString(), 301);
    }

    // RFC 9727 API catalog: machine-discoverable index of the public API.
    // Served from the Worker (not a static file) to guarantee the
    // application/linkset+json media type the RFC requires.
    if (url.pathname === '/.well-known/api-catalog' && (request.method === 'GET' || request.method === 'HEAD')) {
      const base = 'https://www.trivianedge.com';
      const catalog = {
        linkset: [
          {
            anchor: `${base}/api`,
            'service-desc': [{ href: `${base}/openapi.json`, type: 'application/vnd.oai.openapi+json' }],
            'service-doc': [{ href: `${base}/api-docs.md`, type: 'text/markdown' }],
            status: [{ href: `${base}/api/health`, type: 'application/json' }],
          },
        ],
      };
      return new Response(request.method === 'HEAD' ? null : JSON.stringify(catalog, null, 2), {
        headers: {
          'Content-Type': 'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"',
          'Cache-Control': 'public, max-age=3600',
          'Access-Control-Allow-Origin': '*',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }

    // ALL /api/* routes, rate-limited and CORS-gated in one place
    if (url.pathname.startsWith('/api/')) {
      // Browser writes belong to the same site even when persistent CSRF
      // token storage is unavailable. Server clients may omit Origin.
      const isLocalDev = url.hostname === 'localhost' && origin === 'http://localhost:5173';
      const isCrossOrigin = origin !== null && origin !== url.origin && !isLocalDev;
      if (request.method === 'POST' && isCrossOrigin) {
        return new Response(JSON.stringify({ error: 'Origin is not allowed.' }), {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
        });
      }
      const ip =
        request.headers.get('CF-Connecting-IP') ??
        request.headers.get('X-Forwarded-For') ??
        'unknown';
      if (await isRateLimited(ip, url.pathname, env)) {
        return new Response(
          JSON.stringify({ error: 'Too many requests. Please wait a moment and try again.' }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
        );
      }

      if (url.pathname === '/api/health') {
        return new Response(
          JSON.stringify({ status: 'ok', timestamp: Date.now() }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
        );
      }
      // Visitor geolocation from Cloudflare's own edge metadata. Replaces a
      // browser call to ipapi.co: no third-party request, no CORS failures,
      // no extra connection on page load. Never cached: it is per-visitor.
      if (url.pathname === '/api/geo' && request.method === 'GET') {
        const cf = (request as unknown as { cf?: Record<string, unknown> }).cf ?? {};
        const code = typeof cf.country === 'string' ? cf.country : 'US';
        let countryName = code;
        try { countryName = new Intl.DisplayNames(['en'], { type: 'region' }).of(code) ?? code; } catch { /* keep code */ }
        const num = (v: unknown) => (typeof v === 'string' || typeof v === 'number') && !Number.isNaN(Number(v)) ? Number(v) : undefined;
        return new Response(
          JSON.stringify({
            country_code: code,
            country_name: countryName,
            city: typeof cf.city === 'string' ? cf.city : undefined,
            timezone: typeof cf.timezone === 'string' ? cf.timezone : undefined,
            latitude: num(cf.latitude),
            longitude: num(cf.longitude),
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' } },
        );
      }
      if (url.pathname === '/api/chat' && request.method === 'POST') {
        return handleChat(request, env, corsHeaders);
      }
      if (url.pathname === '/api/generate' && request.method === 'POST') {
        return handleGenerate(request, env, corsHeaders);
      }
      if (url.pathname === '/api/early-access' && request.method === 'POST') {
        return handleEarlyAccess(request, env, corsHeaders);
      }
      if (url.pathname === '/api/inquiry' && request.method === 'POST') {
        return handleInquiry(request, env, corsHeaders, ctx);
      }
      if (url.pathname === '/api/analytics/events' && request.method === 'POST') {
        return handleAnalyticsEvent(request, env, corsHeaders);
      }
      if (url.pathname === '/api/analytics/metrics' && request.method === 'POST') {
        return handleAnalyticsMetric(request, env, corsHeaders);
      }
      if (url.pathname === '/api/analytics/batch' && request.method === 'POST') {
        return handleAnalyticsBatch(request, env, corsHeaders);
      }
      if (url.pathname === '/api/venture/submit' && request.method === 'POST') {
        await processDueCrmRetries(env, 3);
        return handleVentureSubmit(request, env, corsHeaders);
      }
      if (url.pathname === '/api/admin/venture-stats' && request.method === 'GET') {
        return handleAdminVentureStats(request, env, corsHeaders);
      }
      if (url.pathname === '/api/security/health' && request.method === 'GET') {
        return handleSecurityHealth(request, env, corsHeaders);
      }
      if (url.pathname === '/api/admin/indexnow-submit' && request.method === 'POST') {
        return handleIndexNowSubmit(request, env, corsHeaders);
      }

      return new Response(JSON.stringify({ error: 'Unknown API route' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Serve static assets. Client-side-routed paths (e.g. /services/bpo) have no
    // literal matching file, so env.ASSETS.fetch 404s on the exact request path
    // (html_handling is "none" — no automatic extension/index resolution).
    // Before falling back to the bare SPA shell, try the build-time prerendered
    // snapshot at <path>/index.html (see scripts/prerender.mjs): this is what
    // lets non-JS-executing crawlers (GPTBot, ClaudeBot, PerplexityBot) actually
    // see real page content instead of an empty <div id="root">.
    if (env.ASSETS && typeof env.ASSETS.fetch === 'function') {
      const assetResponse = await env.ASSETS.fetch(request);
      if (assetResponse.status === 404) {
        const snapshotPath = `${url.pathname.replace(/\/$/, '')}/index.html`;
        const snapshotResponse = await env.ASSETS.fetch(
          new Request(new URL(snapshotPath, request.url).toString()),
        );
        if (snapshotResponse.status !== 404) {
          const snapshot = request.method === 'GET' && url.pathname === '/blog'
            ? await addArticleDiscovery(snapshotResponse)
            : snapshotResponse;
          return negotiateMarkdown(request, addSecurityHeaders(snapshot, url.pathname));
        }

        // Neither a real asset nor a prerendered snapshot exists for this path, so
        // it isn't a real route — including stale/legacy URLs left over from past
        // site content that no longer exists. Serve the dedicated 404 snapshot
        // (scripts/prerender.mjs prerenders NotFoundPage separately, at
        // /__404-snapshot, specifically for this) rather than the homepage's own
        // snapshot: reusing /index.html here previously meant a non-JS crawler
        // hitting a dead URL saw full homepage content and an "index, follow"
        // robots meta baked into the static HTML, with only the HTTP status
        // (correctly 404) signaling otherwise. Real users still get the
        // client-rendered NotFoundPage either way once JS hydrates.
        const notFoundSnapshotRequest = new Request(new URL('/__404-snapshot/index.html', request.url).toString());
        return negotiateMarkdown(request, addSecurityHeaders(await env.ASSETS.fetch(notFoundSnapshotRequest), url.pathname, 404));
      }
      return negotiateMarkdown(request, addSecurityHeaders(assetResponse, url.pathname));
    }

    return new Response('Not found', { status: 404 });
  },
} satisfies ExportedHandler<Env>;

// Caps on user-controlled input forwarded to the (paid, per-token) Anthropic API.
// Without these, the per-IP rate limit alone doesn't bound cost — a single
// request can still carry an arbitrarily large payload.
const MAX_MESSAGE_LENGTH = 4000;
const MAX_HISTORY_MESSAGES = 20;
const MAX_HISTORY_MESSAGE_LENGTH = 4000;
const MAX_GENERATE_PROMPT_LENGTH = 4000;

function badRequest(error: string, corsHeaders: Record<string, string>): Response {
  return new Response(JSON.stringify({ error }), {
    status: 400,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

// Lead-form fields go to email (Resend) and/or the CRM webhook, not a paid
// per-token API, so we truncate rather than reject — an overlong paste
// shouldn't cost a real prospect their submission — but still bound the
// size of what gets stored/emailed per request.
const MAX_FIELD_LENGTH = 300;
const MAX_FREEFORM_LENGTH = 5000;
const MAX_VENTURE_FORM_JSON_LENGTH = 20_000;

function capLength(value: string, max: number): string {
  return value.length > max ? value.slice(0, max) : value;
}

function aiUpstreamError(action: 'chat' | 'generate', status: number, headers: Record<string, string>): Response {
  console.warn('AI provider request failed', { action, status });
  return new Response(JSON.stringify({ error: 'The AI service could not respond. Please try again.' }), {
    status: status === 429 ? 429 : 502,
    headers: { ...headers, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

async function handleChat(request: Request, env: Env, corsHeaders: Record<string, string>): Promise<Response> {
  const parsed = await parseJsonBody<{
    message: string;
    history?: AnthropicMessage[];
    csrf_token?: string;
    turnstile_token?: string;
  }>(request);

  if (!parsed.ok) {
    return new Response(JSON.stringify({ error: parsed.error }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const body = parsed.data;

  const message = typeof body.message === 'string' ? body.message : '';
  const history = Array.isArray(body.history) ? body.history : [];
  if (!message.trim()) return badRequest('Enter a message.', corsHeaders);

  if (message.length > MAX_MESSAGE_LENGTH) {
    return badRequest(`Message too long (max ${MAX_MESSAGE_LENGTH} characters).`, corsHeaders);
  }
  if (history.length > MAX_HISTORY_MESSAGES) {
    return badRequest(`Too much conversation history (max ${MAX_HISTORY_MESSAGES} messages).`, corsHeaders);
  }
  if (history.some(h => !h || !['user', 'assistant'].includes(h.role) ||
    typeof h.content !== 'string' || h.content.length > MAX_HISTORY_MESSAGE_LENGTH)) {
    return badRequest('Invalid conversation history.', corsHeaders);
  }

  // Validate and rotate CSRF token
  const csrfResult = await validateAndRotateCsrfToken(typeof body.csrf_token === 'string' ? body.csrf_token : null, env);
  if (!csrfResult.valid) {
    return new Response(JSON.stringify({ error: 'Invalid CSRF token. Please refresh and try again.' }), {
      status: 403,
      headers: { ...corsHeaders, 'Content-Type': 'application/json', 'X-CSRF-Token': csrfResult.newToken },
    });
  }

  // Each message is a paid model call, so it needs a fresh bot-check token.
  const botCheck = await rejectIfBot(request, env, body.turnstile_token, { ...corsHeaders, 'X-CSRF-Token': csrfResult.newToken });
  if (botCheck) return botCheck;

  const messages: AnthropicMessage[] = [...history,
    { role: 'user', content: message },
  ];

  const anthropicPayload: AnthropicPayload = {
    model: ANTHROPIC_DEFAULT_MODEL,
    max_tokens: ANTHROPIC_DEFAULT_MAX_TOKENS,
    messages,
    stream: true,
    system: buildChatInstructions(request.cf),
  };

  const anthropicRes = await fetch(ANTHROPIC_API_BASE, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': env.ANTHROPIC_API_KEY,
      'anthropic-version': ANTHROPIC_VERSION,
    },
    body: JSON.stringify(anthropicPayload),
  }).catch(() => null);

  if (!anthropicRes?.ok) {
    return aiUpstreamError('chat', anthropicRes?.status ?? 0, { ...corsHeaders, 'X-CSRF-Token': csrfResult.newToken });
  }

  return new Response(anthropicRes.body, {
    headers: {
      ...corsHeaders,
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'X-Accel-Buffering': 'no',
      'X-CSRF-Token': csrfResult.newToken,
    },
  });
}

async function handleGenerate(request: Request, env: Env, corsHeaders: Record<string, string>): Promise<Response> {
  const parsed = await parseJsonBody<{ prompt: string; turnstile_token?: string }>(request);
  if (!parsed.ok) {
    return new Response(JSON.stringify({ error: parsed.error }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const body = parsed.data;

  const prompt = typeof body.prompt === 'string' ? body.prompt : '';
  // The model is fixed server-side: letting a visitor pick one would let them
  // run the most expensive model on TrivianEdge's API key.
  const model = ANTHROPIC_DEFAULT_MODEL;

  if (!prompt.trim()) return badRequest('Enter a prompt.', corsHeaders);
  if (prompt.length > MAX_GENERATE_PROMPT_LENGTH) {
    return badRequest(`Prompt too long (max ${MAX_GENERATE_PROMPT_LENGTH} characters).`, corsHeaders);
  }

  const botCheck = await rejectIfBot(request, env, body.turnstile_token, corsHeaders);
  if (botCheck) return botCheck;

  const anthropicRes = await fetch(ANTHROPIC_API_BASE, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': env.ANTHROPIC_API_KEY,
      'anthropic-version': ANTHROPIC_VERSION,
    },
    body: JSON.stringify({
      model,
      max_tokens: ANTHROPIC_DEFAULT_MAX_TOKENS,
      messages: [{ role: 'user', content: prompt }],
    } satisfies AnthropicPayload),
  }).catch(() => null);

  if (!anthropicRes?.ok) {
    return aiUpstreamError('generate', anthropicRes?.status ?? 0, corsHeaders);
  }

  const data = await anthropicRes.json<{
    content?: Array<{ type: string; text?: string }>;
  }>();

  const text = data.content?.find(block => block.type === 'text')?.text ?? '';

  return new Response(JSON.stringify({ text }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}
async function handleEarlyAccess(request: Request, env: Env, corsHeaders: Record<string, string>): Promise<Response> {
  const parsed = await parseJsonBody<{ company?: string; email?: string; size?: string; csrf_token?: string; turnstile_token?: string }>(request);
  if (!parsed.ok) {
    return new Response(JSON.stringify({ success: false, error: parsed.error }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const body = parsed.data;
  if (isHoneypotTripped(body)) return honeypotResponse('early-access', corsHeaders);

  // Validate and rotate CSRF token
  const csrfResult = await validateAndRotateCsrfToken(body.csrf_token as string | null, env);
  if (!csrfResult.valid) {
    return new Response(JSON.stringify({ success: false, error: 'Invalid CSRF token. Please refresh and try again.' }), {
      status: 403,
      headers: { ...corsHeaders, 'Content-Type': 'application/json', 'X-CSRF-Token': csrfResult.newToken },
    });
  }

  const botCheck = await rejectIfBot(request, env, body.turnstile_token, { ...corsHeaders, 'X-CSRF-Token': csrfResult.newToken });
  if (botCheck) return botCheck;

  const company = capLength(typeof body.company === 'string' ? body.company.trim() : '', MAX_FIELD_LENGTH);
  const email = capLength(typeof body.email === 'string' ? body.email.trim() : '', MAX_FIELD_LENGTH);
  const size = capLength(typeof body.size === 'string' ? body.size.trim() : '', MAX_FIELD_LENGTH);

  if (!company || !email) {
    return new Response(JSON.stringify({ success: false, error: 'Company name and email are required.' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  // Validate email format before accepting the submission.
  if (!EMAIL_RE.test(email)) {
    return new Response(JSON.stringify({ success: false, error: 'Please provide a valid email address.' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  // Send notification email via Resend API
  if (env.RESEND_API_KEY) {
    // Defang links and HTML-escape all user-supplied values before they go into the email.
    const assessment = assessSubmission([company, size]);
    const safeCompany = safeCell(company);
    const safeEmail = escapeHtml(email);
    const safeSize = safeCell(size);

    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${env.RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: 'Trivian Aria <aria@trivianedge.com>',
        to: ['kevin.v@trivianedge.com'],
        subject: submissionSubject(assessment, 'New Early Access Request', email, company),
        html: `
          ${submissionWarningHtml(assessment)}
          <h2>New Early Access Request</h2>
          <table cellpadding="8" style="border-collapse:collapse">
            <tr><td><strong>Company</strong></td><td>${safeCompany}</td></tr>
            <tr><td><strong>Email</strong></td><td>${safeEmail}</td></tr>
            <tr><td><strong>Company Size</strong></td><td>${safeSize}</td></tr>
          </table>
        `,
      }),
    });

    if (!resendRes.ok) {
      console.error('[Trivian Worker] Resend API error:', resendRes.status);
      return new Response(JSON.stringify({ success: false, error: 'Failed to send notification. Please try again.' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
  }

  return new Response(JSON.stringify({ success: true }), {
    status: 200,
    headers: { ...corsHeaders, 'Content-Type': 'application/json', 'X-CSRF-Token': csrfResult.newToken },
  });
}

async function handleInquiry(request: Request, env: Env, corsHeaders: Record<string, string>, ctx: ExecutionContext): Promise<Response> {
  const parsed = await parseJsonBody<{
    name?: string;
    company?: string;
    email?: string;
    need?: string;
    source?: string;
    inquiry_id?: string;
    timeline?: string;
    companySize?: string;
    headcount?: string;
    market?: string;
    budget?: string;
    message?: string;
    csrf_token?: string;
    turnstile_token?: string;
    meta_event_id?: string;
  }>(request);
  if (!parsed.ok) {
    return new Response(JSON.stringify({ success: false, error: parsed.error }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const body = parsed.data;
  if (isHoneypotTripped(body)) return honeypotResponse('inquiry', corsHeaders, { inquiryId: crypto.randomUUID() });

  // Validate and rotate CSRF token
  const csrfResult = await validateAndRotateCsrfToken(body.csrf_token as string | null, env);
  if (!csrfResult.valid) {
    return new Response(JSON.stringify({ success: false, error: 'Invalid CSRF token. Please refresh and try again.' }), {
      status: 403,
      headers: { ...corsHeaders, 'Content-Type': 'application/json', 'X-CSRF-Token': csrfResult.newToken },
    });
  }

  const botCheck = await rejectIfBot(request, env, body.turnstile_token, { ...corsHeaders, 'X-CSRF-Token': csrfResult.newToken });
  if (botCheck) return botCheck;

  const name = capLength(typeof body.name === 'string' ? body.name.trim() : '', MAX_FIELD_LENGTH);
  const company = capLength(typeof body.company === 'string' ? body.company.trim() : '', MAX_FIELD_LENGTH);
  const email = capLength(typeof body.email === 'string' ? body.email.trim() : '', MAX_FIELD_LENGTH);
  const need = capLength(typeof body.need === 'string' ? body.need.trim() : '', MAX_FIELD_LENGTH);
  const source = capLength(typeof body.source === 'string' ? body.source.trim() : '', MAX_FIELD_LENGTH);
  const timeline = capLength(typeof body.timeline === 'string' ? body.timeline.trim() : '', MAX_FIELD_LENGTH);
  const companySize = capLength(typeof body.companySize === 'string' ? body.companySize.trim() : '', MAX_FIELD_LENGTH);
  const headcount = capLength(typeof body.headcount === 'string' ? body.headcount.trim() : '', MAX_FIELD_LENGTH);
  const market = capLength(typeof body.market === 'string' ? body.market.trim() : '', MAX_FIELD_LENGTH);
  const budget = capLength(typeof body.budget === 'string' ? body.budget.trim() : '', MAX_FIELD_LENGTH);
  const message = capLength(typeof body.message === 'string' ? body.message.trim() : '', MAX_FREEFORM_LENGTH);

  if (!name || !company || !email) {
    return new Response(JSON.stringify({ success: false, error: 'Name, company, and email are required.' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json', 'X-CSRF-Token': csrfResult.newToken },
    });
  }

  if (!EMAIL_RE.test(email)) {
    return new Response(JSON.stringify({ success: false, error: 'Please provide a valid email address.' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json', 'X-CSRF-Token': csrfResult.newToken },
    });
  }

  if (!env.RESEND_API_KEY) {
    console.error('[Trivian Worker] RESEND_API_KEY missing for inquiry');
    return new Response(JSON.stringify({ success: false, error: 'The inquiry form is temporarily unavailable. Please email kevin.v@trivianedge.com.' }), {
      status: 503,
      headers: { ...corsHeaders, 'Content-Type': 'application/json', 'X-CSRF-Token': csrfResult.newToken },
    });
  }

  const inquiryId = typeof body.inquiry_id === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(body.inquiry_id)
    ? body.inquiry_id
    : crypto.randomUUID();

  try {
    // Everything here was typed by a visitor (today's phishing came in with
    // company "Microsoft 365" and a short link), so links are made
    // unclickable, every value is HTML-escaped, and the subject is flagged.
    const assessment = assessSubmission([name, company, need, source, timeline, companySize, headcount, market, budget, message]);
    const safeName = safeCell(name);
    const safeCompany = safeCell(company);
    const safeEmail = escapeHtml(email);
    const safeNeed = safeCell(need);
    const safeTimeline = safeCell(timeline);
    const safeCompanySize = safeCell(companySize);
    const safeHeadcount = safeCell(headcount);
    const safeMarket = safeCell(market);
    const safeBudget = safeCell(budget);
    const safeMessage = safeCell(message);

    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${env.RESEND_API_KEY}`,
        'Idempotency-Key': `inquiry/${inquiryId}`,
      },
      body: JSON.stringify({
        from: 'TrivianEdge <inquiry@trivianedge.com>',
        to: ['kevin.v@trivianedge.com'],
        reply_to: email,
        subject: submissionSubject(assessment, 'New inquiry', email, company),
        html: `
          ${submissionWarningHtml(assessment)}
          <h2>New inquiry request</h2>
          <table cellpadding="8" style="border-collapse:collapse">
            <tr><td><strong>Name</strong></td><td>${safeName}</td></tr>
            <tr><td><strong>Company</strong></td><td>${safeCompany}</td></tr>
            <tr><td><strong>Email</strong></td><td>${safeEmail}</td></tr>
            <tr><td><strong>Need</strong></td><td>${safeNeed || 'Not specified'}</td></tr>
            <tr><td><strong>Inquiry source</strong></td><td>${safeCell(source) || 'Not specified'}</td></tr>
            <tr><td><strong>Timeline</strong></td><td>${safeTimeline || 'Not specified'}</td></tr>
            <tr><td><strong>Company size</strong></td><td>${safeCompanySize || 'Not specified'}</td></tr>
            <tr><td><strong>Headcount needed</strong></td><td>${safeHeadcount || 'Not specified'}</td></tr>
            <tr><td><strong>Country / market</strong></td><td>${safeMarket || 'Not specified'}</td></tr>
            <tr><td><strong>Estimated monthly budget</strong></td><td>${safeBudget || 'Not specified'}</td></tr>
            <tr><td><strong>Message</strong></td><td style="white-space:pre-wrap">${safeMessage || 'No message provided'}</td></tr>
          </table>
        `,
      }),
    });

    if (!resendRes.ok) {
      console.error('[Trivian Worker] Inquiry email error:', resendRes.status);
      return new Response(JSON.stringify({ success: false, error: 'Failed to send your inquiry. Please try again.' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json', 'X-CSRF-Token': csrfResult.newToken },
      });
    }
  } catch (error) {
    console.error('[Trivian Worker] Inquiry notification failed:', error);
    return new Response(JSON.stringify({ success: false, error: 'We could not confirm receipt. Please try again or email kevin.v@trivianedge.com.' }), {
      status: 502,
      headers: { ...corsHeaders, 'Content-Type': 'application/json', 'X-CSRF-Token': csrfResult.newToken },
    });
  }

  // The client only sends meta_event_id when the visitor granted marketing
  // consent; it's the same ID the browser pixel uses, so Meta dedupes the pair.
  const metaEventId = typeof body.meta_event_id === 'string' ? body.meta_event_id.trim() : '';
  if (env.META_CAPI_TOKEN && META_EVENT_ID_RE.test(metaEventId)) {
    ctx.waitUntil(sendMetaLead(request, env, { eventId: metaEventId, email, name }));
  }

  const services = ['Add an offshore specialist', 'Build a dedicated offshore team', 'Develop bespoke software',
    'Outsource a job or team', 'Talent sourcing', 'AI development', 'Mobile app', 'Website',
    'Microsoft or Google cloud services', 'Something else'];
  const sources = ['/', '/contact', '/proof', '/proof#story-capricorn-college', '/proof#story-trivianknot',
    '/services/staff-augmentation', '/services/dedicated-offshore-teams', '/services/it-outsourcing', '/offshore-bookkeepers-australia', '/offshore-accounting-staff-us-canada', '/dental-skin-clinic-staff-australia',
    '/#need-team', '/#need-software', DEDICATED_TEAM_GUIDE_PATH];
  const sourcePath = source.split('#')[0];
  const analyticsSource = sources.includes(source) ? source : sources.includes(sourcePath) ? sourcePath : 'other';
  const analyticsService = services.includes(need) ? need : 'other';

  // Logs let production count accepted inquiries by path without storing contact details.
  console.log({ event: 'inquiry_accepted', inquiryId, source: analyticsSource, service: analyticsService });
  if (env.ANALYTICS_KV) {
    ctx.waitUntil(env.ANALYTICS_KV.put(`inquiry_accepted:${inquiryId}`, JSON.stringify({
      service: analyticsService,
      source: analyticsSource,
    }), { expirationTtl: 180 * 24 * 60 * 60 }).catch(error => {
      console.error('[Trivian Worker] Inquiry count update failed:', error);
    }));
  }

  return new Response(JSON.stringify({ success: true, inquiryId }), {
    status: 200,
    headers: { ...corsHeaders, 'Content-Type': 'application/json', 'X-CSRF-Token': csrfResult.newToken },
  });
}

// ---------------------------------------------------------------------------
// Meta Conversions API. Pixel 2923354974693991 is the dataset in the
// TrivianEdge Inc. Business account; utils/metaPixel.ts fires the browser half.
// ---------------------------------------------------------------------------
const META_PIXEL_ID = '2923354974693991';
const META_GRAPH_VERSION = 'v23.0';
const META_EVENT_ID_RE = /^[0-9a-f-]{36}$/i;

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function readCookie(request: Request, name: string): string | undefined {
  const match = (request.headers.get('Cookie') ?? '').match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return match?.[1];
}

async function sendMetaLead(
  request: Request,
  env: Env,
  lead: { eventId: string; email: string; name: string },
): Promise<void> {
  try {
    // Meta wants identifiers normalised (trimmed, lowercase) before hashing.
    // The chat assistant sends a placeholder name when it has none; don't hash that.
    const realName = lead.name === 'Aria chat visitor' ? '' : lead.name;
    const [firstName, ...rest] = realName.toLowerCase().split(/\s+/).filter(Boolean);
    const lastName = rest.join('');
    const userData: Record<string, unknown> = {
      em: [await sha256Hex(lead.email.toLowerCase())],
      client_ip_address: request.headers.get('CF-Connecting-IP') ?? undefined,
      client_user_agent: request.headers.get('User-Agent') ?? undefined,
      fbp: readCookie(request, '_fbp'),
      fbc: readCookie(request, '_fbc'),
    };
    if (firstName) userData.fn = [await sha256Hex(firstName)];
    if (lastName) userData.ln = [await sha256Hex(lastName)];

    const payload: Record<string, unknown> = {
      data: [{
        event_name: 'Lead',
        event_time: Math.floor(Date.now() / 1000),
        event_id: lead.eventId,
        action_source: 'website',
        event_source_url: request.headers.get('Referer') ?? 'https://www.trivianedge.com/',
        user_data: userData,
      }],
    };
    if (env.META_CAPI_TEST_EVENT_CODE) payload.test_event_code = env.META_CAPI_TEST_EVENT_CODE;

    const res = await fetch(
      `https://graph.facebook.com/${META_GRAPH_VERSION}/${META_PIXEL_ID}/events?access_token=${encodeURIComponent(env.META_CAPI_TOKEN ?? '')}`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) },
    );
    if (!res.ok) console.error('[Trivian Worker] Meta CAPI error:', res.status);
  } catch (err) {
    // Never let ad tracking affect the lead itself.
    console.error('[Trivian Worker] Meta CAPI failed:', err);
  }
}

async function handleAnalyticsEvent(request: Request, env: Env, corsHeaders: Record<string, string>): Promise<Response> {
  const parsed = await parseJsonBody<AnalyticsEventBody>(request);
  if (!parsed.ok) {
    return new Response(JSON.stringify({ success: false, error: parsed.error }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const body = parsed.data;
  const event = typeof body.event === 'string' ? body.event.trim() : '';
  const payload = body.payload && typeof body.payload === 'object' ? body.payload : {};
  const sessionId = typeof body.sessionId === 'string' ? body.sessionId : 'unknown';

  if (!event) {
    return new Response(JSON.stringify({ success: false, error: 'event is required' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const requestIp = request.headers.get('CF-Connecting-IP') ?? 'unknown';
  const record = {
    event,
    payload,
    sessionId,
    ip: anonymizeIp(requestIp),
    ua: request.headers.get('User-Agent') ?? 'unknown',
    ts: new Date().toISOString(),
  };

  await persistEvent(env, 'analytics', record);

  return new Response(JSON.stringify({ success: true }), {
    status: 200,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

async function handleAnalyticsMetric(request: Request, env: Env, corsHeaders: Record<string, string>): Promise<Response> {
  interface MetricBody {
    type?: string;
    metric?: string;
    value?: number;
    rating?: string;
    url?: string;
    userAgent?: string;
    timestamp?: number;
  }

  const parsed = await parseJsonBody<MetricBody>(request);
  if (!parsed.ok) {
    return new Response(JSON.stringify({ success: false, error: parsed.error }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const body = parsed.data;
  const metric = typeof body.metric === 'string' ? body.metric.trim() : '';

  if (!metric) {
    return new Response(JSON.stringify({ success: false, error: 'metric is required' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const requestIp = request.headers.get('CF-Connecting-IP') ?? 'unknown';
  const record = {
    type: 'performance_metric',
    metric,
    value: typeof body.value === 'number' ? body.value : 0,
    rating: typeof body.rating === 'string' ? body.rating : 'unknown',
    url: typeof body.url === 'string' ? body.url : 'unknown',
    ip: anonymizeIp(requestIp),
    ua: request.headers.get('User-Agent') ?? 'unknown',
    ts: new Date().toISOString(),
  };

  await persistEvent(env, 'metrics', record);

  return new Response(JSON.stringify({ success: true }), {
    status: 200,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

async function handleAnalyticsBatch(request: Request, env: Env, corsHeaders: Record<string, string>): Promise<Response> {
  interface BatchBody {
    type?: string;
    events?: Array<{ eventName?: string; properties?: Record<string, unknown> }>;
    timestamp?: number;
  }

  const parsed = await parseJsonBody<BatchBody>(request);
  if (!parsed.ok) {
    return new Response(JSON.stringify({ success: false, error: parsed.error }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const body = parsed.data;
  const events = Array.isArray(body.events) ? body.events : [];

  if (events.length === 0) {
    return new Response(JSON.stringify({ success: false, error: 'events array is required and must not be empty' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const requestIp = request.headers.get('CF-Connecting-IP') ?? 'unknown';
  const timestamp = new Date().toISOString();

  for (const event of events) {
    const record = {
      type: 'batch_event',
      eventName: typeof event.eventName === 'string' ? event.eventName : 'unknown',
      properties: event.properties && typeof event.properties === 'object' ? event.properties : {},
      ip: anonymizeIp(requestIp),
      ua: request.headers.get('User-Agent') ?? 'unknown',
      ts: timestamp,
    };
    await persistEvent(env, 'analytics', record);
  }

  return new Response(JSON.stringify({ success: true, eventsProcessed: events.length }), {
    status: 200,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

async function handleVentureSubmit(request: Request, env: Env, corsHeaders: Record<string, string>): Promise<Response> {
  const parsed = await parseJsonBody<VentureSubmissionBody>(request);
  if (!parsed.ok) {
    return new Response(JSON.stringify({ success: false, error: parsed.error }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const body = parsed.data;
  if (isHoneypotTripped(body) || isHoneypotTripped(body.form)) {
    return honeypotResponse('venture-submit', corsHeaders, { qualified: false });
  }

  // Validate and rotate CSRF token
  const csrfResult = await validateAndRotateCsrfToken(body.csrf_token as string | null, env);
  if (!csrfResult.valid) {
    return new Response(JSON.stringify({ success: false, error: 'Invalid CSRF token. Please refresh and try again.' }), {
      status: 403,
      headers: { ...corsHeaders, 'Content-Type': 'application/json', 'X-CSRF-Token': csrfResult.newToken },
    });
  }

  const botCheck = await rejectIfBot(request, env, body.turnstile_token, { ...corsHeaders, 'X-CSRF-Token': csrfResult.newToken });
  if (botCheck) return botCheck;

  const form = body.form && typeof body.form === 'object' ? body.form : {};
  // The whole form is stored and emailed, so bound its size like the other lead forms.
  if (JSON.stringify(form).length > MAX_VENTURE_FORM_JSON_LENGTH) {
    return badRequest('The submission is too long. Please shorten your answers.', corsHeaders);
  }
  const score = typeof body.score === 'number' ? body.score : 0;
  const tier = capLength(typeof body.tier === 'string' ? body.tier : 'Unknown', MAX_FIELD_LENGTH);
  const locale = capLength(typeof body.locale === 'string' ? body.locale : 'en-CA', MAX_FIELD_LENGTH);
  const timezone = capLength(typeof body.timezone === 'string' ? body.timezone : 'UTC', MAX_FIELD_LENGTH);

  const name = capLength(typeof form.fullName === 'string' ? form.fullName.trim() : '', MAX_FIELD_LENGTH);
  const email = capLength(typeof form.email === 'string' ? form.email.trim() : '', MAX_FIELD_LENGTH);
  const company = capLength(typeof form.company === 'string' ? form.company.trim() : '', MAX_FIELD_LENGTH);

  if (!name || !email || !company) {
    return new Response(JSON.stringify({ success: false, error: 'fullName, email, and company are required' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  if (!EMAIL_RE.test(email)) {
    return new Response(JSON.stringify({ success: false, error: 'Please provide a valid email address.' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const requestIp = request.headers.get('CF-Connecting-IP') ?? 'unknown';
  const booking = buildBookingLinks(name, email, locale, timezone);
  const qualified = score >= 82;
  const submissionRecord = {
    name,
    email,
    company,
    tier,
    score,
    qualified,
    locale,
    timezone,
    form,
    booking,
    ip: anonymizeIp(requestIp),
    ts: new Date().toISOString(),
  };

  await persistEvent(env, 'venture_submission', submissionRecord);

  let crm: { attempted: boolean; success: boolean; status?: number } = { attempted: false, success: false };
  const notification = await sendVentureSubmissionEmail(env, {
    name,
    email,
    company,
    score,
    tier,
    qualified,
    locale,
    timezone,
    form,
    booking,
  });

  await persistEvent(env, 'venture_email_notification', {
    attempted: notification.attempted,
    success: notification.success,
    status: notification.status ?? 0,
    leadEmail: email,
    company,
    ts: new Date().toISOString(),
  });

  if (qualified && env.CRM_WEBHOOK_URL) {
    const crmPayload: CrmWebhookPayload = {
      pipeline: 'venture_studio',
      stage: 'qualified_submission',
      lead: { name, email, company },
      qualification: { score, tier, qualified, locale, timezone },
      booking,
      metadata: {
        source: 'trivianedge_site',
        submittedAt: new Date().toISOString(),
      },
      form,
    };

    crm.attempted = true;
    const crmRes = await sendCrmWebhook(env, crmPayload);
    crm.success = crmRes.ok;
    crm.status = crmRes.status;

    await persistEvent(env, 'crm_handoff', {
      success: crmRes.ok,
      status: crmRes.status,
      leadEmail: email,
      score,
      signatureEnabled: crmRes.signatureEnabled,
      ts: new Date().toISOString(),
    });

    if (!crmRes.ok) {
      await enqueueCrmRetry(env, crmPayload, crmRes.error ?? `status_${crmRes.status}`, 0);
      await persistEvent(env, 'crm_retry_enqueued', {
        leadEmail: email,
        score,
        reason: crmRes.error ?? `status_${crmRes.status}`,
        ts: new Date().toISOString(),
      });
    }
  }

  return new Response(
    JSON.stringify({
      success: true,
      qualified,
      booking,
      crm,
      notification,
    }),
    {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json', 'X-CSRF-Token': csrfResult.newToken },
    },
  );
}

async function handleAdminVentureStats(request: Request, env: Env, corsHeaders: Record<string, string>): Promise<Response> {
  if (!(await isAdminAuthorized(request, env))) {
    return new Response(JSON.stringify({ success: false, error: 'Unauthorized' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  // Check security thresholds on every admin access
  await checkAndAlertSecurityThresholds(env);

  const retryCycle = await processDueCrmRetries(env, 10);
  const stats = await buildAdminStats(env);

  return new Response(JSON.stringify({ success: true, retryCycle, stats }), {
    status: 200,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

// Shared submission endpoint: propagates to all participating engines
// (Bing, Yandex, Naver, Seznam, Yep) from a single POST.
const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';
const INDEXNOW_KEY = 'b60b3c2124cf4a91828dc2e07ce295aa';
const INDEXNOW_KEY_LOCATION = `https://www.trivianedge.com/${INDEXNOW_KEY}.txt`;

// Body may optionally include { urlList: string[] } to submit specific pages;
// with no body (or an empty list) it resubmits every URL in the live sitemap.
async function handleIndexNowSubmit(request: Request, env: Env, corsHeaders: Record<string, string>): Promise<Response> {
  if (!(await isAdminAuthorized(request, env))) {
    return new Response(JSON.stringify({ success: false, error: 'Unauthorized' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  let urlList: string[] = [];
  try {
    const body = (await request.json()) as { urlList?: unknown };
    if (Array.isArray(body?.urlList)) {
      urlList = body.urlList.filter((u): u is string => typeof u === 'string');
    }
  } catch {
    // No/invalid JSON body — fall back to the sitemap below.
  }

  if (urlList.length === 0) {
    if (!env.ASSETS) {
      return new Response(JSON.stringify({ success: false, error: 'No urlList given and sitemap unavailable' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const sitemapResponse = await env.ASSETS.fetch(new Request(new URL('/sitemap.xml', request.url).toString()));
    const sitemapXml = await sitemapResponse.text();
    urlList = [...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  }

  if (urlList.length === 0) {
    return new Response(JSON.stringify({ success: false, error: 'No URLs to submit' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const indexNowResponse = await fetch(INDEXNOW_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({
      host: 'www.trivianedge.com',
      key: INDEXNOW_KEY,
      keyLocation: INDEXNOW_KEY_LOCATION,
      urlList,
    }),
  });

  return new Response(
    JSON.stringify({
      success: indexNowResponse.ok,
      status: indexNowResponse.status,
      submittedCount: urlList.length,
    }),
    { status: indexNowResponse.ok ? 200 : 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
  );
}

async function handleSecurityHealth(request: Request, env: Env, corsHeaders: Record<string, string>): Promise<Response> {
  if (!(await isAdminAuthorized(request, env))) {
    return new Response(JSON.stringify({ success: false, error: 'Unauthorized' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  // Check and alert on security thresholds
  await checkAndAlertSecurityThresholds(env);

  // Build and return security health check
  const health = await buildSecurityHealthCheck(env);

  return new Response(JSON.stringify({ success: true, health }), {
    status: 200,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

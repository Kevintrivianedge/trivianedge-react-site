// Bot and phishing defences for the public forms served by src/worker.ts.
//
// Kept free of Worker-only types so the same helpers can be unit tested in
// Node and type-checked by both tsconfig files.

/** Cloudflare Turnstile's server-side verification endpoint. */
export const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

/**
 * Name of the hidden honeypot field the public forms render. People never see
 * or fill it; form-filling bots usually do.
 */
export const HONEYPOT_FIELD = 'company_website';

export type TurnstileResult =
  | { ok: true; skipped: boolean }
  | { ok: false; reason: 'missing-token' | 'invalid-token' | 'verify-unavailable' };

let warnedMissingSecret = false;

/**
 * Checks a Turnstile token with Cloudflare. When no secret is configured the
 * check is skipped (with a one-time warning per isolate), so the forms keep
 * working until the keys are created.
 */
export async function verifyTurnstile(
  token: unknown,
  secret: string | undefined,
  remoteIp: string | null,
  fetchImpl: typeof fetch = fetch,
): Promise<TurnstileResult> {
  if (!secret) {
    if (!warnedMissingSecret) {
      console.warn('[Trivian Worker] TURNSTILE_SECRET_KEY is not set, so the bot check is skipped.');
      warnedMissingSecret = true;
    }
    return { ok: true, skipped: true };
  }

  if (typeof token !== 'string' || !token.trim() || token.length > 2048) {
    return { ok: false, reason: 'missing-token' };
  }

  const form = new URLSearchParams();
  form.set('secret', secret);
  form.set('response', token.trim());
  if (remoteIp && remoteIp !== 'unknown') form.set('remoteip', remoteIp);

  try {
    const res = await fetchImpl(TURNSTILE_VERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      console.error('[Trivian Worker] Turnstile verification returned', res.status);
      return { ok: false, reason: 'verify-unavailable' };
    }
    const data = (await res.json()) as { success?: boolean; 'error-codes'?: string[] };
    if (data.success === true) return { ok: true, skipped: false };
    console.warn('[Trivian Worker] Turnstile token rejected', { codes: data['error-codes'] ?? [] });
    return { ok: false, reason: 'invalid-token' };
  } catch (error) {
    console.error('[Trivian Worker] Turnstile verification failed:', error);
    return { ok: false, reason: 'verify-unavailable' };
  }
}

/** Friendly message for each failed bot check. */
export function turnstileErrorMessage(reason: 'missing-token' | 'invalid-token' | 'verify-unavailable'): string {
  if (reason === 'verify-unavailable') {
    return 'We could not run the security check just now. Please try again in a minute, or email kevin.v@trivianedge.com.';
  }
  return 'Please complete the quick security check on the form, then try again.';
}

/** True when the hidden honeypot field came back filled in. */
export function isHoneypotTripped(body: unknown): boolean {
  if (!body || typeof body !== 'object') return false;
  const value = (body as Record<string, unknown>)[HONEYPOT_FIELD];
  return typeof value === 'string' ? value.trim().length > 0 : value != null && value !== false;
}

// ---------------------------------------------------------------------------
// Making emailed submissions safe to read.
// ---------------------------------------------------------------------------

// Scheme links, www. links, and bare domains (with or without a path), e.g.
// https://x.com/a, www.x.com, bit.ly/abc, login-microsoft.com.
const URL_RE = /\b(?:(?:https?|ftp):\/\/[^\s<>"']+|www\.[^\s<>"']+|[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,24}\b(?:\/[^\s<>"']*)?)/gi;

const EMAIL_LIKE_RE = /[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,24}\b/gi;

const SHORTENER_HOSTS = [
  'bit.ly', 'bitly.com', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'is.gd', 'buff.ly', 'rebrand.ly',
  'cutt.ly', 'shorturl.at', 'tiny.cc', 'rb.gy', 's.id', 't.ly', 'lnkd.in', 'shorte.st', 'v.gd', 'bl.ink',
  'short.io', 'tiny.one', 'qrco.de', 'linktr.ee', 'surl.li', 'gg.gg', 'clck.ru',
];

const PHISHING_PHRASES: RegExp[] = [
  /\bpass(?:word|code|wd)\b/i,
  /\bverify (?:your|the) (?:account|identity|email|mailbox|login|details)\b/i,
  /\bconfirm (?:your|the) (?:account|identity|email|mailbox|login|details)\b/i,
  /\bsign[\s-]?in\b/i,
  /\blog[\s-]?in\b/i,
  /\bsecurity (?:alert|notice|warning|team)\b/i,
  /\b(?:account|mailbox) (?:suspended|locked|disabled|deactivat\w*|expir\w*)\b/i,
  /\bunusual (?:activity|sign[\s-]?in)\b/i,
  /\b(?:microsoft|office) ?365\b/i,
  /\boutlook (?:account|security|team)\b/i,
  /\bone[\s-]?time (?:code|password)\b/i,
  /\b2fa\b|\bmfa\b/i,
  /\b(?:gift ?card|wire transfer|bank details|crypto(?:currency)? wallet|seed phrase)\b/i,
];

export type SubmissionAssessment = {
  hasLinks: boolean;
  hasShortener: boolean;
  phishingPhrases: boolean;
  /** "[Possible phishing] " / "[Check: contains links] " / "" */
  subjectPrefix: string;
};

function hostOf(match: string): string {
  return match
    .replace(/^(?:https?|ftp):\/\//i, '')
    .split(/[/?#:]/)[0]
    .replace(/^www\./i, '')
    .toLowerCase();
}

/** Looks through every visitor-typed field for links and phishing wording. */
export function assessSubmission(values: Array<string | undefined>): SubmissionAssessment {
  const text = values
    .filter((v): v is string => typeof v === 'string' && v.length > 0)
    .join('\n')
    // A visitor's own email address is not a link.
    .replace(EMAIL_LIKE_RE, ' ');
  const links = text.match(URL_RE) ?? [];
  const hasLinks = links.length > 0;
  const hasShortener = links.some(link => SHORTENER_HOSTS.includes(hostOf(link)));
  const phishingPhrases = PHISHING_PHRASES.some(re => re.test(text));
  const subjectPrefix = hasShortener || phishingPhrases
    ? '[Possible phishing] '
    : hasLinks ? '[Check: contains links] ' : '';
  return { hasLinks, hasShortener, phishingPhrases, subjectPrefix };
}

/**
 * Turns links into text that mail apps will not make clickable:
 * https://evil.com/x -> hxxps://evil[.]com/x, bit.ly/abc -> bit[.]ly/abc.
 * Escape for HTML after calling this.
 */
export function defangLinks(value: string): string {
  return value.replace(URL_RE, (match) => {
    const withScheme = match.replace(/^(h)tt(ps?:\/\/)/i, (_m, h: string, rest: string) => `${h}xx${rest}`);
    const schemeEnd = withScheme.indexOf('://');
    const start = schemeEnd >= 0 ? schemeEnd + 3 : 0;
    return withScheme.slice(0, start) + withScheme.slice(start).replace(/\./g, '[.]');
  });
}

/**
 * Email subjects are plain text: no line breaks or control characters, capped,
 * links defanged (pass defang=false for an already-validated email address).
 */
export function plainSubjectPart(value: string, max = 80, defang = true): string {
  // eslint-disable-next-line no-control-regex
  const flat = value.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
  const defanged = defang ? defangLinks(flat) : flat;
  return defanged.length > max ? `${defanged.slice(0, max - 1)}…` : defanged;
}

/** Warning block placed at the top of an emailed submission. Static HTML only. */
export function submissionWarningHtml(assessment: SubmissionAssessment): string {
  const notice =
    '<p style="margin:0 0 12px;padding:10px 12px;border:1px solid #d0d7de;border-radius:6px;background:#f6f8fa;color:#24292f;font-size:13px">' +
    'Everything below was typed by a website visitor. It is not from TrivianEdge, Microsoft or any other company, ' +
    'even if it says so. Links have been turned into plain text on purpose.</p>';
  if (!assessment.phishingPhrases && !assessment.hasShortener) return notice;
  return (
    '<p style="margin:0 0 12px;padding:10px 12px;border:1px solid #cf222e;border-radius:6px;background:#ffebe9;color:#82071e;font-size:14px">' +
    '<strong>This message looks like phishing.</strong> It mentions passwords, sign-in, account checks or uses a short link. ' +
    'Do not open any link from it and never enter a password because of it.</p>' +
    notice
  );
}

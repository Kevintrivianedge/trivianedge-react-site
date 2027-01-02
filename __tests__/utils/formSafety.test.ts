// @vitest-environment node

import { describe, expect, it, vi } from 'vitest';
import {
  TURNSTILE_VERIFY_URL,
  assessSubmission,
  defangLinks,
  isHoneypotTripped,
  plainSubjectPart,
  submissionWarningHtml,
  verifyTurnstile,
} from '../../src/formSafety';

describe('defangLinks', () => {
  it('turns scheme links, www links and bare domains into plain text', () => {
    expect(defangLinks('Go to https://login.example.com/verify?x=1 now'))
      .toBe('Go to hxxps://login[.]example[.]com/verify?x=1 now');
    expect(defangLinks('http://a.io')).toBe('hxxp://a[.]io');
    expect(defangLinks('see www.example.org')).toBe('see www[.]example[.]org');
    expect(defangLinks('short bit.ly/3abc')).toBe('short bit[.]ly/3abc');
  });

  it('leaves ordinary text alone', () => {
    expect(defangLinks('We need 5 people, e.g. support staff, budget $5,000-$15,000.'))
      .toBe('We need 5 people, e.g. support staff, budget $5,000-$15,000.');
  });
});

describe('assessSubmission', () => {
  it('flags the Microsoft 365 password phish as possible phishing', () => {
    const result = assessSubmission([
      'Microsoft 365 Security',
      'Microsoft 365',
      'Your mailbox password expires today. Verify your account at https://bit.ly/abc123',
    ]);
    expect(result.hasLinks).toBe(true);
    expect(result.hasShortener).toBe(true);
    expect(result.phishingPhrases).toBe(true);
    expect(result.subjectPrefix).toBe('[Possible phishing] ');
  });

  it('marks ordinary links for a check and leaves plain inquiries unmarked', () => {
    expect(assessSubmission(['Acme', 'Our site is https://acme.example']).subjectPrefix)
      .toBe('[Check: contains links] ');
    expect(assessSubmission(['Acme', 'We need two offshore bookkeepers from March.']).subjectPrefix).toBe('');
  });

  it('does not count a visitor email address as a link', () => {
    expect(assessSubmission(['Reach me at jane@acme.example please']).hasLinks).toBe(false);
  });
});

describe('plainSubjectPart', () => {
  it('removes line breaks, defangs links and caps length', () => {
    expect(plainSubjectPart('Evil\r\nBcc: x@evil.com')).toBe('Evil Bcc: x@evil[.]com');
    expect(plainSubjectPart('jane@acme.example', 80, false)).toBe('jane@acme.example');
    expect(plainSubjectPart('a'.repeat(200), 10)).toHaveLength(10);
  });
});

describe('submissionWarningHtml', () => {
  it('adds a phishing warning only when the text looks like phishing', () => {
    expect(submissionWarningHtml(assessSubmission(['password reset at bit.ly/x']))).toContain('looks like phishing');
    expect(submissionWarningHtml(assessSubmission(['hello']))).not.toContain('looks like phishing');
  });
});

describe('isHoneypotTripped', () => {
  it('is only tripped by a filled honeypot field', () => {
    expect(isHoneypotTripped({ company_website: 'https://spam.example' })).toBe(true);
    expect(isHoneypotTripped({ company_website: '  ' })).toBe(false);
    expect(isHoneypotTripped({ name: 'Jane' })).toBe(false);
    expect(isHoneypotTripped(null)).toBe(false);
  });
});

describe('verifyTurnstile', () => {
  it('skips the check when no secret is configured', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const fetchMock = vi.fn();
    expect(await verifyTurnstile(undefined, undefined, null, fetchMock)).toEqual({ ok: true, skipped: true });
    expect(fetchMock).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('rejects a missing token without calling Cloudflare', async () => {
    const fetchMock = vi.fn();
    expect(await verifyTurnstile('', 'secret', null, fetchMock)).toEqual({ ok: false, reason: 'missing-token' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends the secret, token and visitor IP to siteverify', async () => {
    const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
      const form = new URLSearchParams(String(init.body));
      expect(form.get('secret')).toBe('test-secret');
      expect(form.get('response')).toBe('token-1');
      expect(form.get('remoteip')).toBe('203.0.113.9');
      return Response.json({ success: true });
    });
    const result = await verifyTurnstile('token-1', 'test-secret', '203.0.113.9', fetchMock as unknown as typeof fetch);
    expect(result).toEqual({ ok: true, skipped: false });
    expect(fetchMock).toHaveBeenCalledWith(TURNSTILE_VERIFY_URL, expect.objectContaining({ method: 'POST' }));
  });

  it('rejects tokens Cloudflare does not accept, and fails closed when it cannot be reached', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const rejected = vi.fn(async () => Response.json({ success: false, 'error-codes': ['invalid-input-response'] }));
    expect(await verifyTurnstile('bad', 's', null, rejected as unknown as typeof fetch))
      .toEqual({ ok: false, reason: 'invalid-token' });
    const down = vi.fn(async () => { throw new Error('network'); });
    expect(await verifyTurnstile('t', 's', null, down as unknown as typeof fetch))
      .toEqual({ ok: false, reason: 'verify-unavailable' });
    vi.restoreAllMocks();
  });
});

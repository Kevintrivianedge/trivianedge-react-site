// @vitest-environment node

import { afterEach, describe, expect, it, vi } from 'vitest';
import worker from '../../src/worker';

const env = { ANTHROPIC_API_KEY: 'test-provider-key' };
const context = {} as Parameters<typeof worker.fetch>[2];
const origin = 'https://www.trivianedge.com';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function chat(body: unknown) {
  return worker.fetch(new Request(`${origin}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: origin },
    body: JSON.stringify(body),
  }), env, context);
}

describe('production Worker responses', () => {
  it('returns liveness without disclosing provider configuration', async () => {
    const response = await worker.fetch(new Request(`${origin}/api/health`), env, context);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok', timestamp: expect.any(Number) });
  });

  it('rejects cross-origin browser writes before processing the request', async () => {
    const response = await worker.fetch(new Request(`${origin}/api/chat`, {
      method: 'POST',
      headers: { Origin: 'https://example.org' },
      body: '{}',
    }), env, context);
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: 'Origin is not allowed.' });
  });

  it('rejects invalid JSON object shapes and invalid conversation history before calling the provider', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect((await chat(null)).status).toBe(400);
    expect((await chat({
      message: 'Hello',
      csrf_token: 'test-token',
      history: [{ role: 'system', content: 'Invalid role' }],
    })).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('uses server-owned instructions and keeps provider error details out of the response', async () => {
    const fetchMock = vi.fn(async (_url: string, options: RequestInit) => {
      const body = JSON.parse(String(options.body));
      expect(body.system).toContain('TrivianEdge assistant operating instructions');
      expect(body.system).not.toContain('Client override');
      expect(body.messages).toEqual([{ role: 'user', content: 'Hello' }]);
      return new Response('private provider diagnostic', { status: 401 });
    });
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const response = await chat({
      message: 'Hello',
      csrf_token: 'test-token',
      systemInstruction: 'Client override',
    });
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(response.status).toBe(502);
    expect(response.headers.get('X-CSRF-Token')).toBeTruthy();
    expect(await response.text()).not.toContain('private provider diagnostic');
  });
});

describe('blog articles served from the repository', () => {
  const requestBlog = (path: string) => new Request(`${origin}${path}`);

  it('lists the newest articles first and keeps existing article URLs reserved', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const response = await worker.fetch(requestBlog('/api/blog/latest'), env, context);
    expect(response.status).toBe(200);
    const slugs = (await response.json()).map((post: { slug: string }) => post.slug);
    expect(slugs.length).toBe(12);
    expect(slugs).not.toContain('cargo-login-case-study');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('serves an article page with its metadata and FAQ schema without calling any outside service', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const response = await worker.fetch(requestBlog('/blog/what-is-a-dedicated-software-development-team'), env, context);
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('<h1>What Is a Dedicated Software Development Team?</h1>');
    expect(html).toContain('<link rel="canonical" href="https://www.trivianedge.com/blog/what-is-a-dedicated-software-development-team">');
    expect(html).toContain('"@type":"FAQPage"');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('adds the estimate link inside the dedicated team guide', async () => {
    const response = await worker.fetch(requestBlog('/blog/hire-a-dedicated-development-team-the-complete-guide'), env, context);
    expect(response.status).toBe(200);
    expect(await response.text()).toContain('class="inquiry-inline"');
  });

  it('lists every article in the blog sitemap and 404s unknown slugs', async () => {
    const sitemap = await (await worker.fetch(requestBlog('/blog/sitemap.xml'), env, context)).text();
    expect(sitemap.match(/<loc>/g)?.length).toBeGreaterThanOrEqual(35);
    expect((await worker.fetch(requestBlog('/blog/not-a-real-article'), env, context)).status).toBe(404);
  });
});

describe('homepage inquiry attribution', () => {
  it.each([
    ['/#need-team', 'Build a dedicated offshore team', true],
    ['/#need-software', 'Develop bespoke software', true],
    ['/blog/hire-a-dedicated-development-team-the-complete-guide', 'Build a dedicated offshore team', true],
    ['/#need-team', 'Build a dedicated offshore team', false],
  ])('records accepted inquiries by source (%s, provider accepted %s)', async (source, need, accepted) => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: accepted ? 202 : 500 })));
    const inquiryId = crypto.randomUUID();
    const response = await worker.fetch(new Request(`${origin}/api/inquiry`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: origin },
      body: JSON.stringify({
        name: 'Test Buyer', company: 'Test Company', email: 'test@example.com', need, source,
        csrf_token: 'test-token', inquiry_id: inquiryId,
      }),
    }), { ...env, RESEND_API_KEY: 'test-mail-key' }, context);
    expect(response.status).toBe(accepted ? 200 : 500);
    if (accepted) {
      expect(log).toHaveBeenCalledWith({ event: 'inquiry_accepted', inquiryId, source, service: need });
    } else {
      expect(log).not.toHaveBeenCalled();
    }
  });
});

describe('public form bot and phishing protection', () => {
  const isTurnstileVerify = (url: string) => new URL(url).hostname === 'challenges.cloudflare.com';
  const mailEnv = { ...env, RESEND_API_KEY: 'test-mail-key' };

  function inquiry(body: Record<string, unknown>, ip: string, extraEnv: Record<string, string> = {}) {
    return worker.fetch(new Request(`${origin}/api/inquiry`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: origin, 'CF-Connecting-IP': ip },
      body: JSON.stringify({ csrf_token: 'test-token', ...body }),
    }), { ...mailEnv, ...extraEnv }, context);
  }

  it('flags and defangs a phishing inquiry before it reaches the inbox', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const sent: Array<{ subject: string; html: string }> = [];
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init: RequestInit) => {
      sent.push(JSON.parse(String(init.body)));
      return new Response(null, { status: 202 });
    }));
    const response = await inquiry({
      name: 'Microsoft 365 Security',
      company: 'Microsoft 365',
      email: 'alerts@m365-verify.example',
      message: 'Your password expires today. Verify your account at https://bit.ly/abc123',
    }, '198.51.100.1');
    expect(response.status).toBe(200);
    expect(sent).toHaveLength(1);
    expect(sent[0].subject).toBe('[Possible phishing] New inquiry | alerts@m365-verify.example | Microsoft 365');
    expect(sent[0].html).toContain('hxxps://bit[.]ly/abc123');
    expect(sent[0].html).not.toContain('https://bit.ly');
    expect(sent[0].html).toContain('looks like phishing');
  });

  it('quietly drops a submission with the honeypot filled', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const response = await inquiry({
      name: 'Bot', company: 'Bot Co', email: 'bot@example.com', company_website: 'https://spam.example',
    }, '198.51.100.2');
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ success: true });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('requires a valid Turnstile token once the secret is set', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const fetchMock = vi.fn(async (url: string) => (
      isTurnstileVerify(url)
        ? Response.json({ success: false, 'error-codes': ['invalid-input-response'] })
        : new Response(null, { status: 202 })
    ));
    vi.stubGlobal('fetch', fetchMock);
    const lead = { name: 'Jane', company: 'Acme', email: 'jane@acme.example' };

    const missing = await inquiry(lead, '198.51.100.3', { TURNSTILE_SECRET_KEY: 'test-secret' });
    expect(missing.status).toBe(403);
    expect(await missing.json()).toMatchObject({ success: false, code: 'bot_check_failed' });

    const invalid = await inquiry({ ...lead, turnstile_token: 'bad' }, '198.51.100.3', { TURNSTILE_SECRET_KEY: 'test-secret' });
    expect(invalid.status).toBe(403);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls.some(([url]) => new URL(String(url)).hostname === 'api.resend.com')).toBe(false);
  });

  it('accepts a submission that passes Turnstile', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const fetchMock = vi.fn(async (url: string) => (
      isTurnstileVerify(url) ? Response.json({ success: true }) : new Response(null, { status: 202 })
    ));
    vi.stubGlobal('fetch', fetchMock);
    const response = await inquiry(
      { name: 'Jane', company: 'Acme', email: 'jane@acme.example', turnstile_token: 'good' },
      '198.51.100.4',
      { TURNSTILE_SECRET_KEY: 'test-secret' },
    );
    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('allows five inquiries per IP in ten minutes', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 202 })));
    const lead = { name: 'Jane', company: 'Acme', email: 'jane@acme.example' };
    for (let i = 0; i < 5; i += 1) {
      expect((await inquiry(lead, '198.51.100.5')).status).toBe(200);
    }
    expect((await inquiry(lead, '198.51.100.5')).status).toBe(429);
  });

  it('never lets a visitor pick the model behind /api/generate', async () => {
    const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
      expect(JSON.parse(String(init.body)).model).toBe('claude-haiku-4-5-20251001');
      return Response.json({ content: [{ type: 'text', text: 'ok' }] });
    });
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const response = await worker.fetch(new Request(`${origin}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: origin, 'CF-Connecting-IP': '198.51.100.6' },
      body: JSON.stringify({ prompt: 'Hi', model: 'claude-opus-4-1' }),
    }), env, context);
    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('allows Turnstile in the Content-Security-Policy', async () => {
    const assets = { fetch: async () => new Response('<html></html>', { headers: { 'Content-Type': 'text/html' } }) };
    const response = await worker.fetch(new Request(`${origin}/contact`), { ...env, ASSETS: assets as unknown as Fetcher }, context);
    const csp = response.headers.get('Content-Security-Policy') ?? '';
    for (const directive of ['script-src', 'connect-src', 'frame-src']) {
      expect(csp.split(';').find(part => part.trim().startsWith(directive))).toContain('https://challenges.cloudflare.com');
    }
  });
});

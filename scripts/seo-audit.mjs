// SEO health check for the served site (live or a local `wrangler dev`).
// Crawls the sitemaps plus internal links, the way a site-audit crawler with
// JavaScript off does, and reports the checks that audit tools flag:
// text-to-HTML ratio, word count, title length, title vs H1, hreflang vs
// canonical, JSON-LD shape and unminified CSS/JS.
//
//   node scripts/seo-audit.mjs https://www.trivianedge.com
//   node scripts/seo-audit.mjs http://localhost:8787 --strict   (exit 1 on issues)
const [base = 'https://www.trivianedge.com', ...flags] = process.argv.slice(2);
const strict = flags.includes('--strict');
const maxPages = Number(flags.find(f => f.startsWith('--max='))?.slice(6) ?? 200);
const SITE = 'https://www.trivianedge.com';
const origin = new URL(base).origin;

const LIMITS = { textRatio: 0.1, minWords: 200, maxTitle: 70 };

const decode = s => s
  .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&amp;/g, '&');
const clean = s => decode(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

function localUrl(href, from) {
  try {
    const url = new URL(href, from);
    if (url.origin === SITE || url.origin === 'https://trivianedge.com') return new URL(url.pathname + url.search, origin);
    return url.origin === origin ? url : null;
  } catch { return null; }
}

async function get(url) {
  const res = await fetch(url, { redirect: 'manual', headers: { 'User-Agent': 'Mozilla/5.0 (compatible; TrivianEdgeSeoAudit/1.0)' } });
  return { status: res.status, type: res.headers.get('content-type') || '', location: res.headers.get('location'), hsts: res.headers.get('strict-transport-security'), body: await res.text() };
}

function visibleText(html) {
  const body = html
    .replace(/<script\b[\s\S]*?<\/script\b[^>]*>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style\b[^>]*>/gi, ' ')
    .replace(/<noscript\b[\s\S]*?<\/noscript\b[^>]*>/gi, ' ')
    .replace(/<template\b[\s\S]*?<\/template\b[^>]*>/gi, ' ')
    .replace(/<head\b[\s\S]*?<\/head>/i, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ');
  return clean(body);
}

function attr(tag, name) {
  return tag.match(new RegExp(`\\b${name}\\s*=\\s*"([^"]*)"`, 'i'))?.[1] ?? tag.match(new RegExp(`\\b${name}\\s*=\\s*'([^']*)'`, 'i'))?.[1];
}

function checkSchema(node, problems, path = '') {
  if (Array.isArray(node)) return node.forEach((n, i) => checkSchema(n, problems, `${path}[${i}]`));
  if (!node || typeof node !== 'object') return;
  const types = [].concat(node['@type'] ?? []);
  const need = (field, label = field) => {
    const v = node[field];
    if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) problems.push(`${types.join('/') || 'node'}${path}: missing ${label}`);
  };
  for (const t of types) {
    if (['Article', 'BlogPosting', 'NewsArticle'].includes(t)) {
      need('headline'); need('author'); need('datePublished');
      if (typeof node.headline === 'string' && node.headline.length > 110) problems.push(`${t}${path}: headline over 110 chars`);
      for (const a of [].concat(node.author ?? [])) if (typeof a === 'object' && !a.name) problems.push(`${t}${path}: author without name`);
      if (node.image === undefined) problems.push(`${t}${path}: no image (recommended)`);
    }
    if (t === 'FAQPage') {
      const items = [].concat(node.mainEntity ?? []);
      if (!items.length) problems.push(`FAQPage${path}: no mainEntity`);
      items.forEach((q, i) => {
        if (!q?.name) problems.push(`FAQPage${path}.mainEntity[${i}]: missing name`);
        if (!q?.acceptedAnswer?.text) problems.push(`FAQPage${path}.mainEntity[${i}]: missing acceptedAnswer.text`);
      });
    }
    if (t === 'BreadcrumbList') {
      [].concat(node.itemListElement ?? []).forEach((li, i) => {
        if (li?.position === undefined) problems.push(`BreadcrumbList${path}[${i}]: missing position`);
        if (!li?.name && !li?.item?.name) problems.push(`BreadcrumbList${path}[${i}]: missing name`);
        if (!li?.item && i < [].concat(node.itemListElement).length - 1) problems.push(`BreadcrumbList${path}[${i}]: missing item`);
      });
    }
    if (t === 'LocalBusiness' || t === 'ProfessionalService') { need('name'); need('address'); }
    if (t === 'Organization') need('name');
    if (t === 'Review') { need('author'); need('reviewRating'); need('itemReviewed', 'itemReviewed (or nested in a parent)'); }
    if (t === 'AggregateRating') { need('ratingValue'); if (node.reviewCount === undefined && node.ratingCount === undefined) problems.push(`AggregateRating${path}: missing reviewCount/ratingCount`); }
    if (t === 'Product') { need('name'); if (!node.offers && !node.review && !node.aggregateRating) problems.push(`Product${path}: needs offers, review or aggregateRating`); }
    if (t === 'Offer' && node.price !== undefined && node.priceCurrency === undefined) problems.push(`Offer${path}: price without priceCurrency`);
    if (t === 'Event') { need('name'); need('startDate'); need('location'); }
    if (t === 'HowTo') need('step');
    if (t === 'SoftwareApplication') { need('name'); if (!node.offers) problems.push(`SoftwareApplication${path}: missing offers`); if (!node.aggregateRating && !node.review) problems.push(`SoftwareApplication${path}: needs aggregateRating or review`); }
    if (t === 'Course') { need('name'); need('description'); need('provider'); }
    if (t === 'JobPosting') { need('title'); need('datePosted'); need('description'); need('hiringOrganization'); need('jobLocation'); }
  }
  for (const [k, v] of Object.entries(node)) if (typeof v === 'object' && k !== '@context') checkSchema(v, problems, `${path}.${k}`);
}

function minifyCheck(url, body) {
  const lines = body.split('\n');
  const ws = (body.match(/[ \t]/g) || []).length / Math.max(1, body.length);
  const comments = /\/\*[\s\S]*?\*\//.test(body.replace(/\/\*![\s\S]*?\*\//g, '')) || /^\s*\/\/ /m.test(body);
  const indented = lines.filter(l => /^\s{2,}\S/.test(l)).length;
  const unminified = body.length > 300 && (indented > 5 || ws > 0.15 || (lines.length > 20 && comments));
  return { url, bytes: body.length, lines: lines.length, ws: ws.toFixed(2), indented, comments, unminified };
}

const queue = [];
const seen = new Set();
const enqueue = u => { if (!u) return; u.hash = ''; const key = u.href; if (!seen.has(key)) { seen.add(key); queue.push(u); } };

for (const map of ['/sitemap.xml', '/blog/sitemap.xml']) {
  try {
    const { body } = await get(new URL(map, origin));
    for (const [, loc] of body.matchAll(/<loc>([^<]+)<\/loc>/g)) enqueue(localUrl(decode(loc), origin));
  } catch (e) { console.log(`sitemap ${map}: ${e.message}`); }
}
enqueue(new URL('/', origin));

const pages = [];
const assets = new Map();
const redirects = [];
const incoming = new Map();
const externalAssets = new Set();
const external = new Map();
const broken = [];

while (queue.length && pages.length < maxPages) {
  const url = queue.shift();
  let res;
  try { res = await get(url); } catch (e) { broken.push(`${url.pathname} (${e.message})`); continue; }
  if (res.status >= 300 && res.status < 400) { redirects.push(`${url.pathname}${url.search} -> ${res.location}`); enqueue(localUrl(res.location, url)); continue; }
  if (res.status >= 400) { broken.push(`${url.pathname}${url.search} (${res.status})`); continue; }
  if (!res.type.includes('text/html')) continue;
  const html = res.body;
  const path = url.pathname + url.search;
  const title = clean(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '');
  const h1s = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map(m => clean(m[1]));
  const text = visibleText(html);
  const words = text ? text.split(/\s+/).length : 0;
  const mainText = visibleText(html.replace(/<(header|nav|footer)\b[\s\S]*?<\/\1>/gi, ' '));
  const mainWords = mainText ? mainText.split(/\s+/).length : 0;
  const robots = attr(html.match(/<meta[^>]+name="robots"[^>]*>/i)?.[0] ?? '', 'content') ?? '';
  const canonical = attr(html.match(/<link[^>]+rel="canonical"[^>]*>/i)?.[0] ?? '', 'href');
  const hreflangs = [...html.matchAll(/<link[^>]+hreflang[^>]*>/gi)].map(m => [attr(m[0], 'hreflang'), attr(m[0], 'href')]);
  const schemaProblems = [];
  const schemaTypes = [];
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script\b[^>]*>/gi)) {
    try {
      const data = JSON.parse(m[1]);
      const graph = data['@graph'] ?? data;
      for (const n of [].concat(graph)) schemaTypes.push([].concat(n?.['@type'] ?? '?').join('/'));
      checkSchema(graph, schemaProblems);
    } catch (e) { schemaProblems.push(`invalid JSON-LD: ${e.message}`); }
  }
  const hreflangProblems = [];
  if (hreflangs.length) {
    const self = hreflangs.some(([, href]) => href && localUrl(href, url)?.pathname === url.pathname);
    if (!self) hreflangProblems.push('no self-referencing hreflang');
    if (canonical && hreflangs.some(([, href]) => href !== canonical)) hreflangProblems.push('hreflang URL differs from canonical');
    const byUrl = new Map();
    for (const [lang, href] of hreflangs) byUrl.set(href, [...(byUrl.get(href) ?? []), lang]);
    if ([...byUrl.values()].some(langs => langs.filter(l => l !== 'x-default').length > 1)) hreflangProblems.push(`one URL under several languages (${hreflangs.map(([l]) => l).join(', ')})`);
    if (new Set(hreflangs.map(([l]) => l)).size !== hreflangs.length) hreflangProblems.push('same hreflang listed twice');
  }
  if (canonical && localUrl(canonical, url)?.pathname !== url.pathname) hreflangProblems.push(`canonical points elsewhere (${canonical})`);
  for (const m of html.matchAll(/<(?:script[^>]+src|link[^>]+rel="(?:stylesheet|preload|modulepreload)"[^>]+href|link[^>]+href)="([^"]+\.(?:css|m?js))(?:\?[^"]*)?"/gi)) {
    const a = localUrl(m[1], url);
    if (a && !assets.has(a.pathname)) assets.set(a.pathname, a);
    if (!a && /^https?:/.test(m[1])) externalAssets.add(m[1]);
  }
  for (const m of html.matchAll(/<a\b[^>]*href="([^"]+)"/gi)) {
    const raw = decode(m[1]);
    const link = localUrl(raw, url);
    if (!link && /^https?:/i.test(raw)) external.set(raw, [...new Set([...(external.get(raw) ?? []), path])]);
    if (link && link.pathname !== url.pathname) incoming.set(link.pathname, new Set([...(incoming.get(link.pathname) ?? []), url.pathname]));
    if (link && !/\.(png|jpe?g|webp|svg|pdf|xml|txt|json|md|ico)$/i.test(link.pathname) && !link.pathname.startsWith('/api/')) enqueue(link);
  }
  pages.push({
    path, bytes: Buffer.byteLength(html), title, titleLen: title.length, h1s, words, mainWords,
    ratio: Buffer.byteLength(text) / Math.max(1, Buffer.byteLength(html)),
    noindex: /noindex/i.test(robots), canonical, hreflangs, hreflangProblems, schemaTypes, schemaProblems,
    inlineStyleBytes: [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style\b[^>]*>/gi)].reduce((n, m) => n + m[1].length, 0),
    svgBytes: [...html.matchAll(/<svg\b[\s\S]*?<\/svg>/gi)].reduce((n, m) => n + m[0].length, 0),
    headBytes: (html.match(/<head\b[\s\S]*?<\/head>/i)?.[0] ?? '').length,
    classBytes: [...html.matchAll(/\sclass(?:Name)?="[^"]*"/g)].reduce((n, m) => n + m[0].length, 0),
    inlineScriptBytes: [...html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script\b[^>]*>/gi)].reduce((n, m) => n + m[1].length, 0),
  });
}

let esbuild = null;
try { esbuild = await import('esbuild'); } catch { /* not installed: heuristic only */ }
const assetResults = [];
for (const a of assets.values()) {
  try {
    const r = await get(a);
    if (r.status !== 200) continue;
    const result = minifyCheck(a.pathname, r.body);
    if (esbuild) {
      try {
        const loader = a.pathname.endsWith('.css') ? 'css' : 'js';
        const { code } = await esbuild.transform(r.body, { loader, minify: true, legalComments: 'none', format: loader === 'js' && /\b(import|export)\b/.test(r.body) ? 'esm' : undefined });
        result.saving = 1 - code.length / r.body.length;
        result.unminified = result.saving > 0.1;
      } catch (e) { result.saving = `esbuild: ${e.message.split('\n')[0]}`; }
    }
    assetResults.push(result);
  } catch { /* skip */ }
}

const externalResults = [];
for (const [href, from] of external) {
  try {
    const r = await fetch(href, { method: 'GET', redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0 (compatible; TrivianEdgeSeoAudit/1.0)' }, signal: AbortSignal.timeout(15000) });
    externalResults.push({ href, status: r.status, from });
  } catch (e) { externalResults.push({ href, status: e.name, from }); }
}
const hstsHosts = [];
for (const host of ['https://www.trivianedge.com/', 'https://trivianedge.com/', 'http://trivianedge.com/', 'http://www.trivianedge.com/']) {
  try { const r = await fetch(host, { redirect: 'manual' }); hstsHosts.push(`${host} ${r.status} hsts=${r.headers.get('strict-transport-security') ?? 'NONE'} -> ${r.headers.get('location') ?? ''}`); }
  catch (e) { hstsHosts.push(`${host} ${e.message}`); }
}

const indexable = pages.filter(p => !p.noindex);
const sameTitleH1 = indexable.filter(p => p.h1s.some(h => h.toLowerCase() === p.title.toLowerCase()));
const nearTitleH1 = indexable.filter(p => !sameTitleH1.includes(p) && p.h1s.some(h => h.toLowerCase() === p.title.replace(/\s*[|·–-]\s*TrivianEdge.*$/i, '').toLowerCase()));
const checks = {
  'Low text-HTML ratio (<=10%)': indexable.filter(p => p.ratio <= LIMITS.textRatio).map(p => `${p.path} ${(p.ratio * 100).toFixed(1)}% (${p.bytes}B, head ${p.headBytes}B, style ${p.inlineStyleBytes}B, script ${p.inlineScriptBytes}B, svg ${p.svgBytes}B, class ${p.classBytes}B)`),
  'Low word count (<200)': indexable.filter(p => p.words < LIMITS.minWords).map(p => `${p.path} ${p.words} words`),
  'Low word count without header/nav/footer (<200, info)': indexable.filter(p => p.mainWords < LIMITS.minWords).map(p => `${p.path} ${p.mainWords} words (${p.words} with header/footer)`),
  'Title over 70 chars': indexable.filter(p => p.titleLen > LIMITS.maxTitle).map(p => `${p.path} ${p.titleLen}: ${p.title}`),
  'Title equals H1': sameTitleH1.map(p => `${p.path}: ${p.title}`),
  'Title equals H1 once brand removed': nearTitleH1.map(p => `${p.path}: ${p.title}`),
  'Missing or multiple H1': indexable.filter(p => p.h1s.length !== 1).map(p => `${p.path} (${p.h1s.length})`),
  'Missing title': pages.filter(p => !p.title).map(p => p.path),
  'Hreflang/canonical problems': pages.filter(p => p.hreflangProblems.length).map(p => `${p.path}: ${p.hreflangProblems.join('; ')}`),
  'Structured data problems': pages.filter(p => p.schemaProblems.length).map(p => `${p.path} [${p.schemaTypes.join(', ')}]: ${[...new Set(p.schemaProblems)].join('; ')}`),
  'Unminified CSS/JS': assetResults.filter(a => a.unminified).map(a => `${a.url} ${a.bytes}B lines=${a.lines} ws=${a.ws} indented=${a.indented} comments=${a.comments}`),
  'Broken internal URLs': broken,
};

checks['Only one incoming internal link'] = indexable.filter(p => (incoming.get(p.path.split('?')[0])?.size ?? 0) <= 1).map(p => `${p.path} <- ${[...(incoming.get(p.path.split('?')[0]) ?? [])].join(', ') || 'none'}`);
checks['External links not 2xx/3xx'] = externalResults.filter(r => !(typeof r.status === 'number' && r.status < 400)).map(r => `${r.status} ${r.href} (on ${r.from.slice(0, 4).join(', ')}${r.from.length > 4 ? ` +${r.from.length - 4}` : ''})`);
checks['HSTS by host (info)'] = hstsHosts;

const titles = new Map();
for (const p of indexable) titles.set(p.title, [...(titles.get(p.title) ?? []), p.path]);
checks['Duplicate titles'] = [...titles].filter(([, ps]) => ps.length > 1).map(([t, ps]) => `${t}: ${ps.join(', ')}`);

console.log(`\n===== SEO AUDIT ${origin} — ${pages.length} HTML pages (${indexable.length} indexable), ${assetResults.length} CSS/JS files =====`);
for (const [name, list] of Object.entries(checks)) {
  console.log(`\n## ${name}: ${list.length}`);
  for (const line of list) console.log(`  - ${line}`);
}
console.log(`\n## Redirects seen: ${redirects.length}`);
for (const r of redirects.slice(0, 40)) console.log(`  - ${r}`);
console.log('\n## All CSS/JS files');
for (const a of assetResults) console.log(`  - ${a.url} ${a.bytes}B lines=${a.lines} ws=${a.ws} indented=${a.indented} comments=${a.comments} saving=${typeof a.saving === 'number' ? (a.saving * 100).toFixed(1) + '%' : a.saving}${a.unminified ? ' UNMINIFIED' : ''}`);
console.log(`\n## External CSS/JS referenced: ${externalAssets.size}`);
for (const a of externalAssets) console.log(`  - ${a}`);
console.log('\n## Pages');
for (const p of pages) console.log(`  - ${p.path} | ${(p.ratio * 100).toFixed(1)}% | ${p.words}w | t${p.titleLen} | ${p.noindex ? 'NOINDEX | ' : ''}${p.title} || H1: ${p.h1s.join(' / ')} || ld: ${p.schemaTypes.join(',')}`);
console.log('===== END SEO AUDIT =====\n');

const blocking = ['Low text-HTML ratio (<=10%)', 'Low word count (<200)', 'Title over 70 chars', 'Title equals H1', 'Hreflang/canonical problems', 'Structured data problems', 'Unminified CSS/JS', 'Broken internal URLs', 'Duplicate titles'];
if (strict && blocking.some(k => checks[k].length)) process.exitCode = 1;

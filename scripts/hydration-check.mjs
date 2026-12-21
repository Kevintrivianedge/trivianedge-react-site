// Opens prerendered pages in Chromium and fails on console errors or React
// hydration errors, to catch markup the client render disagrees with.
//   node scripts/hydration-check.mjs http://127.0.0.1:8787
import { chromium } from 'playwright';

const base = process.argv[2] ?? 'http://127.0.0.1:8787';
const paths = ['/', '/services', '/services/staff-augmentation', '/talent/sri-lanka', '/services/bpo/philippines', '/industries', '/blog', '/blog/rag-vs-fine-tuning', '/privacy', '/proof'];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const problems = [];
page.on('console', msg => { if (msg.type() === 'error') problems.push(`${page.url()}: ${msg.text()}`); });
page.on('pageerror', err => problems.push(`${page.url()}: ${err.message}`));
for (const path of paths) {
  await page.goto(base + path, { waitUntil: 'networkidle' });
  const icon = await page.evaluate(() => {
    const svg = document.querySelector('svg.lucide');
    if (!svg) return 'no icon';
    const style = getComputedStyle(svg);
    return `${svg.getAttribute('class')} fill=${style.fill} stroke=${style.stroke} width=${style.strokeWidth}`;
  });
  console.log(`${path}: ${icon}`);
}
await browser.close();
const relevant = problems.filter(p => !/Failed to load resource|net::ERR|googletagmanager|facebook|clarity|cloudflareinsights|Content Security Policy|cookieyes|\/api\//i.test(p));
console.log(`\nConsole errors: ${problems.length} (${relevant.length} not network/third-party)`);
for (const p of problems) console.log(`  - ${p}`);
if (relevant.length) process.exitCode = 1;

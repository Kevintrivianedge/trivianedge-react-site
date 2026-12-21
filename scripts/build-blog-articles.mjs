/**
 * Builds src/articleData.ts from the Markdown articles in content/blog/.
 *
 * Each file starts with a JSON front matter block between two `---` lines
 * (slug, title, published, updated, metaTitle, metaDescription, tags, cover),
 * followed by the article body in Markdown without its H1.
 *
 * Run `node scripts/build-blog-articles.mjs` after adding or editing an
 * article, and commit the regenerated src/articleData.ts. The test suite
 * fails if the generated file is out of date.
 */
import { readFileSync, readdirSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const contentDir = join(rootDir, 'content/blog');
const outFile = join(rootDir, 'src/articleData.ts');
const SITE = 'https://www.trivianedge.com';
const ORG = { '@type': 'Organization', '@id': `${SITE}/#organization`, name: 'TrivianEdge', url: SITE,
  logo: { '@type': 'ImageObject', url: `${SITE}/og-image.png` } };

function plain(markdown) {
  return markdown
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function faqFrom(body) {
  const section = body.split(/^## /m).find(part => /^Frequently asked questions\s*\n/i.test(part));
  if (!section) return [];
  return section.split(/^### /m).slice(1).map(block => {
    const [question, ...rest] = block.split('\n');
    return { question: plain(question), answer: plain(rest.join('\n')) };
  }).filter(item => item.question && item.answer);
}

const BRAND = ' | TrivianEdge';

// The <title> carries the brand when it fits in 70 characters, so it never
// repeats the article's H1 word for word (audit tools flag title = H1).
export function pageTitle(meta) {
  const title = `${meta.metaTitle}${BRAND}`.length <= 70 ? `${meta.metaTitle}${BRAND}` : meta.metaTitle;
  return title;
}

export function parseArticle(source, fileName) {
  const match = source.match(/^---\n([\s\S]*?)\n---\n/);
  if (!match) throw new Error(`${fileName}: missing front matter`);
  const meta = JSON.parse(match[1]);
  for (const key of ['slug', 'title', 'published', 'updated', 'metaTitle', 'metaDescription']) {
    if (!meta[key]) throw new Error(`${fileName}: front matter needs "${key}"`);
  }
  if (`${meta.slug}.md` !== fileName) throw new Error(`${fileName}: slug must match the file name`);
  if (meta.metaDescription.length > 160) throw new Error(`${fileName}: metaDescription is over 160 characters`);
  const title = pageTitle(meta);
  if (title.length > 70) throw new Error(`${fileName}: metaTitle is over 70 characters`);
  if (title.toLowerCase() === meta.title.toLowerCase()) throw new Error(`${fileName}: page title must differ from the H1 (shorten metaTitle so the brand fits)`);
  const markdown = source.slice(match[0].length).trim() + '\n';
  const words = plain(markdown).split(' ').filter(Boolean).length;
  const url = `${SITE}/blog/${meta.slug}`;
  const faq = faqFrom(markdown);
  const graph = [
    {
      '@type': 'BlogPosting',
      '@id': `${url}#article`,
      headline: meta.title,
      description: meta.metaDescription,
      datePublished: meta.published,
      dateModified: meta.updated,
      inLanguage: 'en',
      wordCount: words,
      keywords: (meta.tags ?? []).join(', '),
      mainEntityOfPage: { '@type': 'WebPage', '@id': url },
      author: ORG,
      publisher: ORG,
      image: meta.cover || `${SITE}/og-image.png`,
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` },
        { '@type': 'ListItem', position: 2, name: 'Blog', item: `${SITE}/blog` },
        { '@type': 'ListItem', position: 3, name: meta.title, item: url },
      ],
    },
  ];
  if (faq.length) {
    graph.push({
      '@type': 'FAQPage',
      '@id': `${url}#faq`,
      mainEntity: faq.map(item => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: { '@type': 'Answer', text: item.answer },
      })),
    });
  }
  return {
    slug: meta.slug,
    title: meta.title,
    excerpt: meta.metaDescription,
    tags: meta.tags ?? [],
    readingMinutes: Math.max(1, Math.round(words / 230)),
    ...(meta.cover ? { thumbnailUrl: meta.cover } : {}),
    author: { name: 'TrivianEdge', link: `${SITE}/about` },
    publishedAt: `${meta.published}T00:00:00.000Z`,
    updatedAt: `${meta.updated}T00:00:00.000Z`,
    markdown,
    language: 'en',
    keyTakeaways: [],
    faq: [],
    labels: { keyTakeaways: 'Key takeaways', faq: 'Frequently asked questions' },
    seo: {
      metaTitle: title,
      metaDescription: meta.metaDescription,
      canonicalUrl: url,
      ...(meta.cover ? { ogImage: meta.cover } : {}),
      jsonLd: { '@context': 'https://schema.org', '@graph': graph },
    },
  };
}

export function buildArticleModule() {
  const posts = readdirSync(contentDir).filter(name => name.endsWith('.md')).sort()
    .map(name => parseArticle(readFileSync(join(contentDir, name), 'utf-8'), name))
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt) || a.slug.localeCompare(b.slug));
  return `// Generated by scripts/build-blog-articles.mjs from content/blog/. Do not edit by hand.\n` +
    `import type { Post } from './articleStore';\n\n` +
    `export const ARTICLES: Post[] = ${JSON.stringify(posts, null, 2)};\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(outFile, buildArticleModule());
  console.log(`Wrote ${outFile}`);
}

// @vitest-environment node

import { readFileSync } from 'fs';
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain ES module script without type declarations
import { buildArticleModule } from '../../scripts/build-blog-articles.mjs';

describe('blog articles', () => {
  it('src/articleData.ts matches content/blog (run node scripts/build-blog-articles.mjs)', () => {
    expect(readFileSync('src/articleData.ts', 'utf-8')).toBe(buildArticleModule());
  });
});

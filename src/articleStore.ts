import { ARTICLES } from './articleData';

interface Author {
  name: string;
  avatarUrl?: string;
  link?: string;
}

export interface PostSummary {
  slug: string;
  title: string;
  excerpt: string;
  tags: string[];
  readingMinutes: number;
  thumbnailUrl?: string;
  author: Author;
  publishedAt: string;
  updatedAt: string;
}

export interface Post extends PostSummary {
  markdown: string;
  language: string;
  keyTakeaways: string[];
  faq: { question: string; answer: string }[];
  labels: { keyTakeaways: string; faq: string };
  seo: {
    metaTitle: string;
    metaDescription: string;
    canonicalUrl: string;
    ogImage?: string;
    focusKeyword?: string;
    jsonLd: Record<string, unknown>;
  };
}

function summary(post: Post): PostSummary {
  const { slug, title, excerpt, tags, readingMinutes, thumbnailUrl, author, publishedAt, updatedAt } = post;
  return { slug, title, excerpt, tags, readingMinutes, thumbnailUrl, author, publishedAt, updatedAt };
}

/** Articles that live in this repository (content/blog), newest first. */
export function createArticleStore(articles: Post[] = ARTICLES) {
  return {
    async getPosts(page: number, limit: number, tag?: string) {
      const matching = tag ? articles.filter(post => post.tags.includes(tag)) : articles;
      const totalPages = Math.ceil(matching.length / limit);
      return {
        data: matching.slice((page - 1) * limit, page * limit).map(summary),
        pagination: { page, limit, total: matching.length, totalPages },
      };
    },
    async getPost(slug: string) {
      return articles.find(post => post.slug === slug);
    },
    async getTags() {
      const counts = new Map<string, number>();
      for (const post of articles) for (const tag of post.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
      return [...counts].map(([tag, count]) => ({ tag, count }))
        .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
    },
  };
}

/**
 * @kt/seo — JSON-LD structured data
 *
 * Builders for the most common schema.org types. Each returns a plain object
 * ready for `JSON.stringify()` and embedding in a `<script type="application/ld+json">` tag.
 */

function escapeJson(value: string): string {
  return JSON.stringify(value);
}

export interface Organization {
  '@context': 'https://schema.org';
  '@type': 'Organization';
  name: string;
  url?: string;
  logo?: string;
  sameAs?: string[];
  address?: Record<string, unknown>;
  contactPoint?: Record<string, unknown>[];
}

/**
 * Organization schema (site-wide, e.g. in the root Layout).
 */
export function organization(opts: {
  name: string;
  url?: string;
  logo?: string;
  sameAs?: string[];
}): Organization {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: opts.name,
    ...(opts.url ? { url: opts.url } : {}),
    ...(opts.logo ? { logo: opts.logo } : {}),
    ...(opts.sameAs?.length ? { sameAs: opts.sameAs } : {}),
  };
}

export interface WebSite {
  '@context': 'https://schema.org';
  '@type': 'WebSite';
  name: string;
  url: string;
  potentialAction?: {
    '@type': 'SearchAction';
    target: string;
    'query-input': string;
  };
}

/**
 * WebSite schema with a site search action (enables sitelinks search box).
 */
export function webSite(opts: { name: string; url: string; searchUrl?: string }): WebSite {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: opts.name,
    url: opts.url,
    ...(opts.searchUrl
      ? {
          potentialAction: {
            '@type': 'SearchAction',
            target: opts.searchUrl + '{search_term_string}',
            'query-input': 'required name=search_term_string',
          },
        }
      : {}),
  };
}

export interface Breadcrumb {
  name: string;
  url?: string;
}

export interface BreadcrumbList {
  '@context': 'https://schema.org';
  '@type': 'BreadcrumbList';
  itemListElement: {
    '@type': 'ListItem';
    position: number;
    name: string;
    item?: string;
  }[];
}

/**
 * BreadcrumbList schema for navigation trails.
 */
export function breadcrumbList(items: Breadcrumb[]): BreadcrumbList {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      ...(item.url ? { item: item.url } : {}),
    })),
  };
}

export interface Article {
  '@context': 'https://schema.org';
  '@type': 'Article';
  headline: string;
  image?: string | string[];
  author?: { '@type': 'Person'; name: string };
  publisher?: { '@type': 'Organization'; name: string; logo?: { '@type': 'ImageObject'; url: string } };
  datePublished?: string;
  dateModified?: string;
  description?: string;
}

/**
 * Article schema for blog posts / documentation pages.
 */
export function article(opts: {
  headline: string;
  image?: string | string[];
  authorName?: string;
  publisherName?: string;
  publisherLogoUrl?: string;
  datePublished?: string;
  dateModified?: string;
  description?: string;
}): Article {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: opts.headline,
    ...(opts.image ? { image: opts.image } : {}),
    ...(opts.authorName
      ? { author: { '@type': 'Person', name: opts.authorName } }
      : {}),
    ...(opts.publisherName
      ? {
          publisher: {
            '@type': 'Organization',
            name: opts.publisherName,
            ...(opts.publisherLogoUrl
              ? { logo: { '@type': 'ImageObject', url: opts.publisherLogoUrl } }
              : {}),
          },
        }
      : {}),
    ...(opts.datePublished ? { datePublished: opts.datePublished } : {}),
    ...(opts.dateModified ? { dateModified: opts.dateModified } : {}),
    ...(opts.description ? { description: opts.description } : {}),
  };
}

export interface Product {
  '@context': 'https://schema.org';
  '@type': 'Product';
  name: string;
  image?: string | string[];
  description?: string;
  brand?: { '@type': 'Brand'; name: string };
  offers?: {
    '@type': 'Offer';
    url?: string;
    priceCurrency: string;
    price: string | number;
    availability: string;
    priceValidUntil?: string;
  };
}

/**
 * Product schema for e-commerce pages.
 */
export function product(opts: {
  name: string;
  image?: string | string[];
  description?: string;
  brandName?: string;
  offer?: {
    url?: string;
    priceCurrency: string;
    price: string | number;
    availability: string;
    priceValidUntil?: string;
  };
}): Product {
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: opts.name,
    ...(opts.image ? { image: opts.image } : {}),
    ...(opts.description ? { description: opts.description } : {}),
    ...(opts.brandName ? { brand: { '@type': 'Brand', name: opts.brandName } } : {}),
    ...(opts.offer
      ? {
          offers: {
            '@type': 'Offer',
            ...opts.offer,
          },
        }
      : {}),
  };
}

/**
 * Render a JSON-LD object as a `<script type="application/ld+json">` element.
 */
export function jsonLd(data: unknown): string {
  return `<script type="application/ld+json">${JSON.stringify(data)}</script>`;
}
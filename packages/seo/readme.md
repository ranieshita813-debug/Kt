# @kt/seo

SEO utilities for the Kt framework: meta tags, Open Graph, Twitter cards,
JSON-LD structured data, sitemap and robots.txt generation.

Framework-agnostic: returns plain HTML/XML strings, so it works with `@kt/view`,
raw template strings, or any renderer.

## Install

```bash
npm install @kt/seo   # workspace: packages/seo
```

Dependency: `@kt/core`.

## Overview

```ts
import { seoMeta, jsonLd, organization, generateSitemap, generateRobots } from '@kt/seo';

const head = seoMeta({
  title: 'Getting Started — Kt',
  description: 'Learn how to build fast, secure full-stack apps with Kt.',
  canonical: 'https://example.com/getting-started',
  openGraph: { type: 'article', siteName: 'Kt' },
});

const ld = jsonLd(organization({ name: 'Kt', url: 'https://example.com' }));
const sitemap = await generateSitemap([{ url: '/', lastmod: new Date() }]);
const robots = generateRobots({ rules: [{ userAgent: '*', allow: '/' }] });
```

## Exports

- `seoMeta`, `SeoOptions`, `OpenGraphOptions`, `TwitterOptions` — HTML `<meta>` tags.
- `jsonLd`, `organization`, `webSite`, `breadcrumbList`, `article`, `product` —
  JSON-LD structured data.
- `generateSitemap`, `generateSitemapIndex`, `SitemapUrl`, `SitemapIndexItem` —
  `sitemap.xml` generation.
- `generateRobots`, `RobotsRule`, `RobotsOptions` — `robots.txt` generation.

## Usage in Kt

`@kt/view`'s `<Head seo={...}>` component renders `seoMeta` automatically, and
`DefaultErrorPage` uses SEO meta tags. Pass the same `seo` object to `<Html>` /
`<Head>` in your `routes/pages/*.tsx`.

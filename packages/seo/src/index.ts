/**
 * @kt/seo
 *
 * SEO utilities for the Kt framework: meta tags, Open Graph, Twitter cards,
 * JSON-LD structured data, sitemap.xml and robots.txt generation.
 *
 * Framework-agnostic: returns plain HTML/XML strings so it works with
 * @kt/view, raw template strings, or any renderer.
 */

export { seoMeta } from './meta.js';
export type { SeoOptions, OpenGraphOptions, TwitterOptions } from './meta.js';

export {
  organization,
  webSite,
  breadcrumbList,
  article,
  product,
  jsonLd,
} from './json-ld.js';
export type {
  Organization,
  WebSite,
  BreadcrumbList,
  Article,
  Product,
} from './json-ld.js';

export { generateSitemap, generateSitemapIndex } from './sitemap.js';
export type { SitemapUrl, SitemapIndexItem } from './sitemap.js';

export { generateRobots } from './robots.js';
export type { RobotsRule, RobotsOptions } from './robots.js';

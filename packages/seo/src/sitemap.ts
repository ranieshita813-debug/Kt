/**
 * @kt/seo — sitemap.xml generation
 *
 * Generate sitemap XML from a list of routes, with optional change frequency,
 * priority and last-modified dates. Includes a file-writing helper.
 */

export interface SitemapUrl {
  /** Page URL (absolute, e.g. https://example.com/about). */
  url: string;
  /** Last modified (ISO 8601). */
  lastMod?: string;
  /** Change frequency: always, hourly, daily, weekly, monthly, yearly, never. */
  changeFreq?: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never';
  /** Priority 0.0–1.0. */
  priority?: number;
  /** Alternate language variants: { 'en-US': 'https://...', 'x-default': 'https://...' } */
  alternates?: Record<string, string>;
  /** Images on the page. */
  images?: { url: string; title?: string; caption?: string }[];
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function validatePriority(value: number | undefined): number | undefined {
  if (value === undefined) return undefined;
  if (!Number.isFinite(value)) return undefined;
  return Math.min(1, Math.max(0, value));
}

/**
 * Render a sitemap XML string from a set of URLs.
 */
export function generateSitemap(urls: SitemapUrl[]): string {
  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
  ];

  for (const url of urls) {
    lines.push('  <url>');
    lines.push(`    <loc>${escapeXml(url.url)}</loc>`);
    if (url.lastMod) lines.push(`    <lastmod>${escapeXml(url.lastMod)}</lastmod>`);
    if (url.changeFreq) lines.push(`    <changefreq>${url.changeFreq}</changefreq>`);
    const priority = validatePriority(url.priority);
    if (priority !== undefined) lines.push(`    <priority>${priority.toFixed(1)}</priority>`);

    if (url.alternates) {
      for (const [lang, href] of Object.entries(url.alternates)) {
        lines.push(`    <xhtml:link rel="alternate" hreflang="${escapeXml(lang)}" href="${escapeXml(href)}"/>`);
      }
    }

    if (url.images?.length) {
      for (const image of url.images) {
        lines.push('    <image:image>');
        lines.push(`      <image:loc>${escapeXml(image.url)}</image:loc>`);
        if (image.title) lines.push(`      <image:title>${escapeXml(image.title)}</image:title>`);
        if (image.caption) lines.push(`      <image:caption>${escapeXml(image.caption)}</image:caption>`);
        lines.push('    </image:image>');
      }
    }

    lines.push('  </url>');
  }

  lines.push('</urlset>');
  return lines.join('\n') + '\n';
}

export interface SitemapIndexItem {
  url: string;
  lastMod?: string;
}

/**
 * Render a sitemap index XML string (for splitting large sitemaps into files).
 */
export function generateSitemapIndex(items: SitemapIndexItem[]): string {
  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ];
  for (const item of items) {
    lines.push('  <sitemap>');
    lines.push(`    <loc>${escapeXml(item.url)}</loc>`);
    if (item.lastMod) lines.push(`    <lastmod>${escapeXml(item.lastMod)}</lastmod>`);
    lines.push('  </sitemap>');
  }
  lines.push('</sitemapindex>');
  return lines.join('\n') + '\n';
}


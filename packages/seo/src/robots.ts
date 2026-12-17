/**
 * @kt/seo — robots.txt generation
 */

export interface RobotsRule {
  userAgent: string | string[];
  allow?: string[];
  disallow?: string[];
  crawlDelay?: number;
}

export interface RobotsOptions {
  rules: RobotsRule[];
  sitemap?: string | string[];
}

/**
 * Render a robots.txt string.
 *
 * @example
 *   generateRobots({
 *     rules: [
 *       { userAgent: '*', disallow: ['/private/', '/admin'], allow: ['/public'] },
 *       { userAgent: 'Googlebot', disallow: [] },
 *     ],
 *     sitemap: 'https://example.com/sitemap.xml',
 *   });
 */

export function generateRobots(opts: RobotsOptions): string {
  const lines: string[] = [];

  for (const rule of opts.rules) {
    const agents = Array.isArray(rule.userAgent) ? rule.userAgent : [rule.userAgent];
    for (const agent of agents) {
      lines.push(`User-agent: ${agent}`);
    }

    if (rule.disallow?.length) {
      for (const path of rule.disallow) lines.push(`Disallow: ${path}`);
    }
    if (rule.allow?.length) {
      for (const path of rule.allow) lines.push(`Allow: ${path}`);
    }
    if (rule.crawlDelay !== undefined) lines.push(`Crawl-delay: ${rule.crawlDelay}`);

    lines.push('');
  }

  if (opts.sitemap) {
    const sitemaps = Array.isArray(opts.sitemap) ? opts.sitemap : [opts.sitemap];
    for (const sitemap of sitemaps) {
      lines.push(`Sitemap: ${sitemap}`);
    }
  }

  return lines.join('\n') + (lines.length ? '\n' : '');
}


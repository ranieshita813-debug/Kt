/**
 * @kt/seo — meta tags
 *
 * Declarative SEO meta tags for Kt views. Produces standard HTML `<meta>` /
 * `<link>` elements for title, description, robots, canonical URLs, Open
 * Graph, Twitter cards and more. Framework-agnostic: returns plain HTML
 * strings so it works with @kt/view, raw template strings, or any renderer.
 */

export interface SeoOptions {
  /** Document title (also used as og:title / twitter:title when not overridden). */
  title?: string;
  /** Suffix appended to the title, e.g. " | Kt Framework". */
  titleSuffix?: string;
  /** Separator between title and suffix. */
  titleSeparator?: string;
  /** Meta description. */
  description?: string;
  /** Meta keywords (deprecated by most search engines, still harmless). */
  keywords?: string[];
  /** Robots directives: 'index' | 'noindex', 'follow' | 'nofollow', etc. */
  robots?: string[];
  /** Canonical URL of the page. */
  canonical?: string;
  /** Alternate language variants: { 'en-US': '/en/page', 'x-default': '/' } */
  alternates?: Record<string, string>;
  /** Author name. */
  author?: string;
  /** Publisher name. */
  publisher?: string;
  /** Published date (ISO 8601). */
  publishedTime?: string;
  /** Modified date (ISO 8601). */
  modifiedTime?: string;
  /** Expiration date (ISO 8601). */
  expiresTime?: string;
  /** Open Graph overrides. */
  openGraph?: OpenGraphOptions;
  /** Twitter card overrides. */
  twitter?: TwitterOptions;
  /** Additional raw meta tags: { name: 'generator', content: 'Kt' } */
  customMeta?: Record<string, string>;
  /** Additional raw link tags: { rel: 'preload', href: '/font.woff2', as: 'font' } */
  customLinks?: Record<string, string>[];
}

export interface OpenGraphOptions {
  title?: string;
  description?: string;
  type?: 'website' | 'article';
  url?: string;
  images?: { url: string; width?: number; height?: number; alt?: string; type?: string }[];
  siteName?: string;
  locale?: string;
}

export interface TwitterOptions {
  card?: 'summary' | 'summary_large_image';
  site?: string;
  creator?: string;
}

/**
 * Escape text for safe placement inside an HTML attribute value.
 */
function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Build the full HTML string of SEO meta + link tags.
 *
 * @example
 *   const tags = seoMeta({
 *     title: 'Getting Started',
 *     titleSuffix: ' | Kt Framework',
 *     description: 'Learn how to install and run Kt.',
 *     canonical: 'https://kt.example.com/getting-started',
 *     openGraph: { type: 'article', siteName: 'Kt Framework' },
 *   });
 *   res.html('<!DOCTYPE><html><head>' + tags + '</head>...');
 */
export function seoMeta(opts: SeoOptions = {}): string {
  const {
    title,
    titleSuffix,
    titleSeparator = ' | ',
    description,
    keywords,
    robots = ['index', 'follow'],
    canonical,
    alternates,
    author,
    publisher,
    publishedTime,
    modifiedTime,
    expiresTime,
    openGraph,
    twitter,
    customMeta,
    customLinks,
  } = opts;

  const parts: string[] = [];

  if (title) {
    const fullTitle = titleSuffix ? `${title}${titleSeparator}${escapeAttr(titleSuffix)}` : title;
    parts.push(`<title>${escapeAttr(fullTitle)}</title>`);
  }

  if (description) parts.push(`<meta name="description" content="${escapeAttr(description)}">`);
  if (keywords?.length) parts.push(`<meta name="keywords" content="${escapeAttr(keywords.join(', '))}">`);
  if (robots.length) parts.push(`<meta name="robots" content="${escapeAttr(robots.join(', '))}">`);
  if (author) parts.push(`<meta name="author" content="${escapeAttr(author)}">`);
  if (publisher) parts.push(`<meta name="publisher" content="${escapeAttr(publisher)}">`);

  if (canonical) parts.push(`<link rel="canonical" href="${escapeAttr(canonical)}">`);

  if (alternates) {
    for (const [lang, href] of Object.entries(alternates)) {
      parts.push(`<link rel="alternate" hreflang="${escapeAttr(lang)}" href="${escapeAttr(href)}">`);
    }
  }

  // Published / modified / expiry
  if (publishedTime) parts.push(`<meta name="article:published_time" content="${escapeAttr(publishedTime)}">`);
  if (modifiedTime) parts.push(`<meta name="article:modified_time" content="${escapeAttr(modifiedTime)}">`);
  if (expiresTime) parts.push(`<meta name="article:expired_time" content="${escapeAttr(expiresTime)}">`);

  // Custom meta
  if (customMeta) {
    for (const [name, content] of Object.entries(customMeta)) {
      parts.push(`<meta name="${escapeAttr(name)}" content="${escapeAttr(content)}">`);
    }
  }

  // Custom links
  if (customLinks) {
    for (const link of customLinks) {
      const attrs = Object.entries(link)
        .map(([k, v]) => `${escapeAttr(k)}="${escapeAttr(v)}"`)
        .join(' ');
      parts.push(`<link ${attrs}>`);
    }
  }

  // Open Graph
  const og = openGraph ?? {};
  const ogType = og.type ?? 'website';
  const ogTitle = og.title ?? title;
  const ogDescription = og.description ?? description;
  const ogUrl = og.url ?? canonical;
  const ogSiteName = og.siteName ?? publisher;
  const ogLocale = og.locale ?? 'en_US';

  parts.push(`<meta property="og:type" content="${ogType}">`);
  if (ogTitle) parts.push(`<meta property="og:title" content="${escapeAttr(ogTitle)}">`);
  if (ogDescription) parts.push(`<meta property="og:description" content="${escapeAttr(ogDescription)}">`);
  if (ogUrl) parts.push(`<meta property="og:url" content="${escapeAttr(ogUrl)}">`);
  if (ogSiteName) parts.push(`<meta property="og:site_name" content="${escapeAttr(ogSiteName)}">`);
  parts.push(`<meta property="og:locale" content="${escapeAttr(ogLocale)}">`);
  if (og.images?.length) {
    for (const image of og.images) {
      parts.push(`<meta property="og:image" content="${escapeAttr(image.url)}">`);
      if (image.width) parts.push(`<meta property="og:image:width" content="${image.width}">`);
      if (image.height) parts.push(`<meta property="og:image:height" content="${image.height}">`);
      if (image.alt) parts.push(`<meta property="og:image:alt" content="${escapeAttr(image.alt)}">`);
      if (image.type) parts.push(`<meta property="og:image:type" content="${escapeAttr(image.type)}">`);
    }
  }

  // Twitter cards
  const tw = twitter ?? {};
  const twCard = tw.card ?? (og.images?.length ? 'summary_large_image' : 'summary');
  parts.push(`<meta name="twitter:card" content="${twCard}">`);
  if (tw.site) parts.push(`<meta name="twitter:site" content="${escapeAttr(tw.site)}">`);
  if (tw.creator) parts.push(`<meta name="twitter:creator" content="${escapeAttr(tw.creator)}">`);
  if (ogTitle) parts.push(`<meta name="twitter:title" content="${escapeAttr(ogTitle)}">`);
  if (ogDescription) parts.push(`<meta name="twitter:description" content="${escapeAttr(ogDescription)}">`);
  if (ogUrl) parts.push(`<meta name="twitter:url" content="${escapeAttr(ogUrl)}">`);
  if (og.images?.[0]) parts.push(`<meta name="twitter:image" content="${escapeAttr(og.images[0].url)}">`);

  return parts.join('\n  ');
}

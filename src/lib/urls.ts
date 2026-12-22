export function bookPath(id: string): string {
  return `/book/${id}`;
}

/** The public URL of a page. Astro.url ends in .html during a build; Cloudflare serves it without. */
export function canonicalUrl(pathname: string, site: URL): string {
  const path = pathname
    .replace(/\.html$/, '')
    .replace(/\/index$/, '/')
    .replace(/(.)\/$/, '$1');
  return new URL(path, site).href;
}

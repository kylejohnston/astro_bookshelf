import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { bookPath, canonicalUrl } from '../lib/urls';

export const GET: APIRoute = async ({ site }) => {
  const books = await getCollection('book');
  const paths = ['/', '/list', '/favorites', '/about', ...books.map((book) => bookPath(book.id))];
  const urls = paths.map((path) => `<url><loc>${canonicalUrl(path, site!)}</loc></url>`);

  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>`,
    { headers: { 'Content-Type': 'application/xml' } },
  );
};

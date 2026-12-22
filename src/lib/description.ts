const MAX_LENGTH = 160;

/** The first paragraph of a book's Markdown as plain text, for meta tags. */
export function plainDescription(body: string, fallback: string): string {
  const paragraph = body.trim().split(/\n\s*\n/)[0];
  if (!paragraph || paragraph.startsWith('#')) return fallback;

  const text = paragraph
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1') // links and images
    .replace(/[*`]|\b_|_\b/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (text.length <= MAX_LENGTH) return text;

  const cut = text.slice(0, MAX_LENGTH);
  return cut.slice(0, cut.lastIndexOf(' ')) + '…';
}

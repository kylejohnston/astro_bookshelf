/**
 * Genre suggestions from Open Library, used only when adding a book
 */

import type { Genre } from '../../src/lib/genres.js';

/**
 * Find an ISBN in a store link, or in an ISBN typed with or without hyphens.
 * Kindle IDs (B0...) look similar in Amazon links but aren't ISBNs.
 */
export function isbnFrom(text: string): string | undefined {
  const typed = text.replace(/[-\s]/g, '').toUpperCase();
  if (/^(97[89]\d{10}|\d{9}[\dX])$/.test(typed)) return typed;
  return text.match(/(?<!\d)97[89]\d{10}(?!\d)/)?.[0]
    ?? text.match(/\/(?:dp|gp\/product)\/(\d{9}[\dX])\b/)?.[1];
}

/**
 * Look up a book's subjects. Returns an empty list if anything goes wrong,
 * so that adding a book works offline.
 */
export async function fetchSubjects(isbn: string, timeoutMs = 3000): Promise<string[]> {
  try {
    const key = `ISBN:${isbn}`;
    const url = `https://openlibrary.org/api/books?bibkeys=${key}&jscmd=data&format=json`;
    const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    if (!response.ok) return [];
    const data = await response.json() as Record<string, { subjects?: { name: string }[] }>;
    return (data[key]?.subjects ?? []).map(subject => subject.name);
  } catch {
    return [];
  }
}

const FICTION: [Genre, RegExp][] = [
  ['Science fiction', /science fiction|sci-?fi|dystopia|space (warfare|colon)|life on other planets|time travel|cyberpunk|robots/i],
  ['Fantasy & horror', /fantasy|horror|magic|supernatural|paranormal|occult|ghost|vampire|zombie|mytholog/i],
  ['Mystery & thriller', /thriller|suspense|mystery|detective|\bspy\b|\bspies\b|crime|murder/i],
];

const NONFICTION: [Genre, RegExp][] = [
  ['Biography & memoir', /biograph|memoir|diaries|correspondence/i],
  ['History & politics', /\bhistory\b|politic|government|race relations|civilization/i],
  ['True crime', /true crime|murder|criminals|organized crime|fraud/i],
  ['Science & nature', /\bscience\b|biology|physics|evolution|animal|nature|medical|medicine|neuroscience|cosmology|epidemic/i],
  ['Technology', /artificial intelligence|computer|internet|social media|hackers|technological|software/i],
  ['Psychology & self-help', /psycholog|self-|conduct of life|happiness|success|spiritual|mind and body|relationships/i],
  ['Business', /business|management|marketing|advertising|entrepreneur|leadership|econom|finance/i],
  ['Design & creativity', /design|creativ|graphic|typograph|\bart\b|\bartists?\b|authorship|songwriting/i],
];

/**
 * Suggest up to two genres, by how many subjects mention each one
 */
export function suggestGenres(subjects: string[]): Genre[] {
  const isFiction = subjects.some(s => /\b(fiction|novels?)\b/i.test(s) && !/non-fiction/i.test(s));
  const ranked = (isFiction ? FICTION : NONFICTION)
    .map(([genre, pattern]) => ({ genre, count: subjects.filter(s => pattern.test(s)).length }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count)
    .map(({ genre }) => genre);
  if (isFiction && ranked.length === 0) return ['Literary & general fiction'];
  return ranked.slice(0, 2);
}

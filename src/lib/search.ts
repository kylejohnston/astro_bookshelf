import { GENRES, genreSlug } from './genres';


/** One book in /books.json, most recently read first */
export interface IndexEntry {
  id: string;
  title: string;
  author: string;
  genres: string[]; // slugs
  years: number[]; // finished, and reread if different
  date: string; // as shown on the list page
  fav?: 1;
  notes?: 1;
  reread?: 1;
  img: string; // 480px cover, inside /_astro/
  h: number; // its height
}

export interface SearchState {
  q: string;
  genre: string; // slug
  year: string;
  fav: boolean;
  notes: boolean;
}

/**
 * Lowercase words without accents, apostrophes or punctuation, separated by
 * single spaces. Initials are joined, so "N.K.", "N. K." and "nk" are the same.
 */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/(^| )\p{L}( \p{L})+(?= |$)/gu, initials => ' ' + initials.replace(/ /g, ''))
    .trim();
}

/** Whether the state narrows the shelf at all */
export function isActive(state: SearchState): boolean {
  return Boolean(normalize(state.q) || state.genre || state.year || state.fav || state.notes);
}

/** Read the state from a URL, ignoring anything that isn't a valid filter */
export function parseState(params: URLSearchParams): SearchState {
  const genre = params.get('genre') ?? '';
  const year = params.get('year') ?? '';
  return {
    q: params.get('q') ?? '',
    genre: GENRES.some(g => genreSlug(g) === genre) ? genre : '',
    year: /^\d{4}$/.test(year) ? year : '',
    fav: params.get('fav') === '1',
    notes: params.get('notes') === '1',
  };
}

/** Write the state as a query string without the "?". Empty when nothing is set. */
export function stateToParams(state: SearchState): string {
  const params = new URLSearchParams();
  if (normalize(state.q)) params.set('q', state.q.trim());
  if (state.genre) params.set('genre', state.genre);
  if (state.year) params.set('year', state.year);
  if (state.fav) params.set('fav', '1');
  if (state.notes) params.set('notes', '1');
  return params.toString();
}

/** Apply the filters, without the query */
export function filterBooks(books: IndexEntry[], { genre, year, fav, notes }: SearchState): IndexEntry[] {
  return books.filter(book =>
    (!genre || book.genres.includes(genre)) &&
    (!year || book.years.includes(Number(year))) &&
    (!fav || book.fav) &&
    (!notes || book.notes));
}

/** Edits needed to turn one word into the other. Swapping two neighboring letters is one edit. */
function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
}

/** Whether a typed word is probably a misspelling of the word, or of its start */
function isTypo(typed: string, word: string): boolean {
  if (typed.length < 4 || typed[0] !== word[0]) return false;
  const allowed = typed.length < 8 ? 1 : 2;
  return distance(typed, word) <= allowed ||
    // Not for short words: "dune" would find "Dungeon"
    (typed.length > 4 && distance(typed, word.slice(0, typed.length)) <= allowed);
}

const withoutArticle = (text: string) => text.replace(/^(the|an?) /, '');

/** How closely a book matches a normalized query: 4 is its title, 1 needs a typo allowed, 0 is no match */
function closeness(book: IndexEntry, query: string): number {
  const title = normalize(book.title);
  if (title === query || normalize(book.title.split(':')[0]) === query) return 4;
  if (withoutArticle(title).startsWith(withoutArticle(query))) return 3;

  const typed = query.split(' ');
  const words = normalize(`${book.title} ${book.author}`).split(' ');
  if (typed.every(t => words.some(w => w.startsWith(t)))) return 2;
  if (typed.every(t => words.some(w => w.startsWith(t) || isTypo(t, w)))) return 1;
  return 0;
}

/**
 * The books that match the filters and query. Closest matches come first, then
 * favorites, then the most recently read, which is the order of the index.
 */
export function searchBooks(books: IndexEntry[], state: SearchState): IndexEntry[] {
  const filtered = filterBooks(books, state);
  const query = normalize(state.q);
  if (!query) return filtered;

  const matches = filtered
    .map(book => ({ book, close: closeness(book, query) }))
    .filter(({ close }) => close > 0);
  // Typo matches only help when nothing matches as typed
  const typosOnly = matches.every(({ close }) => close === 1);
  return matches
    .filter(({ close }) => typosOnly || close > 1)
    .sort((a, b) => b.close - a.close || (b.book.fav ?? 0) - (a.book.fav ?? 0))
    .map(({ book }) => book);
}

/** The number of results, named after the favorites and notes filters: "8 favorites with notes" */
export function countLabel(n: number, { fav, notes }: SearchState): string {
  return `${n || 'No'} ${fav ? 'favorite' : 'book'}${n === 1 ? '' : 's'}${notes ? ' with notes' : ''}`;
}

/** Whether every word of the query starts a word of the text */
export function hasWordStart(text: string, query: string): boolean {
  const words = normalize(text).split(' ');
  return normalize(query).split(' ').every(typed => words.some(word => word.startsWith(typed)));
}

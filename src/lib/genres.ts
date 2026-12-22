// The only genres a book can have. Shared by the content schema and admin tool.
export const GENRES = [
  'Literary & general fiction',
  'Science fiction',
  'Fantasy & horror',
  'Mystery & thriller',
  'Biography & memoir',
  'History & politics',
  'True crime',
  'Science & nature',
  'Technology',
  'Psychology & self-help',
  'Business',
  'Design & creativity',
] as const;

export type Genre = (typeof GENRES)[number];

/** The genre's name in URLs, e.g. "history-politics" */
export function genreSlug(genre: Genre): string {
  return genre.toLowerCase().replace(/[^a-z]+/g, '-');
}

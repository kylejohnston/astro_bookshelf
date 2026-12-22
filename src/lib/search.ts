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

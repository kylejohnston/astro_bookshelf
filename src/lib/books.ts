import { getCollection, type CollectionEntry } from 'astro:content';

/** Every book, most recently added or reread first */
export async function booksByRecency(): Promise<CollectionEntry<'book'>[]> {
  const date = (book: CollectionEntry<'book'>) => (book.data.reread ?? book.data.added).valueOf();
  return (await getCollection('book')).sort((a, b) => date(b) - date(a));
}

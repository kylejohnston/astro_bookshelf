interface Book {
  id: string;
  data: { author: string; genres: string[]; favorite?: boolean; added: Date; reread?: Date };
}

/** Up to four books to read next, or none if there's only one candidate */
export function relatedBooks<T extends Book>(book: T, all: T[]): T[] {
  const readOn = ({ data }: Book) => (data.reread ?? data.added).valueOf();
  const related = all
    .filter(other => other.id !== book.id)
    .map(other => ({
      other,
      score: (other.data.author === book.data.author ? 3 : 0) +
        other.data.genres.filter(genre => book.data.genres.includes(genre)).length,
      apart: Math.abs(readOn(other) - readOn(book)), // varies the choice from page to page
    }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score ||
      Number(b.other.data.favorite ?? false) - Number(a.other.data.favorite ?? false) ||
      a.apart - b.apart)
    .slice(0, 4)
    .map(({ other }) => other);
  return related.length > 1 ? related : [];
}

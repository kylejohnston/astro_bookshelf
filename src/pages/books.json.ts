// The index behind the shelf search, fetched only when someone searches
import type { APIRoute } from 'astro';
import { getImage } from 'astro:assets';
import { booksByRecency } from '../lib/books';
import { formatDate } from '../lib/format';
import { genreSlug } from '../lib/genres';
import type { IndexEntry } from '../lib/search';

export const GET: APIRoute = async () => {
  const entries = await Promise.all((await booksByRecency()).map(async ({ id, data }): Promise<IndexEntry> => {
    const cover = await getImage({ src: data.coverImage, width: 480 });
    const years = [data.finishDate ?? data.added, data.reread].flatMap(date => date?.getUTCFullYear() ?? []);
    return {
      id,
      title: data.title,
      author: data.author,
      genres: data.genres.map(genreSlug),
      years: [...new Set(years)],
      date: formatDate(data.reread ?? data.added),
      fav: data.favorite ? 1 : undefined, // JSON leaves out undefined
      notes: data.notes ? 1 : undefined,
      reread: data.reread ? 1 : undefined,
      img: cover.src.replace('/_astro/', ''),
      h: Math.round(480 * data.coverImage.height / data.coverImage.width),
    };
  }));
  return Response.json(entries);
};

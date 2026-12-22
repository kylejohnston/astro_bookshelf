// 1. Import utilities from `astro:content`
import { z, defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { GENRES } from './lib/genres';

// 2. Define the book collection using the Content Layer API
const book = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/book' }),
  schema: ({ image }) => z.object({
    title: z.string(),
    author: z.string(),
    genres: z.array(z.enum(GENRES)).min(1).max(2),
    coverImage: image(), // Path from the book file, e.g. "../../assets/covers/aurora.webp"
    startDate: z.coerce.date().optional(),
    finishDate: z.coerce.date().optional(),
    added: z.coerce.date(),
    reread: z.coerce.date().optional(),
    favorite: z.boolean().optional(),
    notes: z.boolean().optional(),
    library: z.string().optional(),
    bookshop: z.string().optional(),
    amazon: z.string().optional(),
    other: z.string().optional().nullable(),
  }),
});

// 3. Export a single `collections` object to register your collection(s)
export const collections = { book };

# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

- `npm run dev`: development server
- `npm run build`: production build to `dist/`, including the Pagefind search index
- `npm test`: unit tests; run one file with `node --import tsx --test tests/admin.test.ts`
- `npm run check`: generate Worker types, then type-check
- `npm run dev:cf`: build, then serve through Wrangler, which handles clean URLs and 404s as production does
- `npm run add`: add a book through the interactive CLI (`npm run admin` for the full menu)

## Deployment

Cloudflare builds and deploys the site whenever a commit reaches `main` on GitHub, so merging a pull request publishes it. Work on a branch.

## Architecture

This is a static Astro site listing books Kyle has read. Every page is generated from one content collection, `book`, with one Markdown file per book in `src/content/book/`. The schema is in `src/content.config.ts`. The file name is the URL slug.

- **Book files:** the body starts with a description. Reading highlights follow under a `### Notes & Highlights` heading as blockquotes, and `notes: true` in the frontmatter turns on the notes badge. Dates are `YYYY-MM-DD`. Books sort by `reread`, falling back to `added`.
- **Covers:** files live in `src/assets/covers/`, and `coverImage` is a path relative to the book file. Astro resizes them at build time, and a missing file fails the build.
- **Genres:** every book has one or two `genres` from the fixed list in `src/lib/genres.ts`, and the build fails without them. `npm run add` suggests them from Open Library through `scripts/lib/open-library.ts`; the site and its build never call it.
- **Shelf views:** `src/pages/[...page].astro` is the paginated home page, `list.astro` shows every book as text, and `favorites.astro` shows books with `favorite: true`.
- **Clean URLs:** `build.format` is `file`, so pages are written as `name.html` and Cloudflare serves them as `/name`. `Astro.url` includes `.html` during a build.
- **Search:** Pagefind indexes only elements inside `data-pagefind-body`, which is the article in `src/layouts/BookLayout.astro`.
- **Admin CLI:** `scripts/` reads and writes book files directly, separately from Astro. A change to the schema usually needs a matching change in `scripts/lib/books.ts` and `src/content/book/.template`.
- **RSS:** item links in `src/pages/rss.xml.js` double as item IDs. Changing them makes every book appear as new to subscribers.
- **React and Agentation** are used only for a feedback toolbar during development.

Commit messages follow `.gitmessage`.

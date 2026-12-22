# Bookshelf: covers, genres, search, years and notes

Date: 2026-12-21. Status: approved 2026-12-21.

Items marked **(my call)** are Claude's proposals that Kyle has not explicitly confirmed.

## Intent

The site holds 298 books read since 2007. Kyle mostly searches it to find a book to recommend to someone else. Search currently works against that: it needs a query, misses typos, and has no genres to browse. The work also makes two underused parts of the collection visible: the reading history and the saved highlights.

## Goals

- Find a book to recommend without having a title in mind, and share the result as a link.
- Give every book one or two genres, with most of the work automated for new books.
- Give reading history (years) and highlights (notes) pages of their own.
- Make pages much lighter and fix the defects found in the audit.

## Non-goals

- Semantic or AI search in the browser, and any server-side search.
- A "want to read" list, accounts, ratings or comments.
- A literal bookshelf view with colored spines. It is a good later project.
- A visual redesign. New pages use the existing type, color and grid.

## Anti-goals

- Adding a book must not become more work. Genre lookup may fail or be offline without blocking `npm run add`.
- The site must remain browsable without JavaScript.
- No new runtime dependencies.

## Constraints

- Static Astro site on Cloudflare Workers static assets. Cloudflare builds and deploys it when a commit reaches `main` on GitHub, and this work does not change that. Each pull request therefore goes live when it is merged.
- Initial JavaScript stays under 100 KB, and the search index under 25 KB gzipped. A prototype index with genres and image URLs measured 18.4 KB.
- Semantic HTML, full keyboard support and visible focus.

## Approaches considered

**Search**

| Approach | Trade-off |
|---|---|
| A. Tune Pagefind | Smallest change, but results stay in a dropdown, typos still fail, and it cannot be used without a query |
| **B. The shelf is the search (picked by Kyle)** | More custom code, but covers filter in place, filters work without a query, and the state is a URL |
| C. Search by meaning | Handles vague queries, but needs a model download or a server |

**Genres**

| Approach | Trade-off |
|---|---|
| Fully automatic from Open Library | No review, but a trial left 67 books without a genre and gave *Moby-Dick* six |
| Fully manual | Accurate, but 298 decisions |
| **Assisted (Claude's recommendation)** | One reviewed backfill, then a suggestion for each new book |

**Covers**

| Approach | Trade-off |
|---|---|
| Resize the files in `public/` | No code change, but one size for all screens and no build-time check |
| **Move to `src/` and use `astro:assets` (Kyle's request)** | Touches every book file once, then gives responsive sizes, hashed URLs and a build error for a missing cover |

## Design

The work ships as five pull requests, in this order. Genres come before the three features that use them.

### 1. Fixes and covers

Run `/init` first, because the project has no `CLAUDE.md`.

**Covers**

- `git mv` covers that are in use to `src/assets/covers/`. Change `coverImage` in the schema to `image()`, and rewrite that one line in all 298 files with a script. No other frontmatter line may change.
- Use `<Image>` in `BookShelf.astro` and `BookLayout.astro`. A trial used widths of 240, 480 and 720 for the grid, and 480 and 960 for the book page. The first row of the grid loads eagerly and the rest lazily.
- Update `scripts/admin.ts` and `scripts/lib/books.ts` to write the new path.
- Old `/covers/...` URLs stop working. **(my call)** Nothing in the site or RSS feed uses them.
- Seven covers are not referenced by any book. Kyle decides whether to delete them; they are not moved.

**Links and metadata**

- Link to `/book/<slug>` without a trailing slash everywhere on the site. This removes a redirect from every click. RSS links stay as they are, because the feed uses them as item IDs and changing them could show every book as new to subscribers.
- Add canonical URLs. `og:url` matches the canonical and has no `.html`.
- Paginated pages get their own title and canonical URL.
- Each book page uses its own cover as a JPEG social image, and a description that starts with the book's own text.
- Add a sitemap through a small endpoint, like the existing RSS one, and reference it from `robots.txt`.
- Add `404.astro`.
- Replace the `<a rel="me">` in `BaseHead.astro` with `<link rel="me">`.

**Hosting**

- Remove `worker.ts` and `main` from `wrangler.jsonc`, if a `wrangler dev` check confirms that clean URLs and the 404 page work without it.
- Add a `_headers` rule that caches `/_astro/*` as immutable.

**Styles and accessibility**

- Remove the stray semicolons in class names and the leftover `background: blue`. Fixing the semicolons activates spacing that has never applied, such as `md:gap-8`, so compare before and after at desktop width.
- Give the home and list pages an `<h1>`, visually hidden **(my call)**. Put the book title and author inside `<main>`.

**Admin tool and content**

- `today()` uses the local date instead of UTC.
- Titles and authors are escaped as valid YAML.
- Delete `updateBook`, which nothing calls and which would drop `reread` and `other`.
- Rewrite the irregular dates, such as `2020 Feb 15`, as `YYYY-MM-DD`.
- Set `notes: true` on *Seducing Strangers* and *You Look Like a Thing and I Love You*.

### 2. Genres

- Add `genres` to the schema: one or two values from a fixed list, required. The list lives in one module shared by the schema, search and admin tool.
- List, approved by Kyle on 2026-12-21:
  - Fiction: Literary & general fiction, Science fiction, Fantasy & horror, Mystery & thriller
  - Nonfiction: Biography & memoir, History & politics, True crime, Science & nature, Technology, Psychology & self-help, Business, Design & creativity
- Backfill: Claude proposes genres for every book from its title, author, description and Open Library subjects. Kyle reviews one table and can change the list itself at that point. Nothing is written to the book files before that review.
- New books: `npm run add` takes the ISBN from the Bookshop or Amazon link, or asks for it. It looks up Open Library with a short timeout and preselects suggested genres. If the lookup fails, the same picker appears with nothing selected.
- Book pages show their genres as text, between the notes and "Get a copy". They become links in section 3.

### 3. Search and sharing

```
[ Search titles, authors, notes…            ]
 ♥ Favorites   📝 Notes   Genre ▾   Year ▾
 Science fiction × ♥            9 books  [Copy link]
 [cover] [cover] [cover] [cover]
```

**Behavior**

- The search bar and filters appear on the home and list pages. Results replace the shelf in that page's own format: covers on home, rows on the list.
- Filters work with no query. Different filters combine with AND. Genre allows one value at a time **(my call)**.
- Clearing everything restores the original page and its pagination.
- State lives in the URL: `?q=`, `genre`, `year`, `fav`, `notes`. Opening such a URL shows the same results. Typing replaces the history entry; choosing a filter adds one, so Back works.
- **Changed 2026-12-22, after Kyle tried it:** there is no Copy link button, because the address bar already holds the link. Favorites and notes are icon buttons beside the search box, the clear button is an icon inside it, and a filter button shows and hides a row with genre and year. The row opens by itself when a link already filters by one of them.
- Genres on book pages link to the shelf filtered by that genre.
- The result count is announced to screen readers. No results shows a message and a button to clear the filters.

**Matching**

- Match against title and author first, ignoring case, accents and punctuation. Exact and prefix matches rank above typo matches. Allow one typo in words of 4 to 7 letters and two in longer words.
- Ties rank favorites first, then most recently read. Favorites are the best recommendations.
- A second group, "Found inside the text", comes from Pagefind, loaded only once someone types. It excludes books already shown. A result counts only if a matched word starts with what was typed, which stops `asimov` returning 193 books.
- Pagefind indexes descriptions and highlights only. Dates and "Get a copy" links are excluded.

**Parts**

- `/books.json`, a build-time index fetched when search is focused, a filter is used, or the URL already has search state.
- One pure module for matching and ranking, and one script that renders results and handles URL state.
- The Pagefind interface component is removed. `astro-pagefind` still builds the index.
- Without JavaScript the search controls are hidden and all pages still browse normally.

**More like this**

- Each book page shows four related books, computed at build time by same author and shared genres, with favorites first in a tie. It leaves out the section if fewer than two books qualify.

### 4. Years

- `/years` is a timeline of all years with counts, a small bar for each, and a few covers.
- `/years/2025` has covers grouped by month, total books, favorites, top genres, and links to the previous and next year. The address is `/years/2025` rather than `/2025` so it cannot clash with the numbered pages at `/2` to `/13` **(my call)**.
- Books are filed by `finishDate`. A reread also appears in the year of its `reread` date, marked as a reread, and is counted separately **(my call)**.
- The nine books from 2007 to 2014 share one page, `/years/before-2015`.
- Months with no books are omitted. The current year is labeled "so far".

### 5. Notes

- `/notes` shows highlights grouped by book, newest first, with a genre filter and a link to each book's notes section. There are 353 highlights in 77 books.
- All highlights total about 57 KB gzipped. The page shows the first highlight for each book and puts the rest in a native `<details>` element. It lists all of them in one page **(my call)**.
- A "Random highlight" button shows one highlight with its book and a link to it.
- Highlights are blockquotes under the "Notes & Highlights" heading. Books with that heading but no blockquotes are not listed on this page.
- `/years` and `/notes` are linked from the About page and from a small group beside the view icons. The spine navigation keeps its three items **(my call)**.

## Verification

- Every pull request passes `npm run build` and `astro check`.
- One small test file covers matching and ranking, using queries that fail today: `murikami` finds Murakami, `le carre` finds *The Spy Who Came in from the Cold*, `asimov` returns no title or author matches, and `amazon` no longer matches nearly every book.
- One small test covers date and YAML output from the admin tool, and one covers highlight extraction.
- After the cover change, a script confirms that only the intended frontmatter lines changed.
- Each new page is checked in a browser at phone and desktop widths, by keyboard, and with JavaScript off.

## Risks

- **Cloudflare build time.** The first optimized build took 28 seconds locally and later ones about 3. If Cloudflare does not keep the image cache, each deploy takes the longer time.
- **Open Library availability.** It is only used when adding a book, never by the live site or the build.

## Left to the builder

Exact image widths and quality, component boundaries, filter control styling, wording of empty states, and the layout details of the year and notes pages within the existing visual style.

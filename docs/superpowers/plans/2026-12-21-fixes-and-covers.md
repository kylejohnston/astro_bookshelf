# Fixes and Covers Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Serve responsive, cached covers and fix the link, metadata, hosting, style, accessibility and admin defects found in the audit.

**Architecture:** Covers move from `public/covers` to `src/assets/covers` and go through `astro:assets`, validated by the content schema. One small module, `src/lib/urls.ts`, decides every book link and canonical URL. Cloudflare's static asset handling replaces the custom Worker if a local check shows it is redundant.

**Tech Stack:** Astro 7, Tailwind 4, TypeScript, Wrangler, `node:test` run through the installed `tsx`.

**Spec:** `docs/superpowers/specs/2026-12-21-bookshelf-design.md`, section 1. Sections 2 to 5 get their own plans.

## Global Constraints

- Work on branch `2026-12-21-fixes-and-covers`, created from `2026-12-21-bookshelf-design`, so the design docs ship in this pull request.
- No new dependencies, runtime or development.
- The site must remain browsable without JavaScript.
- Merging to `main` deploys the site. Never push to `main`.
- Stage files by name. Never use `git add .` or `git add -N`.
- Commit subjects follow `.gitmessage`: `<type>(<scope>): <subject>`, imperative, under 72 characters.
- One-off migration scripts live in the session scratchpad and are not committed.
- Do not delete the seven unused covers: `agency-webb`, `how-to-absurd-scientific-advice`, `page_1`, `rosemarys-baby`, `steal-like-an-artist`, `the-ministry-for-the-future_og`, `the-topeka-school` (all `.webp`). They stay in `public/covers`.

## Review Focus

1. A book is added before its cover file exists: the admin tool warns and names the path to put it in, because the build will now fail. (Task 2)
2. A title contains double quotes or a backslash, or an author contains a colon: the file parses back to the same text. (Task 2)
3. A description starts with Markdown emphasis or is very long: the meta description is plain text of at most 160 characters. (Task 4)
4. An old link with a trailing slash or `.html`: it still reaches the book. (Task 5)
5. A visitor opens an unknown URL: they get a styled page with a link home and a 404 status. (Task 5)

---

### Task 1: Project guide and content cleanup

**Files:**
- Create: `CLAUDE.md` (through `/init`)
- Modify: about 25 files in `src/content/book/*.md`

**Interfaces:**
- Produces: every date in frontmatter is `YYYY-MM-DD`.

- [ ] **Step 1:** Create the branch, then run `/init`. The guide must mention that merging to `main` deploys, and list the `dev`, `build`, `check` and `add` commands.
- [ ] **Step 2:** With a scratchpad script, rewrite `startDate`, `finishDate`, `added` and `reread` values of the forms `2020 Feb 15`, `2023 July 4` and `2011-03-5` as `YYYY-MM-DD`. Edit those lines only, as text, without re-serializing the frontmatter.
- [ ] **Step 3:** Set `notes: true` in `seducing-strangers.md` and `you-look-like-a-think-and-i-love-you.md`.
- [ ] **Step 4: Verify.**

Run: `grep -nE '^(startDate|finishDate|added|reread):' src/content/book/*.md | grep -vE ': *[0-9]{4}-[0-9]{2}-[0-9]{2} *$'`
Expected: no output.

Run: `git diff --numstat -- src/content/book`
Expected: insertions equal deletions in every file. Compare each old and new date in the diff: 44 date lines, all the same calendar day.

- [ ] **Step 5:** Run `npm run build` (expected: 314 pages). Commit `CLAUDE.md` as `docs: add project guide`, and the books as `content(book): normalize dates and notes flags`.

### Task 2: Admin tool fixes

**Files:**
- Modify: `scripts/lib/utils.ts`, `scripts/lib/books.ts`, `scripts/admin.ts`, `package.json`
- Test: `tests/admin.test.ts`

**Interfaces:**
- Produces: `formatDate(date?: Date): string`, using the local date; `serializeFrontmatter(fm: BookFrontmatter, withPlaceholders?: boolean): string`, now exported; npm script `test`.

- [ ] **Step 1:** Add `"test": "node --import tsx --test tests/*.test.ts"` to `package.json`.
- [ ] **Step 2: Write the failing tests.**

```ts
process.env.TZ = 'America/Chicago';

test('formatDate uses the local day in the evening', () => {
  assert.equal(formatDate(new Date('2026-12-22T03:00:00Z')), '2026-12-21');
});

test('titles and authors survive a YAML round trip', () => {
  const title = 'The "Big" One: C:\\new';
  const author = 'Voss, Chris: with "Tahl" Raz';
  const { data } = matter(`---\n${serializeFrontmatter({
    title, author, coverImage: 'x.webp', added: '2026-12-21',
  })}---\n`);
  assert.equal(data.title, title);
  assert.equal(data.author, author);
});
```

- [ ] **Step 3:** Run `npm test`. Expected: both fail.
- [ ] **Step 4:** Build `formatDate` from the local year, month and day. Write `title` and `author` with `JSON.stringify`, which is valid double-quoted YAML. Delete `updateBook`, which nothing calls.
- [ ] **Step 5:** In `handleCreate`, after the file is created, call `p.log.warn` if the cover file does not exist. The message names the full path where it belongs and says the build fails without it. Use a `COVERS_DIR` constant exported from `books.ts`, set to `public/covers` for now.
- [ ] **Step 6:** Run `npm test`. Expected: 2 pass. Commit as `fix(book): use local dates and escape titles in admin tool`.

### Task 3: Move covers into the image pipeline

**Files:**
- Move: 298 files from `public/covers/` to `src/assets/covers/`
- Modify: `src/content.config.ts`, all 298 `src/content/book/*.md`, `src/content/book/.template`, `src/components/BookShelf.astro`, `src/layouts/BookLayout.astro`, the three pages that render books, `scripts/lib/books.ts`

**Interfaces:**
- Produces: `coverImage` is Astro `ImageMetadata`, stored in frontmatter as `../../assets/covers/<file>`; `BookShelf` takes an optional `eager?: boolean` prop.

- [ ] **Step 1:** With a scratchpad script, `git mv` each cover used by a book, and rewrite only its `coverImage:` line.
- [ ] **Step 2: Verify the content change.** Compare each book with the version before this task: the `coverImage` line is the only difference, and its file name is unchanged. Expected: 298 books checked, 0 problems, 7 files left in `public/covers`.
- [ ] **Step 3:** Change the schema to `schema: ({ image }) => z.object({ ... coverImage: image() ... })`.
- [ ] **Step 4:** In `BookShelf.astro`, render `<Image>` with `widths={[240, 480, 720]}`, `sizes="(min-width: 768px) 22vw, 45vw"` and `width={480}`, and remove the `//test` comment. Keep the class, alt text and hover rotation. Use `loading="eager"` when `eager` is set, otherwise `lazy`. The home and favorites pages pass `eager` for the first four books.
- [ ] **Step 5:** In `BookLayout.astro`, render `<Image>` with `widths={[480, 960]}`, `sizes="(min-width: 1024px) 480px, 90vw"` and `width={480}`. Load it eagerly, since it is at the top of the page on phones.
- [ ] **Step 6:** Point `COVERS_DIR` at `src/assets/covers`. `serializeFrontmatter` writes `../../assets/covers/<file>` when given a bare file name. Update `.template` to match, and add a test asserting that `coverImage: 'x.webp'` serializes to `../../assets/covers/x.webp`.
- [ ] **Step 7: Verify.** Run `npm test`, `npx astro check` and `npm run build`. Expected: 3 tests pass, 0 errors, 314 pages. `dist/index.html` has 24 covers with `srcset`, 4 of them eager. The 480w files for the home page total under 1 MB.
- [ ] **Step 8:** Temporarily point one book at a missing cover and build. Expected: the build fails and names the file. Restore it.
- [ ] **Step 9:** Commit as `perf(ui): serve responsive covers through astro assets`.

### Task 4: Links and metadata

**Files:**
- Create: `src/lib/urls.ts`, `src/lib/description.ts`, `src/pages/sitemap.xml.ts`
- Modify: `src/components/BaseHead.astro`, `src/components/BookShelf.astro`, `src/layouts/BookLayout.astro`, `src/pages/book/[...slug].astro`, `src/pages/[...page].astro`, `src/pages/list.astro`, `src/pages/favorites.astro`, `src/pages/about.astro`, `public/robots.txt`
- Test: `tests/lib.test.ts`

**Interfaces:**
- Produces: `bookPath(id: string): string`; `canonicalUrl(pathname: string, site: URL): string`; `plainDescription(body: string, fallback: string): string`. `BaseHead` props become `pageTitle`, `description`, `image?: string` and `card?: 'summary' | 'summary_large_image'`. It works out the canonical URL itself, so `permalink` is removed from every page.

- [ ] **Step 1: Write the failing tests.**

```ts
const site = new URL('https://books.kyleio.com/');

test('book links have no trailing slash', () => {
  assert.equal(bookPath('1q84'), '/book/1q84');
});

test('canonical URLs drop .html, index and trailing slashes', () => {
  assert.equal(canonicalUrl('/book/1q84.html', site), 'https://books.kyleio.com/book/1q84');
  assert.equal(canonicalUrl('/favorites/', site), 'https://books.kyleio.com/favorites');
  assert.equal(canonicalUrl('/index.html', site), 'https://books.kyleio.com/');
  assert.equal(canonicalUrl('/', site), 'https://books.kyleio.com/');
});

test('descriptions are short plain text', () => {
  assert.equal(plainDescription('*A Man* is [funny](https://x.com).\n\nMore.', 'F'), 'A Man is funny.');
  const long = plainDescription('word '.repeat(100), 'F');
  assert.ok(long.length <= 160 && long.endsWith('…') && !long.includes('wor…'));
  assert.equal(plainDescription('### Notes & Highlights\n> Quote', 'F'), 'F');
  assert.equal(plainDescription('', 'F'), 'F');
});
```

- [ ] **Step 2:** Run `npm test`. Expected: the new tests fail because the modules do not exist.
- [ ] **Step 3:** Implement the three functions. `plainDescription` uses the first paragraph, and returns the fallback if the body is empty or starts with a heading.
- [ ] **Step 4:** Use `bookPath` for every book link on the site, including the list page. Leave the links in `rss.xml.js` unchanged: the feed uses them as item IDs, so changing them could show all 298 books as new to subscribers.
- [ ] **Step 5:** In `BaseHead`, output `<link rel="canonical">` and an `og:url` with the same value. Replace the `<a rel="me">` with `<link rel="me" href="https://mastodon.online/@kylejohnston">`. `image` defaults to the existing `/social.png?v=1` and `card` to `summary_large_image`.
- [ ] **Step 6:** Book pages pass `plainDescription(book.body, ...)`, with the current description as the fallback. They also pass `card="summary"` and an absolute JPEG URL made with `getImage({ src: coverImage, width: 600, format: 'jpeg' })`.
- [ ] **Step 7:** Pages after the first are titled `Kyle Johnston’s Bookshelf · Page N`.
- [ ] **Step 8:** Write the sitemap endpoint, listing home, list, favorites, about and all books with canonical URLs. Add `Sitemap: https://books.kyleio.com/sitemap.xml` to `robots.txt`.
- [ ] **Step 9: Verify.** Run `npm test`, `npx astro check` and `npm run build`. Then, in `dist`:
  - No `href="/book/…/"` with a trailing slash remains in any HTML file.
  - The `<guid>` values in `rss.xml` are identical to those in a build of `main`.
  - Every page has exactly one canonical URL, equal to its `og:url`, with no `.html`.
  - The sitemap has 302 URLs.
  - In `book/1q84.html`, `og:image` is an absolute `.jpeg` or `.jpg` URL whose file exists in `dist`.
- [ ] **Step 10:** Commit as `fix(navigation): remove link redirects and add canonical metadata`.

### Task 5: 404 page, caching and Worker removal

**Files:**
- Create: `src/pages/404.astro`, `public/_headers`
- Modify: `wrangler.jsonc`, `README.md`
- Delete, if Step 3 passes: `src/worker.ts`

- [ ] **Step 1:** Create the 404 page with the standard head, navigation and footer, an `<h1>` reading "Page not found", and links to the shelf and the list. Give `BaseHead` a `noindex?: boolean` prop for it, which also leaves out the canonical URL.
- [ ] **Step 2:** Create `public/_headers`:

```
/_astro/*
  Cache-Control: public, max-age=31536000, immutable
```

- [ ] **Step 3:** Remove `main` and the `binding` line from `wrangler.jsonc`. Build, start `npx wrangler dev` in the background, and request each URL with `curl`:

| Request | Expected |
|---|---|
| `/`, `/list`, `/2`, `/book/1q84`, `/rss.xml` | 200 |
| `/book/1q84/`, `/book/1q84.html` | redirect to `/book/1q84` |
| `/nope-xyz` | 404, containing "Page not found" |
| any `/_astro/*.webp` from the home page | 200, with the immutable header |

Stop only the server started here. If every row matches, delete `worker.ts` with `git rm src/worker.ts`; if that is denied, give Kyle the command. If a row fails, restore `main` and the binding, keep the Worker, and report which row needed it.

- [ ] **Step 4:** In the README, change "Cloudflare Pages" to "Cloudflare Workers". Run `npm run check`. Expected: 0 errors.
- [ ] **Step 5:** Commit as `fix(config): add 404 page and long-lived asset caching`.

### Task 6: Styles and accessibility

**Files:**
- Modify: `src/pages/[...page].astro`, `src/pages/list.astro`, `src/pages/favorites.astro`, `src/layouts/BookLayout.astro`, `src/styles/global.css`

- [ ] **Step 1:** Take screenshots of `/`, `/list`, `/favorites` and `/book/1q84` at 390px and 1280px wide.
- [ ] **Step 2:** Remove the stray `;` from the seven class attributes that contain one: two in `favorites.astro`, three in `[...page].astro` and two in `list.astro`. Delete the `.pf-searchbox, .pagefind-searchbox { background: blue; }` rule.
- [ ] **Step 3:** Add `<h1 class="sr-only">` inside `<main>`: "Kyle Johnston’s Bookshelf" on the home page, with ", page N" added after the first page, and "All books" on the list.
- [ ] **Step 4:** In `BookLayout.astro`, make `<main>` the outer element around the `<article>`, and turn the inner `<main>` into a `<div class="book-text">`. Change the `.book-content main` selector in `global.css` to `.book-content .book-text`. The heading and cover now match `main` selectors such as `main .book-cover:hover` and `main h3`, so check for changes in the screenshots.
- [ ] **Step 5: Verify.**

Run: `grep -rnE 'class="[^"]*;' src --include='*.astro'`
Expected: no output.

After `npm run build`, every HTML file in `dist` has exactly one `<main>` and one `<h1>`. The About page's "Headline Test" is a paragraph and does not count.

- [ ] **Step 6:** Take the same screenshots again and compare. Expected differences: wider grid gaps and spacing on desktop. Fix anything else that changed. Tab through the home page and a book page to confirm focus order and visible focus.
- [ ] **Step 7:** Commit as `fix(layout): repair spacing classes and page landmarks`.

### Task 7: Final check and pull request

- [ ] **Step 1:** From a clean build, run `npm test`, `npm run check` and `npm run build`. Load the home page and a book page with JavaScript disabled, and confirm that covers and links work.
- [ ] **Step 2:** Record the home page cover weight before and after for the pull request description.
- [ ] **Step 3:** Ask Kyle before pushing. Then push the branch and open the pull request with `gh pr create`. In the description, include the before and after screenshots' findings, the seven unused covers with the command to delete them, and the note that merging deploys the site.

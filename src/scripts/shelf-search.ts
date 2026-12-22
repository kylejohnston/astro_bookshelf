// Runs the search controls on the home and list pages. The URL holds the
// search, so any result can be shared, reloaded or returned to with Back.
import { bookPath } from '../lib/urls';
import {
  filterBooks, hasWordStart, isActive, normalize, parseState, searchBooks, stateToParams, type IndexEntry, type SearchState,
} from '../lib/search';

const find = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;

const form = find<HTMLFormElement>('[data-shelf-search]');
const shelf = find('[data-shelf]');
const results = find('[data-results]');
const resultTemplate = find<HTMLTemplateElement>('template[data-result]');
const textResults = find('[data-text-results]');
const textList = find('[data-text-list]');
const textTemplate = find<HTMLTemplateElement>('template[data-text-result]');
const count = find('[data-count]');
const share = find<HTMLButtonElement>('[data-share]');
const clear = find<HTMLButtonElement>('[data-clear]');
const linkField = find<HTMLInputElement>('[data-link-field]');
const viewLinks = document.querySelectorAll<HTMLAnchorElement>('[data-view-link]');

const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement;
const useShareSheet = 'share' in navigator && matchMedia('(pointer: coarse)').matches;
const shareLabel = useShareSheet ? 'Share' : 'Copy link';
share.textContent = shareLabel;

function readControls(): SearchState {
  return {
    q: field('q').value,
    genre: field('genre').value,
    year: field('year').value,
    fav: field('fav').checked,
    notes: field('notes').checked,
  };
}

function setControls(state: SearchState) {
  field('q').value = state.q;
  field('genre').value = state.genre;
  field('year').value = state.year;
  if (!field('year').value) field('year').value = ''; // a year without books
  field('fav').checked = state.fav;
  field('notes').checked = state.notes;
}

let index: Promise<IndexEntry[]> | undefined;
function loadIndex(): Promise<IndexEntry[]> {
  if (index) return index;
  index = fetch('/books.json').then(async response => {
    if (!response.ok) throw new Error(`books.json: ${response.status}`);
    return await response.json() as IndexEntry[];
  });
  index.catch(() => { index = undefined; }); // try again next time
  return index;
}

function renderBooks(books: IndexEntry[], target: Element, template: HTMLTemplateElement) {
  target.replaceChildren(...books.map(book => {
    const item = template.content.cloneNode(true) as DocumentFragment;
    const text = (name: string, value: string) => {
      const element = item.querySelector(`[data-${name}]`);
      if (element) element.textContent = value;
    };
    item.querySelectorAll<HTMLAnchorElement>('[data-link]').forEach(link => { link.href = bookPath(book.id); });
    text('title', book.title);
    text('author', book.author);
    text('date', `${book.reread ? 'Reread' : 'Added'} ${book.date}`);
    text('badge', [book.fav && '♥︎', book.notes && '📝 Notes'].filter(Boolean).join(' · '));
    if (!book.fav && !book.notes) item.querySelector('[data-badge]')?.remove();
    if (!book.fav) item.querySelector('[data-fav]')?.remove();
    if (!book.notes) item.querySelector('[data-notes]')?.remove();

    const cover = item.querySelector<HTMLImageElement>('[data-cover]');
    if (cover) {
      cover.alt = `${book.title} by ${book.author}`;
      cover.height = book.h;
      cover.src = new URL(book.img, `${location.origin}/_astro/`).href;
    }
    return item;
  }));
}

interface Pagefind {
  search(query: string): Promise<{ results: { data(): Promise<{ url: string; content: string; excerpt: string }> }[] }>;
}

/** Up to 12 books whose description or notes contain the query, best first */
async function findInText(query: string, books: IndexEntry[], isCurrent: () => boolean) {
  const path = '/pagefind/pagefind.js'; // written after the build, so it can't be bundled
  const pagefind: Pagefind = await import(/* @vite-ignore */ path);
  const { results } = await pagefind.search(query);
  const byPath = new Map(books.map(book => [bookPath(book.id), book]));
  const found: { book: IndexEntry; excerpt: string }[] = [];

  for (let i = 0; i < results.length && found.length < 12 && isCurrent(); i += 30) {
    const pages = await Promise.all(results.slice(i, i + 30).map(result => result.data()));
    // Pagefind also matches parts of words, and every book has this heading
    const matches = pages.filter(({ content }) => hasWordStart(content.replace('Notes & Highlights', ''), query));
    if (!matches.length) break; // only parts of words from here on
    for (const { url, excerpt } of matches) {
      const book = byPath.get(url.replace(/\.html$/, ''));
      if (book) found.push({ book, excerpt });
    }
  }
  return found.slice(0, 12);
}

const plural = (n: number) => `${n} ${n === 1 ? 'book' : 'books'}`;

function showResults(show: boolean) {
  shelf.hidden = show;
  results.hidden = !show;
  if (!show) textResults.hidden = true;
}

let latest = 0;
async function update() {
  const turn = ++latest; // a slower, earlier update must not replace this one
  const state = readControls();
  const active = isActive(state);
  const params = stateToParams(state);

  viewLinks.forEach(link => { link.search = params; });
  clear.hidden = !active;
  linkField.hidden = true;
  if (!active) {
    showResults(false);
    share.hidden = true;
    count.textContent = '';
    return;
  }

  try {
    const index = await loadIndex();
    if (turn !== latest) return;
    const books = searchBooks(index, state);
    renderBooks(books, results, resultTemplate);
    showResults(true);
    share.hidden = books.length === 0;

    if (normalize(state.q)) {
      // Wait for a pause in typing, so the count isn't announced for every letter
      await new Promise(resolve => setTimeout(resolve, 250));
      if (turn !== latest) return;
    }
    const searchText = normalize(state.q).length >= 3;
    count.textContent = books.length ? plural(books.length) : searchText ? 'Searching…' : 'No books match.';
    if (!searchText) {
      textResults.hidden = true;
      return;
    }

    const shown = new Set(books);
    const others = filterBooks(index, state).filter(book => !shown.has(book));
    const found = await findInText(state.q, others, () => turn === latest)
      .catch(() => undefined); // the text search didn’t load
    if (turn !== latest) return;
    if (!found) {
      textResults.hidden = true;
      if (!books.length) count.textContent = 'No titles or authors match.';
      return;
    }
    renderBooks(found.map(({ book }) => book), textList, textTemplate);
    textList.querySelectorAll('[data-excerpt]').forEach((element, i) => {
      element.innerHTML = found[i].excerpt; // the site's own text, escaped by Pagefind
    });
    textResults.hidden = found.length === 0;
    share.hidden = books.length + found.length === 0;
    count.textContent =
      books.length && found.length ? `${plural(books.length)}, ${found.length} more inside the text` :
      found.length ? `${plural(found.length)}, found inside the text` :
      books.length ? plural(books.length) : 'No books match.';
  } catch {
    if (turn !== latest) return;
    showResults(false);
    share.hidden = true;
    count.textContent = 'Search isn’t available right now. You can still browse the shelf.';
  }
}

/** Put the state in the URL. Typing replaces the history entry; choosing a filter adds one. */
function saveUrl(method: 'pushState' | 'replaceState') {
  const params = stateToParams(readControls());
  const url = location.pathname + (params && `?${params}`);
  if (url !== location.pathname + location.search) history[method](null, '', url);
}

form.addEventListener('focusin', () => { loadIndex().catch(() => {}); }, { once: true });
form.addEventListener('submit', event => event.preventDefault());
form.addEventListener('input', event => {
  if (event.target === linkField) return;
  saveUrl(event.target === field('q') ? 'replaceState' : 'pushState');
  update();
});

clear.addEventListener('click', () => {
  form.reset();
  saveUrl('pushState');
  update();
  field('q').focus();
});

share.addEventListener('click', async () => {
  // Always the first page, so clearing the search there shows the whole shelf
  const link = new URL(form.dataset.home!, location.origin);
  link.search = stateToParams(readControls());

  if (useShareSheet) {
    try {
      return await navigator.share({ url: link.href });
    } catch (error) {
      if ((error as Error).name === 'AbortError') return; // the sheet was closed
    }
  }
  try {
    await navigator.clipboard.writeText(link.href);
    share.textContent = 'Link copied';
    setTimeout(() => { share.textContent = shareLabel; }, 2000);
  } catch {
    linkField.value = link.href;
    linkField.hidden = false;
    linkField.select();
  }
});

function restore() {
  setControls(parseState(new URLSearchParams(location.search)));
  update();
}
addEventListener('popstate', restore);

if (!isActive(parseState(new URLSearchParams(location.search))) && isActive(readControls())) {
  // Someone started searching before this script loaded
  saveUrl('replaceState');
  update();
} else {
  restore();
}

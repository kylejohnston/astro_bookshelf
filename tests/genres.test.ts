import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fetchSubjects, isbnFrom, suggestGenres } from '../scripts/lib/open-library.js';

test('ISBNs come from store links or typed text', () => {
  assert.equal(isbnFrom('https://bookshop.org/book/9781137279866'), '9781137279866');
  assert.equal(isbnFrom('https://bookshop.org/books/rosemarys-baby/9788711834404'), '9788711834404');
  assert.equal(isbnFrom('https://amazon.com/dp/1137279869'), '1137279869');
  assert.equal(isbnFrom('https://www.amazon.com/Some-Title/dp/080442957X?ref=x'), '080442957X');
  assert.equal(isbnFrom('978-0-307-47646-3'), '9780307476463');
  assert.equal(isbnFrom('https://amazon.com/dp/B0CHX1W1XY'), undefined);
  assert.equal(isbnFrom('https://share.libbyapp.com/title/4562535'), undefined);
  assert.equal(isbnFrom(''), undefined);
});

test('subjects suggest at most two genres', () => {
  assert.deepEqual(suggestGenres(['Science fiction', 'Fiction']), ['Science fiction']);
  assert.deepEqual(suggestGenres(['Fiction']), ['Literary & general fiction']);
  assert.deepEqual(suggestGenres(['Accessible book', 'nyt:hardcover_fiction=2011-12-3']), []);
  assert.deepEqual(suggestGenres([]), []);
  assert.ok(suggestGenres(['Fiction', 'Whaling', 'History', 'Psychology', 'Adventure', 'Horror', 'Nature']).length <= 2);
});

test('a failed lookup returns no subjects', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => { throw new Error('offline'); });
  assert.deepEqual(await fetchSubjects('9780307476463'), []);
  fetchMock.mock.mockImplementation(async () => new Response('busy', { status: 503 }));
  assert.deepEqual(await fetchSubjects('9780307476463'), []);
  fetchMock.mock.mockImplementation(async () => new Response('<html>'));
  assert.deepEqual(await fetchSubjects('9780307476463'), []);
  fetchMock.mock.mockImplementation(async () => new Response('{}'));
  assert.deepEqual(await fetchSubjects('9780307476463'), []);
});

test('a lookup returns subject names', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({
    'ISBN:9780307476463': { subjects: [{ name: 'Fiction' }, { name: 'Dystopian' }] },
  }));
  assert.deepEqual(await fetchSubjects('9780307476463'), ['Fiction', 'Dystopian']);
});

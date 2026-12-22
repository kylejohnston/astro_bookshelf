import assert from 'node:assert/strict';
import { test } from 'node:test';
import { plainDescription } from '../src/lib/description.js';
import { bookPath, canonicalUrl } from '../src/lib/urls.js';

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

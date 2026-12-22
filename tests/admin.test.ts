import assert from 'node:assert/strict';
import { test } from 'node:test';
import matter from 'gray-matter';
import { coverExists, serializeFrontmatter } from '../scripts/lib/books.js';
import { formatDate } from '../scripts/lib/utils.js';

process.env.TZ = 'America/Chicago';

test('formatDate uses the local day in the evening', () => {
  assert.equal(formatDate(new Date('2026-12-22T03:00:00Z')), '2026-12-21');
});

test('titles, authors and genres survive a YAML round trip', () => {
  const title = 'The "Big" One: C:\\new';
  const author = 'Voss, Chris: with "Tahl" Raz';
  const { data } = matter(`---\n${serializeFrontmatter({
    title, author, genres: ['Science fiction', 'Business'], coverImage: 'x.webp', added: '2026-12-21',
  })}---\n`);
  assert.equal(data.title, title);
  assert.equal(data.author, author);
  assert.deepEqual(data.genres, ['Science fiction', 'Business']);
});

test('cover file names become paths into src/assets', () => {
  const { data } = matter(`---\n${serializeFrontmatter({
    title: 'T', author: 'A', genres: ['Business'], coverImage: 'x.webp', added: '2026-12-21',
  })}---\n`);
  assert.equal(data.coverImage, '../../assets/covers/x.webp');
});

test('a cover saved with different letter case counts as missing', () => {
  assert.equal(coverExists('1q84.webp'), true);
  assert.equal(coverExists('1Q84.webp'), false);
});

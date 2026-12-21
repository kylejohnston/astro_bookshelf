import assert from 'node:assert/strict';
import { test } from 'node:test';
import matter from 'gray-matter';
import { serializeFrontmatter } from '../scripts/lib/books.js';
import { formatDate } from '../scripts/lib/utils.js';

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

test('cover file names become paths into src/assets', () => {
  const { data } = matter(`---\n${serializeFrontmatter({
    title: 'T', author: 'A', coverImage: 'x.webp', added: '2026-12-21',
  })}---\n`);
  assert.equal(data.coverImage, '../../assets/covers/x.webp');
});

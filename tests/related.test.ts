import assert from 'node:assert/strict';
import { test } from 'node:test';
import { relatedBooks } from '../src/lib/related.js';

const book = (id: string, author: string, genres: string[], added: string, favorite = false) =>
  ({ id, data: { author, genres, favorite, added: new Date(added) } });
const ids = (books: { id: string }[]) => books.map(b => b.id);

const target = book('target', 'A', ['x', 'y'], '2020-06-01');

test('author counts most, then shared genres, then favorites, then closest date', () => {
  const all = [
    book('far', 'B', ['x'], '2010-01-01'),
    book('near', 'B', ['x'], '2020-05-01'),
    book('favorite', 'B', ['x'], '2005-01-01', true),
    book('both genres', 'B', ['x', 'y'], '2001-01-01'),
    book('same author', 'A', ['z'], '2001-01-01'),
    book('unrelated', 'B', ['z'], '2020-06-01', true),
    target,
  ];
  assert.deepEqual(ids(relatedBooks(target, all)), ['same author', 'both genres', 'favorite', 'near']);
});

test('a single candidate is not worth a section', () => {
  assert.deepEqual(relatedBooks(target, [target, book('only', 'A', ['x'], '2020-01-01')]), []);
});

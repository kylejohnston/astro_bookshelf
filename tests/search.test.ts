import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  countLabel, hasWordStart, isActive, parseState, searchBooks, stateToParams, type IndexEntry, type SearchState,
} from '../src/lib/search.js';

const book = (title: string, author: string, extra: Partial<IndexEntry> = {}): IndexEntry => ({
  id: title, title, author, genres: [], years: [2020], date: '', img: '', h: 1, ...extra,
});

// Most recently read first, like /books.json
const books = [
  book('Co-Intelligence: Living and Working with AI', 'Ethan Mollick', { genres: ['technology', 'business'] }),
  book('How High We Go in the Dark', 'Sequoia Nagamatsu', { genres: ['science-fiction'] }),
  book('Dungeon Crawler Carl', 'Matt Dinniman', { fav: 1 }),
  book('Working the Command Line', 'Remy Sharp', { genres: ['technology'], notes: 1 }),
  book('Working', 'Robert A. Caro'),
  book('Dark Matter', 'Blake Crouch', { genres: ['science-fiction'], years: [2017, 2024] }),
  book('Dark Places', 'Gillian Flynn', { fav: 1 }),
  book('The Spy Who Came in from the Cold', 'John Le Carré'),
  book('1Q84', 'Haruki Murakami'),
  book('Agency: Starting a Creative Firm', 'Rick Webb', { fav: 1 }),
  book('Agency', 'William Gibson'),
  book('Neuromancer', 'William Gibson', { genres: ['science-fiction'], fav: 1 }),
  book('Old Man’s War', 'John Scalzi', { genres: ['science-fiction'] }),
  book('The Dare', 'Lesley Kane'),
  book('The Fifth Season', 'N.K. Jemisin'),
];

const none: SearchState = { q: '', genre: '', year: '', fav: false, notes: false };
const find = (state: Partial<SearchState>) => searchBooks(books, { ...none, ...state }).map(b => b.title);

test('typos and accents still find the author', () => {
  assert.deepEqual(find({ q: 'murikami' }), ['1Q84']);
  assert.deepEqual(find({ q: 'gibosn' }), ['Neuromancer', 'Agency']);
  assert.deepEqual(find({ q: 'le carre' }), ['The Spy Who Came in from the Cold']);
  assert.deepEqual(find({ q: 'mans war' }), ['Old Man’s War']);
});

test('initials match however they are typed', () => {
  for (const q of ['nk jemisin', 'n k jemisin', 'n.k. jemisin', 'N. K. Jemisin', 'jemisin']) {
    assert.deepEqual(find({ q }), ['The Fifth Season'], q);
  }
});

test('unrelated words find nothing', () => {
  for (const q of ['asimov', 'amazon', 'dune']) assert.deepEqual(find({ q }), [], q);
});

test('closer title matches come first', () => {
  assert.deepEqual(find({ q: 'working' }), [
    'Working', 'Working the Command Line', 'Co-Intelligence: Living and Working with AI',
  ]);
  assert.deepEqual(find({ q: 'spy' }), ['The Spy Who Came in from the Cold']);
});

test('favorites lead only among equally close matches', () => {
  assert.deepEqual(find({ q: 'agency' }), ['Agency: Starting a Creative Firm', 'Agency']);
  // "Dark Places" is an older favorite; "The Dare" would only match as a typo
  assert.deepEqual(find({ q: 'dark' }), ['Dark Places', 'Dark Matter', 'How High We Go in the Dark']);
  assert.deepEqual(find({ q: 'dark matter' }), ['Dark Matter']);
});

test('filters work without a query and combine', () => {
  assert.deepEqual(find({ genre: 'science-fiction' }), ['How High We Go in the Dark', 'Dark Matter', 'Neuromancer', 'Old Man’s War']);
  assert.deepEqual(find({ genre: 'science-fiction', fav: true }), ['Neuromancer']);
  assert.deepEqual(find({ year: '2017' }), ['Dark Matter']);
  assert.deepEqual(find({ year: '2024' }), ['Dark Matter']);
  assert.deepEqual(find({ notes: true, q: 'working' }), ['Working the Command Line']);
});

test('punctuation and spaces alone are not a query', () => {
  assert.equal(isActive({ ...none, q: ' ... ' }), false);
  assert.equal(find({ q: '...' }).length, books.length);
  assert.equal(stateToParams({ ...none, q: '   ' }), '');
});

test('search state survives a URL', () => {
  const state: SearchState = { q: 'a&b=<c>', genre: 'history-politics', year: '2024', fav: true, notes: true };
  assert.deepEqual(parseState(new URLSearchParams(stateToParams(state))), state);
  assert.equal(stateToParams(none), '');
});

test('unknown filters in a URL are ignored', () => {
  assert.deepEqual(parseState(new URLSearchParams('genre=nope&year=20x5&fav=2&other=1')), none);
});

test('text matches must start a word', () => {
  assert.equal(hasWordStart('A story by Isaac Asimov', 'asim'), true);
  assert.equal(hasWordStart('as I moved', 'asimov'), false);
  assert.equal(hasWordStart('LE CARRÉ wrote it', 'carre wro'), true);
  assert.equal(hasWordStart('only carre here', 'carre wro'), false);
});

test('the count names the favorites and notes filters', () => {
  const label = (n: number, state: Partial<SearchState> = {}) => countLabel(n, { ...none, ...state });
  assert.equal(label(2), '2 books');
  assert.equal(label(16, { fav: true }), '16 favorites');
  assert.equal(label(85, { notes: true }), '85 books with notes');
  assert.equal(label(8, { fav: true, notes: true }), '8 favorites with notes');
  assert.equal(label(1), '1 book');
  assert.equal(label(1, { fav: true, notes: true }), '1 favorite with notes');
  assert.equal(label(0, { notes: true }), 'No books with notes');
});

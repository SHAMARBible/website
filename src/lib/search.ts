import { fetchBookAcrostics } from '../api/acrosticFetcher';
import { BIBLE_BOOKS, BIBLE_BOOK_ORDER } from '../data/metadata/bibleBooks';
import { isOldTestament, sentenceOf } from './phrases';

export interface SearchEntry {
  bookId: string;
  chapter?: string;
  verse?: string;
  where: string;
  text: string;
}

const LIMIT = 12;
const squash = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, '');

let index: Promise<SearchEntry[]> | null = null;

/** Every book and chapter line. The books are read once, the first time someone searches. */
export const loadIndex = () => {
  index ??= Promise.all(BIBLE_BOOK_ORDER.map(async bookId => {
    const book = await fetchBookAcrostics(bookId);
    const { name } = BIBLE_BOOKS[bookId];
    const old = isOldTestament(bookId);
    const chapters = Object.entries(book.chapters);
    const entries: SearchEntry[] = [{ bookId, where: name, text: sentenceOf(book.acrostic, old) }];
    // The line for a one-chapter book is the book's own line, so it is listed once.
    if (chapters.length > 1) {
      chapters.forEach(([chapter, c]) => entries.push({ bookId, chapter, where: `${name} ${chapter}`, text: sentenceOf(c.acrostic, old) }));
    }
    return entries;
  })).then(books => books.flat()).catch(error => {
    index = null; // Try again on the next search.
    throw error;
  });
  return index;
};

const bookMatches = (bookId: string, typed: string) => {
  const { name, aliases = [] } = BIBLE_BOOKS[bookId];
  return [name, bookId, ...aliases].some(n => squash(n).startsWith(typed));
};

/** Finds a book ("ruth"), a chapter ("gen 27", "john 3:16"), or any words in a line ("shepherd"). */
export const search = (entries: SearchEntry[], query: string): SearchEntry[] => {
  const reference = query.trim().match(/^(\d?\s*[a-z][a-z ]*?)\s*(?:(\d+)(?:\s*:\s*(\d+)?)?)?$/i);
  const typed = reference ? squash(reference[1]) : '';
  const byReference = typed ? entries.flatMap((e): SearchEntry[] => {
    if (!bookMatches(e.bookId, typed)) return [];
    const { name, verses } = BIBLE_BOOKS[e.bookId];
    let [, , chapter, verse] = reference!;
    // "Jude 5" means verse 5, because Jude has only one chapter.
    if (verses.length === 1 && chapter && !verse && chapter !== '1') [chapter, verse] = ['1', chapter];
    const inBook = verses.length === 1 ? (!chapter || chapter === '1') : e.chapter === chapter;
    if (!inBook) return [];
    if (!verse) return [e];
    return Number(verse) >= 1 && Number(verse) <= verses[Number(chapter) - 1] ? [{ ...e, chapter, verse, where: `${name} ${chapter}:${verse}` }] : [];
  }) : [];
  // Matches from the start of a word, so "ruth" does not find "truth".
  const plain = (text: string) => ` ${text.toLowerCase().replace(/’/g, "'").replace(/[^a-z']+/g, ' ')}`;
  const words = plain(query.trim());
  const byWords = words.trim().length > 2 ? entries.filter(e => !byReference.includes(e) && plain(e.text).includes(words)) : [];
  return [...byReference, ...byWords].slice(0, LIMIT);
};

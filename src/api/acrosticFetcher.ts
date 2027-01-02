export interface SubwordMap {
  /** Set when the sheet names a translation, such as "BSB". */
  translation?: string;
  letter: string;
  /** The letter's place in the verse word, counting from 0. Set when there is a translation. */
  position?: number;
  word: string;
  verseWordCount: number;
}

export interface VerseAcrostic {
  acrostic: string;
  subwords: SubwordMap[];
}

export interface ChapterAcrostic {
  acrostic: string;
  chapterPhrase: string;
  verses: Record<string, VerseAcrostic>;
}

export interface BookAcrostic {
  acrostic: string;
  chapterGroupAcrosticHints: Record<string, string>;
  chapters: Record<string, ChapterAcrostic>;
}

export interface TestamentAcrostic {
  acrostic: string;
  bookGroupAcrosticHints: Record<string, string>;
}

export interface TestamentsData {
  meta: unknown;
  testaments: Record<string, TestamentAcrostic>;
  bookAcrostics: Record<string, string>;
}

// The phrases change often, and GitHub Pages lets a browser reuse a saved file for 10 minutes. This asks
// the server first each time, and the file is only sent again if it has changed.
const NEWEST: RequestInit = { cache: 'no-cache' };

/**
 * Fetches the top-level testament summaries containing overall NT and OT acrostics.
 */
export const fetchTestamentsOverview = async (): Promise<TestamentsData> => {
  const url = `${import.meta.env.BASE_URL}data/acrostics/testaments.json`;
  const response = await fetch(url, NEWEST);
  if (!response.ok) throw new Error(`Failed to fetch testaments overview`);
  return response.json();
};

const books = new Map<string, Promise<BookAcrostic>>();

/**
 * Fetches the complete chapters, verses, and subword mappings for a specific book ID (e.g., 'GEN').
 * Each book is fetched once. Uses Vite's BASE_URL to handle GitHub Pages repository paths safely.
 */
export const fetchBookAcrostics = (bookId: string): Promise<BookAcrostic> => {
  let book = books.get(bookId);
  if (!book) {
    book = fetch(`${import.meta.env.BASE_URL}data/acrostics/books/${bookId}.json`, NEWEST).then(response => {
      if (!response.ok) throw new Error(`Failed to fetch acrostics for book: ${bookId}`);
      return response.json();
    });
    book.catch(() => books.delete(bookId)); // A failed fetch can be tried again.
    books.set(bookId, book);
  }
  return book;
};

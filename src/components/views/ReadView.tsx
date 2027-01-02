import React, { useCallback, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { fetchBookAcrostics, type BookAcrostic, type ChapterAcrostic, type TestamentsData } from '../../api/acrosticFetcher';
import { fetchChapterText, type TextBlock } from '../../api/bibleText';
import { BIBLE_BOOKS, BIBLE_BOOK_ORDER } from '../../data/metadata/bibleBooks';
import { groupNote } from '../../data/metadata/groupNotes';
import { isOldTestament, letterPlace, lettersOf, sectionsOf } from '../../lib/phrases';
import { ChapterText } from '../shared/ChapterText';
import { Phrase } from '../shared/Phrase';

// The whole Bible on one page: a testament's phrase, then a line for each book. A book opens to a
// line for each chapter, and a chapter opens to its text.

export interface Target { bookId: string; chapter?: string; verse?: string }

const TESTAMENTS = [
  { key: 'OT', name: 'Old Testament', books: BIBLE_BOOK_ORDER.slice(0, 39) },
  { key: 'NT', name: 'New Testament', books: BIBLE_BOOK_ORDER.slice(39) }
];

/**
 * The verse words of a chapter by verse number, or none if any was written for an earlier version
 * of its line. A few cells in the sheet hold notes instead of a word, and are left out.
 */
const verseWordsOf = (chapter: ChapterAcrostic, letters: string, oldTestament: boolean): Record<string, string> => {
  const words = Object.entries(chapter.verses)
    .map(([verse, v]) => [verse, v.acrostic.replace(/\s*\(\d+\)/, '')])
    .filter(([, word]) => /^[a-z’'-]*[a-z]$/i.test(word));
  if (words.some(([verse, word]) => letterPlace(word, letters[Number(verse) - 1]) < 0)) return {};
  return Object.fromEntries(words.map(([verse, word]) => [verse, sectionsOf(word, oldTestament)[0]]));
};

/** The words of a testament's phrase, each at the place of the book its first letter belongs to. */
const wordStartsOf = (phrase: string): Record<number, string> => {
  const starts: Record<number, string> = {};
  let at = 0;
  phrase.split(/\s+/).forEach(word => {
    const count = lettersOf(word).length;
    if (count) starts[at] = word;
    at += count;
  });
  return starts;
};

// Whether the books are grouped under the words of their testament's line. Off until it is chosen,
// and then remembered in this browser.
const SECTIONS_KEY = 'shamar-sections';
const savedSections = () => {
  try { return localStorage.getItem(SECTIONS_KEY) === 'on'; } catch { return false; }
};

interface ChapterProps {
  bookId: string;
  number: string;
  chapter: ChapterAcrostic;
  text?: TextBlock[]; // only while the chapter is open
  target: Target | null;
  onToggle: () => void;
}

const Chapter: React.FC<ChapterProps> = ({ bookId, number, chapter, text, target, onToggle }) => {
  const old = isOldTestament(bookId);
  const letters = lettersOf(chapter.acrostic);
  const found = target?.bookId === bookId && target.chapter === number;
  return (
    <li id={`line-${bookId}-${number}`} className={found && !text ? 'found' : undefined}>
      <span className="label">{number}</span>
      <div>
        <button type="button" className="open-text" aria-expanded={!!text} onClick={onToggle}><Phrase sections={sectionsOf(chapter.acrostic, old)} /></button>
      </div>
      {text && <ChapterText idPrefix={`verse-${bookId}-${number}`} label={`${BIBLE_BOOKS[bookId].name} ${number}`} letters={letters} words={verseWordsOf(chapter, letters, old)} verses={chapter.verses} blocks={text} foundVerse={found ? target.verse : undefined} onClose={onToggle} />}
    </li>
  );
};

interface ReadViewProps {
  data: TestamentsData;
  target: Target | null;
  jump: boolean; // go to the target, rather than back to where the reader was
  hidden: boolean;
  seen: boolean; // the thread is drawn once, not every time the reader comes back
}

export const ReadView: React.FC<ReadViewProps> = ({ data, target, jump, hidden, seen }) => {
  const [books, setBooks] = useState<Record<string, BookAcrostic>>({});
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const [texts, setTexts] = useState<Record<string, TextBlock[]>>({}); // the open chapters, by "PSA-23"
  const [showSections, setShowSections] = useState(savedSections);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const openBooks = useCallback(async (ids: string[]) => {
    const loaded = await Promise.all(ids.map(async id => [id, await fetchBookAcrostics(id)] as const));
    // Drawn at once, so that a chapter can be scrolled to as soon as this returns.
    flushSync(() => {
      setFailed(false);
      setBooks(prev => ({ ...prev, ...Object.fromEntries(loaded) }));
      setOpen(prev => new Set([...prev, ...ids]));
    });
  }, []);

  const openText = useCallback(async (bookId: string, chapter: string) => {
    const [blocks, book] = await Promise.all([fetchChapterText(bookId, chapter), fetchBookAcrostics(bookId)]);
    flushSync(() => {
      setFailed(false);
      setBooks(prev => ({ ...prev, [bookId]: book })); // for the verse words
      setTexts(prev => ({ ...prev, [`${bookId}-${chapter}`]: blocks }));
    });
  }, []);

  const toggleBook = (id: string) => {
    if (!open.has(id)) return void openBooks([id]).catch(() => setFailed(true));
    setOpen(prev => new Set([...prev].filter(other => other !== id)));
  };

  const toggleText = (bookId: string, chapter: string) => {
    const key = `${bookId}-${chapter}`;
    if (!texts[key]) return void openText(bookId, chapter).catch(() => setFailed(true));
    flushSync(() => setTexts(prev => Object.fromEntries(Object.entries(prev).filter(([other]) => other !== key))));
    // Closing a long chapter from its end would leave the page far below it.
    const row = document.getElementById(`line-${key}`) ?? document.getElementById(`line-${bookId}`);
    if (row && row.getBoundingClientRect().top < 0) row.scrollIntoView({ block: 'center' });
  };

  const toggleSections = () => {
    setShowSections(!showSections);
    try { localStorage.setItem(SECTIONS_KEY, showSections ? 'off' : 'on'); } catch { /* It still works for this visit. */ }
  };

  const openAll = async () => {
    setBusy(true);
    try {
      await openBooks(BIBLE_BOOK_ORDER.filter(id => BIBLE_BOOKS[id].verses.length > 1));
    } catch {
      setFailed(true);
    }
    setBusy(false);
  };

  // Go to a place that was searched for, or that the address names. A verse opens its chapter's text.
  useEffect(() => {
    if (!target || !jump) return;
    const { bookId, chapter, verse } = target;
    let current = true;
    const show = async () => {
      if (BIBLE_BOOKS[bookId].verses.length > 1) await openBooks([bookId]);
      if (chapter && verse) await openText(bookId, chapter);
      if (!current) return;
      const row = document.getElementById(`verse-${bookId}-${chapter}-${verse}`)
        ?? document.getElementById(`line-${bookId}-${chapter}`)
        ?? document.getElementById(`line-${bookId}`);
      row?.scrollIntoView({ block: chapter ? 'center' : 'start' });
    };
    show().catch(() => setFailed(true));
    return () => { current = false; };
  }, [target, jump, openBooks, openText]);

  return (
    <div hidden={hidden} className={seen ? 'seen' : undefined}>
      {TESTAMENTS.map(({ key, name, books: ids }) => {
        const phrase = sectionsOf(data.testaments[key].acrostic, key === 'OT').join(' ');
        const wordStarts = wordStartsOf(phrase);
        const other = TESTAMENTS.find(t => t.key !== key)!;
        return (
          <section key={key} id={`testament-${key}`} className={`testament ${key.toLowerCase()}`}>
            <p className="label">
              {name}
              <button type="button" className="link" onClick={() => document.getElementById(`testament-${other.key}`)?.scrollIntoView()}>Go to the {other.name}</button>
            </p>
            <h1>{phrase}</h1>
            {key === 'OT' && (
              <>
                <p className="how">This is the whole Bible, told in one line for each book. Read down the thread. The blue letters spell the line above, one letter for each book. Open a book, and its letters do the same for its chapters. Open a chapter to read it.</p>
                <div className="depth">
                  <button type="button" onClick={openAll} disabled={busy}>{busy ? 'Opening…' : 'Open every chapter'}</button>
                  <button type="button" onClick={() => { setOpen(new Set()); setTexts({}); }}>Close them all</button>
                  <button type="button" onClick={toggleSections}>{showSections ? 'Hide sections' : 'Show sections'}</button>
                </div>
              </>
            )}
            {key === 'NT' && (
              <p className="how">The Old Testament ends still waiting for the Day of the LORD. The New Testament speaks of two comings. “Jesus has come” is the first. “To lead us to glory” looks ahead to the second, and it begins at Thessalonians, where his return becomes a main theme.</p>
            )}
            <ol className="thread">
              {ids.map((id, place) => {
                const { name: book, verses } = BIBLE_BOOKS[id];
                const old = isOldTestament(id);
                const isOpen = open.has(id) && !!books[id];
                const letters = lettersOf(data.bookAcrostics[id]);
                const onlyText = verses.length === 1 ? texts[`${id}-1`] : undefined;
                return (
                  <React.Fragment key={id}>
                    {showSections && wordStarts[place] && <li className="word-start"><span>{wordStarts[place]}</span> <span className="note">{groupNote(id, wordStarts[place])}</span></li>}
                    <li id={`line-${id}`} className={`book${isOpen || onlyText ? ' open' : ''}`}>
                      {/* A one-chapter book has a letter for each verse, so it opens straight to its text. */}
                      <button type="button" className="row" aria-expanded={isOpen || !!onlyText} onClick={() => (verses.length === 1 ? toggleText(id, '1') : toggleBook(id))}>
                        <Phrase sections={sectionsOf(data.bookAcrostics[id], old)} /><span className="label">{book}</span>
                      </button>
                      {onlyText && <ChapterText idPrefix={`verse-${id}-1`} label={book} letters={letters} words={verseWordsOf(books[id].chapters['1'], letters, old)} verses={books[id].chapters['1'].verses} blocks={onlyText} foundVerse={target?.bookId === id ? target.verse : undefined} onClose={() => toggleText(id, '1')} />}
                      {isOpen && <a href={`#practice-${id}`} className="link practice-link">Practice chapters</a>}
                      {isOpen && (
                        <ol className="chapters">
                          {Object.entries(books[id].chapters).map(([number, chapter]) => (
                            <Chapter key={number} bookId={id} number={number} chapter={chapter} text={texts[`${id}-${number}`]} target={target} onToggle={() => toggleText(id, number)} />
                          ))}
                        </ol>
                      )}
                    </li>
                  </React.Fragment>
                );
              })}
            </ol>
          </section>
        );
      })}
      {failed && <p className="notice" role="alert">That couldn’t load. Check your connection and try again.</p>}
    </div>
  );
};

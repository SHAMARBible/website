import React, { useCallback, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { fetchBookAcrostics, type BookAcrostic, type ChapterAcrostic, type TestamentsData } from '../../api/acrosticFetcher';
import { BIBLE_BOOKS, BIBLE_BOOK_ORDER } from '../../data/metadata/bibleBooks';
import { isOldTestament, lettersOf, sectionsOf } from '../../lib/phrases';
import { Phrase } from '../shared/Phrase';

// The whole Bible on one page: a testament's phrase, then a line for each book. A book opens to a
// line for each chapter, and a chapter with verse words opens to those.

export interface Target { bookId: string; chapter?: string }

const TESTAMENTS = [
  { key: 'OT', name: 'Old Testament', books: BIBLE_BOOK_ORDER.slice(0, 39) },
  { key: 'NT', name: 'New Testament', books: BIBLE_BOOK_ORDER.slice(39) }
];

/** The verse words of a chapter, or none if any was written for an earlier version of its line. */
const verseWordsOf = (chapter: ChapterAcrostic) => {
  const letters = lettersOf(chapter.acrostic);
  const words = Object.entries(chapter.verses)
    .filter(([, v]) => v.acrostic && v.subwords.length)
    .map(([verse, v]) => ({ verse, word: v.acrostic.replace(/\s*\(\d+\)/, ''), subwords: v.subwords.map(s => s.word).join(', ') }));
  return words.every(w => lettersOf(w.word)[0] === letters[Number(w.verse) - 1]) ? words : [];
};

const Chapter: React.FC<{ id: string; number: string; chapter: ChapterAcrostic; old: boolean; found: boolean }> = ({ id, number, chapter, old, found }) => {
  const [open, setOpen] = useState(false);
  const words = verseWordsOf(chapter);
  return (
    <li id={id} className={found ? 'found' : undefined}>
      <span className="label">{number}</span>
      <div>
        <Phrase sections={sectionsOf(chapter.acrostic, old)} />
        {words.length > 0 && (
          <button type="button" className="verses-btn" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'close verses' : 'verse by verse'}</button>
        )}
        {open && (
          <ol className="verses">
            {words.map(w => (
              <li key={w.verse}><span className="label">{w.verse}</span><Phrase sections={sectionsOf(w.word, old)} /><em>{w.subwords}</em></li>
            ))}
          </ol>
        )}
      </div>
    </li>
  );
};

export const ReadView: React.FC<{ data: TestamentsData; target: Target | null; hidden: boolean }> = ({ data, target, hidden }) => {
  const [books, setBooks] = useState<Record<string, BookAcrostic>>({});
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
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

  const toggle = (id: string) => {
    if (!open.has(id)) return void openBooks([id]).catch(() => setFailed(true));
    setOpen(prev => new Set([...prev].filter(other => other !== id)));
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

  // Go to a book or chapter that was searched for, or that the address names.
  useEffect(() => {
    if (!target) return;
    const { bookId, chapter } = target;
    let current = true;
    const show = () => {
      if (!current) return;
      const row = (chapter && document.getElementById(`line-${bookId}-${chapter}`)) || document.getElementById(`line-${bookId}`);
      row?.scrollIntoView({ block: chapter ? 'center' : 'start' });
    };
    if (BIBLE_BOOKS[bookId].verses.length === 1) show();
    else openBooks([bookId]).then(show, () => setFailed(true));
    return () => { current = false; };
  }, [target, openBooks]);

  return (
    <div hidden={hidden}>
      {TESTAMENTS.map(({ key, name, books: ids }) => (
        <section key={key} className={`testament ${key.toLowerCase()}`}>
          <p className="label">{name}</p>
          <h1>{sectionsOf(data.testaments[key].acrostic, key === 'OT').join(' ')}</h1>
          {key === 'OT' && (
            <>
              <p className="how">This is the whole Bible, told in one line for each book. Read down the thread. The blue letters spell the line above, one letter for each book. Open a book, and its letters do the same for its chapters.</p>
              <div className="depth">
                <button type="button" onClick={openAll} disabled={busy}>{busy ? 'Opening…' : 'Open every chapter'}</button>
                <button type="button" onClick={() => setOpen(new Set())}>Close them all</button>
              </div>
            </>
          )}
          <ol className="thread">
            {ids.map(id => {
              const { name: book, verses } = BIBLE_BOOKS[id];
              const old = isOldTestament(id);
              const isOpen = open.has(id) && !!books[id];
              const line = <><Phrase sections={sectionsOf(data.bookAcrostics[id], old)} /><span className="label">{book}</span></>;
              return (
                <li key={id} id={`line-${id}`} className={`book${isOpen ? ' open' : ''}`}>
                  {/* A one-chapter book has a letter for each verse, so there are no chapter lines to open. */}
                  {verses.length === 1
                    ? <div className="row">{line}</div>
                    : <button type="button" className="row" aria-expanded={isOpen} onClick={() => toggle(id)}>{line}</button>}
                  {isOpen && (
                    <ol className="chapters">
                      {Object.entries(books[id].chapters).map(([number, chapter]) => (
                        <Chapter key={number} id={`line-${id}-${number}`} number={number} chapter={chapter} old={old} found={target?.bookId === id && target.chapter === number} />
                      ))}
                    </ol>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      ))}
      {failed && <p className="notice" role="alert">Those chapters couldn’t load. Check your connection and try again.</p>}
    </div>
  );
};

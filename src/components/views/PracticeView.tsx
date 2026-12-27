import React, { useEffect, useMemo, useRef, useState } from 'react';
import { fetchBookAcrostics, type TestamentsData } from '../../api/acrosticFetcher';
import { BIBLE_BOOKS, BIBLE_BOOK_ORDER } from '../../data/metadata/bibleBooks';
import { isOldTestament, sentenceOf } from '../../lib/phrases';
import { answered, isKept, loadRecords, NEW_AT_ONCE, planBook, planToday, saveRecords } from '../../lib/practice';

// Every day: the two testament phrases first, then the line for each book, one new line at a time.
// Or one book's chapters, from its link on the Read page. Chapters that have been started come back
// in the daily practice when they are due.

interface Line {
  id: string;
  where: string;
  text: string;
  parent?: { text: string; letter: number }; // a chapter's book line, and which of its letters this is
}

/** The book's line, with the letter that this chapter begins with in blue. */
const ParentLine: React.FC<{ text: string; letter: number }> = ({ text, letter }) => {
  const at = [...text.matchAll(/[A-Za-z]/g)][letter - 1]?.index ?? 0;
  return <p className="parent">{text.slice(0, at)}<b className="first">{text[at]}</b>{text.slice(at + 1)}</p>;
};

/** One line to say. A new one starts in full, and one that has come back starts covered. */
const Card: React.FC<{ line: Line; isNew: boolean; moveFocus: boolean; onAnswer: (knewIt: boolean) => void }> = ({ line, isNew, moveFocus, onAnswer }) => {
  const words = line.text.split(' ');
  const [shown, setShown] = useState(isNew ? words.length : 0);
  const [covered, setCovered] = useState(!isNew);
  const main = useRef<HTMLButtonElement>(null);
  const stage = !covered ? 'learn' : shown < words.length ? 'recall' : 'check';

  // Keeps Enter on the next step, but doesn't take the focus when the page first opens.
  const focused = useRef<string | null>(moveFocus ? null : stage);
  useEffect(() => {
    if (focused.current === stage) return;
    focused.current = stage;
    main.current?.focus();
  }, [stage]);

  return (
    <div className="card">
      <p className="label">{line.where}</p>
      {line.parent && <ParentLine {...line.parent} />}
      <p className="recall">
        {words.map((word, i) => {
          const at = word.search(/[A-Za-z]/);
          const start = word.slice(0, at + 1);
          return (
            <React.Fragment key={i}>
              <span className={`w${i >= shown ? ' hid' : ''}`}>
                {i === 0 ? <span className="first">{start}</span> : start}
                <span className="rest" aria-hidden={i >= shown}>{word.slice(at + 1)}</span>
              </span>{' '}
            </React.Fragment>
          );
        })}
      </p>
      <div className="actions">
        {stage === 'learn' && <button ref={main} type="button" className="btn main" onClick={() => { setShown(0); setCovered(true); }}>Cover it</button>}
        {stage === 'recall' && <>
          <button ref={main} type="button" className="btn main" onClick={() => setShown(words.length)}>Show me</button>
          <button type="button" className="btn" onClick={() => setShown(shown + 1)}>Next word</button>
        </>}
        {stage === 'check' && <>
          <button ref={main} type="button" className="btn main" onClick={() => onAnswer(true)}>I had it</button>
          <button type="button" className="btn" onClick={() => onAnswer(false)}>Not yet</button>
        </>}
      </div>
    </div>
  );
};

/** The chapter lines of some books, once their files have loaded. */
const useChapterLines = (data: TestamentsData, bookIds: string[]) => {
  const [lines, setLines] = useState<Line[] | null>(bookIds.length ? null : []);
  const [failed, setFailed] = useState(false);
  const key = bookIds.join();
  useEffect(() => {
    if (!key) return;
    let current = true;
    Promise.all(key.split(',').map(async bookId => {
      const old = isOldTestament(bookId);
      const book = sentenceOf(data.bookAcrostics[bookId], old);
      const { chapters } = await fetchBookAcrostics(bookId);
      return Object.entries(chapters).map(([number, chapter]): Line => ({
        id: `${bookId}-${number}`,
        where: `${BIBLE_BOOKS[bookId].name} ${number}`,
        text: sentenceOf(chapter.acrostic, old),
        parent: { text: book, letter: Number(number) }
      }));
    })).then(books => { if (current) setLines(books.flat()); }, () => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [data, key]);
  return { lines, failed };
};

export const PracticeView: React.FC<{ data: TestamentsData; bookId?: string; readSeen: boolean }> = ({ data, bookId, readSeen }) => {
  // The books that are needed: the chosen one, or any with chapters that have been started.
  const [bookIds] = useState(() => {
    if (bookId) return [bookId];
    const begun = new Set(Object.keys(loadRecords()).filter(id => id.includes('-')).map(id => id.split('-')[0]));
    return BIBLE_BOOK_ORDER.filter(id => begun.has(id));
  });
  const { lines, failed } = useChapterLines(data, bookIds);
  if (!lines) {
    return <p className="label loading" role="status">{failed ? 'The lines couldn’t load. Check your connection, then reload the page.' : 'Loading the lines…'}</p>;
  }
  return <Session data={data} bookId={bookId} chapterLines={lines} readSeen={readSeen} />;
};

const Session: React.FC<{ data: TestamentsData; bookId?: string; chapterLines: Line[]; readSeen: boolean }> = ({ data, bookId, chapterLines, readSeen }) => {
  // The lines this page keeps count of: one book's chapters, or the testaments and books.
  const main = useMemo<Line[]>(() => bookId ? chapterLines : [
    { id: 'OT', where: 'The Old Testament', text: sentenceOf(data.testaments.OT.acrostic, true) },
    { id: 'NT', where: 'The New Testament', text: sentenceOf(data.testaments.NT.acrostic, false) },
    ...BIBLE_BOOK_ORDER.map(id => ({ id, where: BIBLE_BOOKS[id].name, text: sentenceOf(data.bookAcrostics[id], isOldTestament(id)) }))
  ], [data, bookId, chapterLines]);
  const lines = bookId ? main : [...main, ...chapterLines];
  const mainIds = main.map(l => l.id);

  const [records, setRecords] = useState(loadRecords);
  const plan = (extraLines: number) => (bookId ? planBook(mainIds, records) : planToday(lines.map(l => l.id), mainIds, records, extraLines));
  const [queue, setQueue] = useState(() => plan(0));
  const [extra, setExtra] = useState(0);
  const [turn, setTurn] = useState(0);

  const line = lines.find(l => l.id === queue[0]);
  const isNew = !!line && !records[line.id];
  const begunIds = mainIds.filter(id => records[id]);
  const kept = mainIds.filter(id => isKept(records[id])).length;
  const left = main.length - begunIds.length;
  const chaptersBegun = bookId ? 0 : chapterLines.filter(l => records[l.id]).length;
  const bookName = bookId && BIBLE_BOOKS[bookId].name;

  const answer = (knewIt: boolean) => {
    const [id, ...rest] = queue;
    const next = { ...records, [id]: answered(records[id], knewIt) };
    saveRecords(next);
    setRecords(next);
    setQueue(knewIt ? rest : [...rest, id]); // A missed line comes round again before the end.
    setTurn(turn + 1);
  };

  const start = (ids: string[]) => { setQueue(ids); setTurn(turn + 1); };
  const learnMore = () => { setExtra(extra + 1); start(plan(extra + 1)); };

  const progress = begunIds.length || chaptersBegun
    ? `${begunIds.length} of ${main.length} ${bookId ? 'chapters' : 'lines'} started, ${kept} kept`
    : bookId ? `${main.length} chapters` : `${main.length} lines: the two testaments, then every book`;

  return (
    <div className="practice">
      {bookId && <p className="label back">Practicing {bookName}. <a href={readSeen ? '#read' : `#${bookId}`} className="link">{readSeen ? 'Back to where you were' : 'Open the book'}</a></p>}
      {line ? (
        <>
          <h1>{isNew ? 'A new line to learn' : 'Do you still have this one?'}</h1>
          <p>{isNew ? 'Say it out loud three times. When you think you have it, cover it.' : 'Say it out loud from the first letters. If you get stuck, take the next word.'}</p>
          <Card key={`${line.id}-${turn}`} line={line} isNew={isNew} moveFocus={turn > 0} onAnswer={answer} />
        </>
      ) : (
        <>
          <h1>{bookId ? 'Done for now' : 'Done for today'}</h1>
          <p>{bookId
            ? 'The chapters you’ve started will come back in your daily practice. The ones you know come back less and less often.'
            : 'Come back tomorrow. The lines you know will come back less and less often, and the ones you miss will come back sooner. To practice the chapters of a book, open the book on the Read page.'}</p>
          <div className="actions">
            {left > 0 && <button type="button" className={`btn${bookId ? ' main' : ''}`} onClick={learnMore}>{bookId && Math.min(left, NEW_AT_ONCE) > 1 ? `Learn ${Math.min(left, NEW_AT_ONCE)} more` : 'Learn another'}</button>}
            {bookId && begunIds.length > 0 && <button type="button" className="btn" onClick={() => start(begunIds)}>Go over them again</button>}
          </div>
        </>
      )}
      <div className="progress">
        <p className="label">{progress}{chaptersBegun > 0 && `, and ${chaptersBegun} chapter ${chaptersBegun === 1 ? 'line' : 'lines'}`}</p>
        <div className="knots" aria-hidden="true">
          {main.map(l => <i key={l.id} title={l.where} className={isKept(records[l.id]) ? 'kept' : records[l.id] ? 'some' : undefined} />)}
        </div>
        <p className="label note">Your progress is saved in this browser only.</p>
      </div>
    </div>
  );
};

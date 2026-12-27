import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { TestamentsData } from '../../api/acrosticFetcher';
import { BIBLE_BOOKS, BIBLE_BOOK_ORDER } from '../../data/metadata/bibleBooks';
import { isOldTestament, sentenceOf } from '../../lib/phrases';
import { answered, isKept, loadRecords, planToday, saveRecords } from '../../lib/practice';

// A few lines a day: the two testament phrases first, then the line for each book.

interface Line { id: string; where: string; text: string }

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

export const PracticeView: React.FC<{ data: TestamentsData }> = ({ data }) => {
  const lines = useMemo<Line[]>(() => [
    { id: 'OT', where: 'The Old Testament', text: sentenceOf(data.testaments.OT.acrostic, true) },
    { id: 'NT', where: 'The New Testament', text: sentenceOf(data.testaments.NT.acrostic, false) },
    ...BIBLE_BOOK_ORDER.map(id => ({ id, where: BIBLE_BOOKS[id].name, text: sentenceOf(data.bookAcrostics[id], isOldTestament(id)) }))
  ], [data]);
  const ids = useMemo(() => lines.map(l => l.id), [lines]);

  const [records, setRecords] = useState(loadRecords);
  const [queue, setQueue] = useState(() => planToday(ids, records, 0));
  const [extra, setExtra] = useState(0);
  const [turn, setTurn] = useState(0);

  const line = lines.find(l => l.id === queue[0]);
  const isNew = !!line && !records[line.id];
  const begun = ids.filter(id => records[id]).length;
  const kept = ids.filter(id => isKept(records[id])).length;

  const answer = (knewIt: boolean) => {
    const [id, ...rest] = queue;
    const next = { ...records, [id]: answered(records[id], knewIt) };
    saveRecords(next);
    setRecords(next);
    setQueue(knewIt ? rest : [...rest, id]); // A missed line comes round again before the end.
    setTurn(turn + 1);
  };

  const learnAnother = () => {
    setExtra(extra + 1);
    setQueue(planToday(ids, records, extra + 1));
    setTurn(turn + 1);
  };

  return (
    <div className="practice">
      {line ? (
        <>
          <h1>{isNew ? 'A new line to learn' : 'Do you still have this one?'}</h1>
          <p>{isNew ? 'Say it out loud three times. When you think you have it, cover it.' : 'Say it out loud from the first letters. If you get stuck, take the next word.'}</p>
          <Card key={`${line.id}-${turn}`} line={line} isNew={isNew} moveFocus={turn > 0} onAnswer={answer} />
        </>
      ) : (
        <>
          <h1>Done for today</h1>
          <p>Come back tomorrow. The lines you know will come back less and less often, and the ones you miss will come back sooner.</p>
          {begun < lines.length && <button type="button" className="btn" onClick={learnAnother}>Learn another</button>}
        </>
      )}
      <div className="progress">
        <p className="label">{begun ? `${begun} of ${lines.length} lines started, ${kept} kept` : `${lines.length} lines: the two testaments, then every book`}</p>
        <div className="knots" aria-hidden="true">
          {lines.map(l => <i key={l.id} title={l.where} className={isKept(records[l.id]) ? 'kept' : records[l.id] ? 'some' : undefined} />)}
        </div>
        <p className="label note">Your progress is saved in this browser only.</p>
      </div>
    </div>
  );
};

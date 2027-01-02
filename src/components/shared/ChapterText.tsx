import React, { useState } from 'react';
import type { SubwordMap, VerseAcrostic } from '../../api/acrosticFetcher';
import { TRANSLATION, type TextBlock } from '../../api/bibleText';
import { letterPlace } from '../../lib/phrases';

// A chapter's text, with each verse beside its word, or beside its letter from the
// chapter's line if the chapter has no verse words yet. A verse word with subwords is a button
// that splits its verse into the part each subword stands for.

interface ChapterTextProps {
  idPrefix: string;
  label: string;
  letters: string;
  words: Record<string, string>; // by verse number
  verses: Record<string, VerseAcrostic>; // for the subwords
  blocks: TextBlock[];
  foundVerse?: string;
  onClose: () => void;
}

interface Part { subword: string; position: number; text: string }

/**
 * A verse cut into the part each subword stands for, or none if the subwords are for another
 * translation or don't cover the whole verse. A dash between two words separates them.
 */
const partsOf = (subwords: SubwordMap[] | undefined, verse: string): Part[] => {
  const mine = (subwords ?? []).filter(s => s.translation === TRANSLATION.id);
  const tokens = verse.match(/(?:^[\s\u2014]+)?[^\s\u2014]+[\s\u2014]*/g) ?? [];
  if (mine.reduce((total, s) => total + s.verseWordCount, 0) !== tokens.length) return [];
  let at = 0;
  return mine.map(({ word, position = 0, verseWordCount }) => {
    const text = tokens.slice(at, at += verseWordCount).join('').trim();
    return { subword: word, position, text };
  });
};

/** A word with some of its letters in blue. */
const Letters: React.FC<{ word: string; places: number[] }> = ({ word, places }) => (
  <>{[...word].map((letter, i) => places.includes(i) ? <span key={i} className="first">{letter}</span> : letter)}</>
);

const Verse: React.FC<{ id: string; letter: string; word?: string; parts?: Part[]; number: number; found: boolean; children: React.ReactNode }> = ({ id, letter, word, parts = [], number, found, children }) => {
  const [split, setSplit] = useState(false);
  const letters = word && <Letters word={word} places={split ? parts.map(p => p.position) : [Math.max(0, letterPlace(word, letter))]} />;
  return (
    <div id={id} className={`verse${found ? ' found' : ''}`}>
      {!word && <span className="letter" aria-hidden="true">{letter}</span>}
      {word && (parts.length
        ? <button type="button" className="word" aria-expanded={split} onClick={() => setSplit(!split)}>{letters}</button>
        : <span className="word">{letters}</span>)}
      <span className="label">{number}</span>
      {split
        ? <dl className="parts">{parts.map(({ subword, text }, i) => <div key={i}><dt><Letters word={subword} places={[0]} /></dt><dd>{text}</dd></div>)}</dl>
        : <p>{children}</p>}
    </div>
  );
};

export const ChapterText: React.FC<ChapterTextProps> = ({ idPrefix, label, letters, words, verses, blocks, foundVerse, onClose }) => {
  const rows: React.ReactNode[] = [];
  let next = 1;
  // The line has a letter for every verse number, but the translation may not include every verse.
  const fillTo = (number: number) => {
    for (; next < number; next++) {
      rows.push(
        <Verse key={next} id={`${idPrefix}-${next}`} letter={letters[next - 1]} word={words[next]} number={next} found={foundVerse === String(next)}>
          <span className="missing">Not in the {TRANSLATION.id}. Some manuscripts include this verse.</span>
        </Verse>
      );
    }
  };
  blocks.forEach((block, i) => {
    if (block.kind !== 'verse') {
      rows.push(<p key={`h${i}`} className={block.kind}>{block.text}</p>);
      return;
    }
    fillTo(block.number);
    rows.push(
      <Verse key={block.number} id={`${idPrefix}-${block.number}`} letter={letters[block.number - 1]} word={words[block.number]} parts={partsOf(verses[block.number]?.subwords, block.lines.map(line => line.text).join(' '))} number={block.number} found={foundVerse === String(block.number)}>
        {block.lines.map((line, j) => <span key={j} className="text-line" style={{ paddingLeft: `${Math.max(0, line.indent - 1) * 1.2}em` }}>{line.text} </span>)}
      </Verse>
    );
    next = block.number + 1;
  });
  fillTo(letters.length + 1);

  return (
    <div className={`text${Object.keys(words).length ? ' with-words' : ''}`} role="group" aria-label={`The text of ${label}`}>
      {rows}
      <p className="label source">
        <a href={TRANSLATION.website} target="_blank" rel="noreferrer">{TRANSLATION.name}</a>
        <button type="button" onClick={onClose}>Close {label}</button>
      </p>
    </div>
  );
};

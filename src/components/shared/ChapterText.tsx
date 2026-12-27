import React from 'react';
import { TRANSLATION, type TextBlock } from '../../api/bibleText';

// A chapter's text, with each verse beside its letter from the chapter's line.

interface ChapterTextProps {
  idPrefix: string;
  label: string;
  letters: string;
  blocks: TextBlock[];
  foundVerse?: string;
  onClose: () => void;
}

const Verse: React.FC<{ id: string; letter: string; number: number; found: boolean; children: React.ReactNode }> = ({ id, letter, number, found, children }) => (
  <div id={id} className={`verse${found ? ' found' : ''}`}>
    <span className="letter" aria-hidden="true">{letter}</span>
    <span className="label">{number}</span>
    <p>{children}</p>
  </div>
);

export const ChapterText: React.FC<ChapterTextProps> = ({ idPrefix, label, letters, blocks, foundVerse, onClose }) => {
  const rows: React.ReactNode[] = [];
  let next = 1;
  // The line has a letter for every verse number, but the translation may not include every verse.
  const fillTo = (number: number) => {
    for (; next < number; next++) {
      rows.push(
        <Verse key={next} id={`${idPrefix}-${next}`} letter={letters[next - 1]} number={next} found={foundVerse === String(next)}>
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
      <Verse key={block.number} id={`${idPrefix}-${block.number}`} letter={letters[block.number - 1]} number={block.number} found={foundVerse === String(block.number)}>
        {block.lines.map((line, j) => <span key={j} className="text-line" style={{ paddingLeft: `${Math.max(0, line.indent - 1) * 1.2}em` }}>{line.text} </span>)}
      </Verse>
    );
    next = block.number + 1;
  });
  fillTo(letters.length + 1);

  return (
    <div className="text" role="group" aria-label={`The text of ${label}`}>
      {rows}
      <p className="label source">
        <a href={TRANSLATION.website} target="_blank" rel="noreferrer">{TRANSLATION.name}</a>
        <button type="button" onClick={onClose}>Close {label}</button>
      </p>
    </div>
  );
};

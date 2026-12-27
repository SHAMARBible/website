import React from 'react';

/** A phrase set as a sentence, with its first letter in blue. Each section starts on its own line. */
export const Phrase: React.FC<{ sections: string[] }> = ({ sections }) => (
  <span className="line">
    {sections.map((text, i) => {
      const at = i === 0 ? text.search(/[A-Za-z]/) : -1;
      const content = at < 0 ? text : <>{text.slice(0, at)}<span className="first">{text[at]}</span>{text.slice(at + 1)}</>;
      return sections.length > 1 ? <span key={i} className="section">{content} </span> : <React.Fragment key={i}>{content}</React.Fragment>;
    })}
  </span>
);

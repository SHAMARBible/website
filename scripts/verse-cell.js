// Reads one verse cell from the sheet. A cell can be written three ways:
//
//   Grasped
//   Grasped: Genesis (6), Audible (4)
//   Grasped: [BSB] (35): Genesis (6), Audible (4); [ESV] (30): Genesis (5), Audible (4)
//
// The number after a subword is how many words of the verse it covers. The number after a translation is
// how many words the whole verse has, and it is only used to check the others.
//
// With a translation, a subword can start from any letter of the verse word, as long as the letters stay
// in order. "position" is that letter's place in the verse word, counting from 0. Without a translation,
// the subwords use the letters one after another from the first.

const readSubword = (text) => {
  const match = text.trim().match(/^(.+?)(?:\s*\((\d+)\))?$/);
  return match && { word: match[1].trim(), verseWordCount: match[2] ? parseInt(match[2], 10) : 0 };
};

const readSubwords = (text) => text.split(',').map(readSubword).filter(Boolean);

const readPlain = (verseWord, text) => readSubwords(text).map(({ word, verseWordCount }, i) => {
  const letter = verseWord.charAt(Math.min(i, verseWord.length - 1)) || word.charAt(0);
  return { letter: letter.toUpperCase(), word, verseWordCount };
});

const readTranslation = (verseWord, text, problems) => {
  const match = text.trim().match(/^\[([^\]]+)\]\s*(?:\((\d+)\))?\s*:\s*(.+)$/s);
  if (!match) {
    problems.push(`could not read "${text.trim()}"`);
    return [];
  }

  const translation = match[1].trim();
  const letters = verseWord.toUpperCase();
  let from = 0;
  let total = 0;
  const subwords = [];
  for (const { word, verseWordCount } of readSubwords(match[3])) {
    const letter = word.charAt(0).toUpperCase();
    const position = letters.indexOf(letter, from);
    if (position === -1) {
      problems.push(`[${translation}] "${word}" does not start with one of the letters left in "${verseWord}"`);
      return [];
    }
    from = position + 1;
    total += verseWordCount;
    subwords.push({ translation, letter, position, word, verseWordCount });
  }

  if (match[2] && parseInt(match[2], 10) !== total) {
    problems.push(`[${translation}] the subwords cover ${total} words, but the verse has ${match[2]}`);
  }
  return subwords;
};

export function readVerseCell(cell) {
  const problems = [];
  const colon = cell.indexOf(':');
  if (colon === -1) return { acrostic: cell.trim(), subwords: [], problems };

  const acrostic = cell.slice(0, colon).trim();
  const rest = cell.slice(colon + 1).trim();
  const subwords = rest.startsWith('[')
    ? rest.split(';').filter(part => part.trim()).flatMap(part => readTranslation(acrostic, part, problems))
    : readPlain(acrostic, rest);
  return { acrostic, subwords, problems };
}

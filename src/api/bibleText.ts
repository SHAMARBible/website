// The Bible text. Each chapter is one file in public/data/bible/<translation>, in the same form as
// the free API at https://bible.helloao.org, so another translation can be added the same way.

export const TRANSLATION = { id: 'BSB', name: 'Berean Standard Bible', website: 'https://berean.bible/' };

type Piece = string | { text: string; poem?: number } | { noteId: number } | { lineBreak: boolean } | { heading: string };

interface ChapterFile {
  chapter: { content: Array<{ type: string; number?: number; content?: Piece[] }> };
}

export interface TextLine { text: string; indent: number }
export type TextBlock =
  | { kind: 'heading' | 'subtitle'; text: string }
  | { kind: 'verse'; number: number; lines: TextLine[] };

/** Joins two pieces of a line. Closing punctuation and dashes sit against the word before them. */
const join = (before: string, after: string) =>
  before + (!before || /[\u2014(]$/.test(before) || /^[\u2014,.;:?!)”’]/.test(after) ? '' : ' ') + after;

/** The lines of a verse. Prose runs on, and poetry keeps its line breaks. Footnotes are left out. */
const linesOf = (pieces: Piece[]): TextLine[] => {
  const lines: TextLine[] = [];
  let line: TextLine | null = null;
  let afterNote = false;
  for (const piece of pieces) {
    if (typeof piece !== 'string' && 'noteId' in piece) { afterNote = true; continue; }
    if (typeof piece !== 'string' && !('text' in piece)) { line = null; afterNote = false; continue; }
    const text = typeof piece === 'string' ? piece : piece.text;
    const indent = typeof piece === 'string' ? 0 : piece.poem ?? 0;
    // A footnote in the middle of a line of poetry splits it in two, so the halves are put back together.
    if (line && line.indent === indent && (!indent || afterNote)) line.text = join(line.text, text);
    else lines.push(line = { text, indent });
    afterNote = false;
  }
  return lines;
};

const plainText = (pieces: Piece[] = []) => linesOf(pieces).map(l => l.text).join(' ');

const chapters = new Map<string, Promise<TextBlock[]>>();

/** One chapter's headings and verses. Each chapter is fetched once. */
export const fetchChapterText = (bookId: string, chapter: string): Promise<TextBlock[]> => {
  const path = `${TRANSLATION.id}/${bookId}/${chapter}.json`;
  let blocks = chapters.get(path);
  if (!blocks) {
    blocks = fetch(`${import.meta.env.BASE_URL}data/bible/${path}`).then(async response => {
      if (!response.ok) throw new Error(`Failed to fetch the text of ${bookId} ${chapter}`);
      const file: ChapterFile = await response.json();
      return file.chapter.content.flatMap((item): TextBlock[] => {
        if (item.type === 'heading') return [{ kind: 'heading', text: plainText(item.content) }];
        if (item.type === 'hebrew_subtitle') return [{ kind: 'subtitle', text: plainText(item.content) }];
        if (item.type === 'verse' && item.number) return [{ kind: 'verse', number: item.number, lines: linesOf(item.content ?? []) }];
        return []; // Paragraph breaks. Every verse has its own row, so they are not needed.
      });
    });
    blocks.catch(() => chapters.delete(path)); // A failed fetch can be tried again.
    chapters.set(path, blocks);
  }
  return blocks;
};

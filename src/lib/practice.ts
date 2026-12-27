// Which lines to practice today. Each line has a step. Getting it right moves it up a step, so it
// comes back later. Missing it sends it back to the start. Progress stays in this browser.

export interface LineRecord {
  box: number;   // the step, an index into DAYS
  began: number; // the day it was first learned
  due: number;   // the day it should come back
}
export type Records = Record<string, LineRecord>;

const KEY = 'shamar-practice';
const DAYS = [0, 1, 3, 7, 16, 35, 90];
const KEPT = 4;
const NEW_EACH_DAY = 1;
export const NEW_AT_ONCE = 3; // when practicing one book

/** The number of today's date, in the reader's own time zone. */
export const today = () => {
  const now = new Date();
  return Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 864e5);
};

export const loadRecords = (): Records => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return saved && typeof saved === 'object' ? saved : {};
  } catch {
    return {};
  }
};

export const saveRecords = (records: Records) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(records));
  } catch {
    // Storage is turned off or full. Practice still works until the page is closed.
  }
};

export const isKept = (record?: LineRecord) => !!record && record.box >= KEPT;

const isDue = (record?: LineRecord) => !!record && record.due <= today();

/**
 * The daily practice: every line that is due, then the new ones for today. New lines come only from
 * `newIds`. `extra` is how many more the reader asked for.
 */
export const planToday = (lineIds: string[], newIds: string[], records: Records, extra: number): string[] => {
  const begunToday = newIds.filter(id => records[id]?.began === today()).length;
  const fresh = newIds.filter(id => !records[id]).slice(0, Math.max(0, NEW_EACH_DAY + extra - begunToday));
  return [...lineIds.filter(id => isDue(records[id])), ...fresh];
};

/** One book's chapters: the ones that are due, then the next few new ones. There is no daily limit. */
export const planBook = (lineIds: string[], records: Records): string[] =>
  [...lineIds.filter(id => isDue(records[id])), ...lineIds.filter(id => !records[id]).slice(0, NEW_AT_ONCE)];

export const answered = (record: LineRecord | undefined, knewIt: boolean): LineRecord => {
  // Going over a line before it is due doesn't move it up, or a line could be "kept" in one day.
  if (knewIt && record && !isDue(record)) return record;
  const box = knewIt ? Math.min((record?.box ?? 0) + 1, DAYS.length - 1) : 0;
  return { box, began: record?.began ?? today(), due: today() + DAYS[box] };
};

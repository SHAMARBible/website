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

/** Lines that are due, then the new ones for today. `extra` is how many more the reader asked for. */
export const planToday = (lineIds: string[], records: Records, extra: number): string[] => {
  const now = today();
  const due = lineIds.filter(id => records[id] && records[id].due <= now);
  const begunToday = lineIds.filter(id => records[id]?.began === now).length;
  const fresh = lineIds.filter(id => !records[id]);
  return [...due, ...fresh.slice(0, Math.max(0, NEW_EACH_DAY + extra - begunToday))];
};

export const answered = (record: LineRecord | undefined, knewIt: boolean): LineRecord => {
  const box = knewIt ? Math.min((record?.box ?? 0) + 1, DAYS.length - 1) : 0;
  return { box, began: record?.began ?? today(), due: today() + DAYS[box] };
};

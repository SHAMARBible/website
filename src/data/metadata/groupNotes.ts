// Why the books under each word of a testament's line belong together, by the group's first book.
// Each note is tied to its word, so it is left out if the line changes and the word is different.
const NOTES: Record<string, [word: string, note: string]> = {
  GEN: ['in', 'From Eden into Egypt, and out again'],
  LEV: ['the', 'The law and the wilderness'],
  JOS: ['promised', 'The land is won, ruled and lost'],
  '2CH': ['land', 'Exile and return'],
  JOB: ['we', 'Crying out to God'],
  PRO: ['await', 'Wisdom, then the prophets begin'],
  LAM: ['the', 'Jerusalem’s fall and the exile'],
  HOS: ['day', 'Warnings of the coming Day'],
  OBA: ['of', 'God and the other nations'],
  MIC: ['the', 'Judgment on Judah and its enemies'],
  ZEP: ['lord', 'The LORD is coming'],

  MAT: ['jesus', 'His life, and the church begins'],
  ROM: ['has', 'Paul’s three longest letters'],
  GAL: ['come', 'New life in Christ'],
  '1TH': ['to', 'The turn toward his second coming'],
  '1TI': ['lead', 'Paul’s letters to those who lead'],
  HEB: ['us', 'Written to Jewish believers'],
  '1PE': ['to', 'Peter on hope until that day'],
  '1JN': ['glory', 'John and Jude, ending in glory'],
};

export const groupNote = (firstBook: string, word: string): string | undefined => {
  const [forWord, note] = NOTES[firstBook] ?? [];
  return forWord === word.toLowerCase() ? note : undefined;
};

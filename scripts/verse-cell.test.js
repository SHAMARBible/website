import test from 'node:test';
import assert from 'node:assert/strict';
import { readVerseCell } from './verse-cell.js';

test('reads a verse word on its own', () => {
  assert.deepEqual(readVerseCell('Grasped'), { acrostic: 'Grasped', subwords: [], problems: [] });
  assert.deepEqual(readVerseCell(''), { acrostic: '', subwords: [], problems: [] });
});

test('reads subwords with no translation, one letter after another', () => {
  assert.deepEqual(readVerseCell('LET: Lord(3), Elect (2), To'), {
    acrostic: 'LET',
    subwords: [
      { letter: 'L', word: 'Lord', verseWordCount: 3 },
      { letter: 'E', word: 'Elect', verseWordCount: 2 },
      { letter: 'T', word: 'To', verseWordCount: 0 }
    ],
    problems: []
  });
});

test('finds which letters a translation uses', () => {
  const { acrostic, subwords, problems } = readVerseCell('Grasped: [BSB] (35): Genesis (6), Audible (4), Seen (8), Palms (11), Eternal (6)');
  assert.equal(acrostic, 'Grasped');
  assert.deepEqual(subwords.map(s => s.position), [0, 2, 3, 4, 5]);
  assert.deepEqual(subwords[1], { translation: 'BSB', letter: 'A', position: 2, word: 'Audible', verseWordCount: 4 });
  assert.deepEqual(problems, []);
});

test('uses the next matching letter when a letter comes twice', () => {
  const { subwords } = readVerseCell('Shining: [BSB] (26): Heard (10), Inform (4), Incandescent (3), No (9)');
  assert.deepEqual(subwords.map(s => s.position), [1, 2, 4, 5]);
});

test('reads more than one translation', () => {
  const { subwords, problems } = readVerseCell('Christ: [BSB] (5): Cross (2), Risen (3); [ESV] (4): His (1), Son (3)');
  assert.deepEqual(subwords.map(s => `${s.translation} ${s.letter}${s.position}`), ['BSB C0', 'BSB R2', 'ESV H1', 'ESV S4']);
  assert.deepEqual(problems, []);
});

test('reports letters out of order, wrong totals and parts it cannot read', () => {
  const outOfOrder = readVerseCell('Christ: [BSB] (4): Son (2), Cross (2)');
  assert.deepEqual(outOfOrder.subwords, []);
  assert.match(outOfOrder.problems[0], /"Cross" does not start with/);

  const wrongTotal = readVerseCell('Christ: [BSB] (9): Cross (2), Risen (3)');
  assert.equal(wrongTotal.subwords.length, 2);
  assert.match(wrongTotal.problems[0], /cover 5 words, but the verse has 9/);

  const noTranslation = readVerseCell('Christ: [BSB] (2): Cross (2); Risen (3)');
  assert.equal(noTranslation.subwords.length, 1);
  assert.match(noTranslation.problems[0], /could not read "Risen \(3\)"/);
});

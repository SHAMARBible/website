// The sheet keeps every phrase in capitals. These helpers set a phrase as a normal sentence.

import { BIBLE_BOOK_ORDER } from '../data/metadata/bibleBooks';

// Words that keep a capital inside a sentence. Add a name here if a new phrase uses one.
const PROPER = new Set((
  'aaron abel abigail abner abraham abram absalom adam adonijah ahab ahaz ai ammon asa asher assyria baal babel babylon ' +
  'balaam barabbas benjamin bethlehem bezalel boaz caesar caleb canaan christ christian dagon damascus dan daniel david ' +
  'deborah ebenezer eden edom edomites egypt ehud elam eli elihu elijah elisha enoch ephesus ephraim esau esther euphrates ' +
  'ezra gad gentile gibeah gideon gilboa gilead god gog goliath goshen hagar haman hannah hazael hazor hezekiah hiram i ' +
  'i\'ll immanuel isaac isaiah ishmael israel issachar jabez jacob jael jehoram jehoshaphat jehu jephthah jeremiah jericho ' +
  'jerusalem jesse jesus jethro jew jezebel joab joash job jonah jonathan jordan joseph joshua josiah judah korah laban ' +
  'laodicean lazarus levi leviathan levites lot lydia manasseh michael midian moab molech moriah moses naaman naboth naphtali ' +
  'nebuchadnezzar nineveh noah o og oholah oholibah orpah passover paul pergamum peter pharaoh phillie rachel rahab rameses ' +
  'rebekah reuben rome ruth sabbath samson samuel sarah sardis satan saul savior shechem shiloh shimei sihon simeon sinai ' +
  'sisera smyrna sodom solomon stephen sheba tabitha tamar thyatira tyre uriah uzzah uzziah vashti yahweh zacchaeus ' +
  'zebulun ziklag zion'
).split(' '));

// Words that are a title only in some places, so they need the words around them.
const TITLES: Array<[RegExp, string]> = [
  [/\b(his|the|my) spirit\b/g, '$1 Spirit'],
  [/\bour father\b/g, 'our Father'],
  [/\bson of God\b/g, 'Son of God'],
  [/\bGod's son\b/g, "God's Son"],
  [/\bson of man\b/g, 'Son of Man'],
  [/\b(beloved|only) son\b/g, '$1 Son'],
  [/\bkill the son\b/g, 'kill the Son'],
  [/\bword made flesh, lamb of God\b/g, 'Word made flesh, Lamb of God'],
  [/\bmy redeemer\b/g, 'my Redeemer'],
  [/\bday of the LORD\b/g, 'Day of the LORD'],
];

export const isOldTestament = (bookId: string) => BIBLE_BOOK_ORDER.indexOf(bookId) < 39;

/**
 * Where a verse word's letter is: at its start, or at the x of a word like "Examined", which can stand
 * for the letter X. It is -1 when the word does not fit the letter.
 */
export const letterPlace = (word: string, letter: string) => {
  const start = word.toUpperCase();
  if (start[0] === letter) return 0;
  return letter === 'X' && start.startsWith('EX') ? 1 : -1;
};

export const lettersOf = (text: string) => text.toUpperCase().replace(/[^A-Z]/g, '');

/** A phrase as a sentence, in one piece for each section. The sheet marks sections with "|". */
export const sectionsOf = (phrase: string, oldTestament: boolean): string[] => {
  let text = phrase.replace(/\s+/g, ' ').trim().toLowerCase();
  text = text.replace(/[a-z]+(?:'[a-z]+)?/g, word => {
    const stem = word.replace(/'s$/, '');
    if (stem === 'lord') return (oldTestament ? 'LORD' : 'Lord') + word.slice(4);
    return PROPER.has(word) || PROPER.has(stem) ? word[0].toUpperCase() + word.slice(1) : word;
  });
  TITLES.forEach(([pattern, title]) => { text = text.replace(pattern, title); });
  // A capital at the start, after a full stop, and at the start of a quotation.
  text = text.replace(/(^|[.!?]"?\s+(?:\|\s*)?|[,;:]\s+(?="))("?)([a-z])/g, (_, before, quote, letter) => before + quote + letter.toUpperCase());
  text = text.replace(/(^|\s)"/g, '$1“').replace(/"/g, '”').replace(/'/g, '’');
  return text.split('|').map(section => section.trim()).filter(Boolean);
};

export const sentenceOf = (phrase: string, oldTestament: boolean) => sectionsOf(phrase, oldTestament).join(' ');

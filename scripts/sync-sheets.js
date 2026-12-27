import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { parse } from 'csv-parse/sync';
import 'dotenv/config';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEST_DIR = path.join(__dirname, '../public/data/acrostics');
const BOOKS_DEST_DIR = path.join(DEST_DIR, 'books');

const SHEET_ID = process.env.SHAMAR_SHEET_ID;
if (!SHEET_ID) {
  throw new Error("SHAMAR_SHEET_ID environment variable is missing in .env");
}

// The tabs to read. When a new version of the tabs is made, change the names here.
const TABS = { books: "Books V2", OT: "OT V2", NT: "NT V2" };

const getCsvUrl = (sheet) => `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(sheet)}`;

// Columns are found by their heading in row 1, so columns can be added or moved in the sheet. Google
// sends the first tab when a tab name is wrong, with no error, so a missing heading also catches that.
const columnsOf = (tab, header, names) => {
  const found = {};
  for (const [key, name] of Object.entries(names)) {
    found[key] = header.findIndex(h => h.trim().toLowerCase() === name.toLowerCase());
    if (found[key] === -1) throw new Error(`The "${tab}" tab has no "${name}" column. Check the tab name in TABS and the headings in row 1.`);
  }
  return found;
};

const lettersOf = (text) => text.toUpperCase().replace(/[^A-Z]/g, "");

async function fetchCsv(sheet) {
  console.log(`📡 Fetching ${sheet} tab...`);
  const url = getCsvUrl(sheet);
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Failed to fetch sheet ${sheet} (Status: ${response.status})`);
  return await response.text();
}

const nameToId = {
  "Genesis": "GEN", "Exodus": "EXO", "Leviticus": "LEV", "Numbers": "NUM", "Deuteronomy": "DEU",
  "Joshua": "JOS", "Judges": "JDG", "Ruth": "RUT", "1 Samuel": "1SA", "2 Samuel": "2SA",
  "1 Kings": "1KI", "2 Kings": "2KI", "1 Chronicles": "1CH", "2 Chronicles": "2CH", "Ezra": "EZR",
  "Nehemiah": "NEH", "Esther": "EST", "Job": "JOB", "Psalms": "PSA", "Proverbs": "PRO",
  "Ecclesiastes": "ECC", "Song of Solomon": "SNG", "Isaiah": "ISA", "Jeremiah": "JER",
  "Lamentations": "LAM", "Ezekiel": "EZK", "Daniel": "DAN", "Hosea": "HOS", "Joel": "JOL",
  "Amos": "AMO", "Obadiah": "OBA", "Jonah": "JON", "Micah": "MIC", "Nahum": "NAM",
  "Habakkuk": "HAB", "Zephaniah": "ZEP", "Haggai": "HAG", "Zechariah": "ZEC", "Malachi": "MAL",
  "Matthew": "MAT", "Mark": "MRK", "Luke": "LUK", "John": "JHN", "Acts": "ACT",
  "Romans": "ROM", "1 Corinthians": "1CO", "2 Corinthians": "2CO", "Galatians": "GAL",
  "Ephesians": "EPH", "Philippians": "PHP", "Colossians": "COL", "1 Thessalonians": "1TH",
  "2 Thessalonians": "2TH", "1 Timothy": "1TI", "2 Timothy": "2TI", "Titus": "TIT",
  "Philemon": "PHM", "Hebrews": "HEB", "James": "JAS", "1 Peter": "1PE", "2 Peter": "2PE",
  "1 John": "1JN", "2 John": "2JN", "3 John": "3JN", "Jude": "JUD", "Revelation": "REV"
};

const ONE_CHAPTER = new Set(["OBA", "PHM", "2JN", "3JN", "JUD"]);

async function main() {
  if (!fs.existsSync(DEST_DIR)) fs.mkdirSync(DEST_DIR, { recursive: true });
  if (!fs.existsSync(BOOKS_DEST_DIR)) fs.mkdirSync(BOOKS_DEST_DIR, { recursive: true });

  // 1. Fetch data
  const booksCsv = await fetchCsv(TABS.books);
  const otCsv = await fetchCsv(TABS.OT);
  const ntCsv = await fetchCsv(TABS.NT);

  // 2. Parse Testaments & Books Acrostics from 'Books' Tab
  console.log(`🧩 Parsing Books summary tab...`);
  const booksData = parse(booksCsv, { skip_empty_lines: true });
  const bookCols = columnsOf(TABS.books, booksData[0], { name: "Book", acrostic: "Acrostic" });
  
  const testaments = {
    meta: {
      version: "1.0",
      description: "Hierarchical acrostics for Shamar Bible memorization fetched from Google Sheets"
    },
    testaments: {
      OT: { acrostic: "", bookGroupAcrosticHints: {} },
      NT: { acrostic: "", bookGroupAcrosticHints: {} }
    },
    bookAcrostics: {}
  };

  const finalBooks = {};

  let currentTestamentId = null;
  for (let i = 1; i < booksData.length; i++) {
    const row = booksData[i];
    const nameCol = (row[bookCols.name] || "").trim();
    const acrosticCol = (row[bookCols.acrostic] || "").trim();

    if (nameCol.toUpperCase() === "OLD TESTAMENT") {
      currentTestamentId = "OT";
      testaments.testaments.OT.acrostic = acrosticCol;
      continue;
    } else if (nameCol.toUpperCase() === "NEW TESTAMENT") {
      currentTestamentId = "NT";
      testaments.testaments.NT.acrostic = acrosticCol;
      continue;
    }

    const id = nameToId[nameCol];
    if (id) {
      testaments.bookAcrostics[id] = acrosticCol;
      finalBooks[id] = {
        acrostic: acrosticCol,
        chapterPhrase: "",
        chapterGroupAcrosticHints: {},
        chapters: {}
      };
    }
  }

  // 3. Process Chapters and Verses (OT and NT Tabs)
  // Chapter lines that do not fit their book's phrase. They are still written, and listed at the end.
  const problems = { "wrong first letter": {}, "wrong length": {}, "blank": {} };
  const note = (kind, bookId, chapter) => (problems[kind][bookId] ??= []).push(chapter);

  const processTestamentTab = (tabName, csvData) => {
    console.log(`🧩 Parsing ${tabName} tab...`);
    const data = parse(csvData, { skip_empty_lines: true });

    const cols = columnsOf(tabName, data[0], {
      book: "Book / Ch 1", chapter: "Ch", verseCount: "Vs Ct", acrostic: "Meta-Mnemonic", phrase: "Chapter Phrase", firstVerse: "v. 1"
    });

    let currentBookId = null;

    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      const bookNameRaw = (row[cols.book] || "").trim();
      const chapterNumRaw = (row[cols.chapter] || "").trim();
      
      // If column A has a name, update context
      if (bookNameRaw && nameToId[bookNameRaw]) {
        currentBookId = nameToId[bookNameRaw];
      }

      // If B has a chapter number, it's a chapter row
      if (chapterNumRaw && parseInt(chapterNumRaw) > 0 && currentBookId) {
        const chapterNum = parseInt(chapterNumRaw).toString();
        const chapterAcrostic = (row[cols.acrostic] || "").trim();
        const chapterPhrase = (row[cols.phrase] || "").trim();
        const verseCount = parseInt(row[cols.verseCount], 10) || 0;

        // A one-chapter book's phrase counts verses, so its chapter line is the same phrase.
        const bookLetters = lettersOf(finalBooks[currentBookId].acrostic);
        const chapterLetters = lettersOf(chapterAcrostic);
        const oneChapter = ONE_CHAPTER.has(currentBookId);
        const wanted = oneChapter ? bookLetters[0] : bookLetters[parseInt(chapterNum, 10) - 1];
        if (!chapterLetters) note("blank", currentBookId, chapterNum);
        else if (chapterLetters[0] !== wanted) note("wrong first letter", currentBookId, chapterNum);
        else if (chapterLetters.length !== verseCount) note("wrong length", currentBookId, chapterNum);

        if (!finalBooks[currentBookId].chapters) {
          finalBooks[currentBookId].chapters = {};
        }

        const verses = {};

        // Verses run from the "v. 1" column, one column each, up to the chapter's number of verses.
        let verseCounter = 1;
        const lastCol = Math.min(row.length, cols.firstVerse + verseCount);
        for (let colIdx = cols.firstVerse; colIdx < lastCol; colIdx++) {
           const cellContent = (row[colIdx] || "").trim();
           if (!cellContent) {
             // Empty cell, we should still register the verse structure if it has a count?
             // Actually if it's completely empty we can emit empty structure!
             verses[verseCounter.toString()] = { acrostic: "", subwords: [] };
             verseCounter++;
             continue;
           }

           // Example: "LETTER: Lord, Elect, To"
           let verseAcrostic = "";
           const subwordsRaw = [];

           const splitIndex = cellContent.indexOf(':');
           if (splitIndex !== -1) {
             verseAcrostic = cellContent.substring(0, splitIndex).trim();
             const rest = cellContent.substring(splitIndex + 1).trim();
             if (rest) {
               const parts = rest.split(',');
               let letterIdx = 0;
               for (const part of parts) {
                 const rawWord = part.trim();
                 if (rawWord) {
                   let cleanWord = rawWord;
                   let wordCount = 0;
                   
                   // Match syntax like "Yield(3)" or "Yield (3)"
                   const match = rawWord.match(/^(.+?)(?:\s*\((\d+)\))?$/);
                   if (match) {
                     cleanWord = match[1].trim();
                     if (match[2]) {
                       wordCount = parseInt(match[2], 10);
                     }
                   }

                   const charIdx = Math.min(letterIdx, verseAcrostic.length - 1);
                   const assignedLetter = verseAcrostic.charAt(charIdx) || cleanWord.charAt(0) || "";
                   
                   subwordsRaw.push({
                     letter: assignedLetter.toUpperCase(),
                     word: cleanWord,
                     verseWordCount: wordCount
                   });
                   letterIdx++;
                 }
               }
             }
           } else {
             // Just an acrostic with no colon
             verseAcrostic = cellContent;
           }

           verses[verseCounter.toString()] = {
             acrostic: verseAcrostic,
             subwords: subwordsRaw
           };

           verseCounter++;
        }

        finalBooks[currentBookId].chapters[chapterNum] = {
          acrostic: chapterAcrostic,
          chapterPhrase: chapterPhrase,
          verses: verses
        };
      }
    }
  };

  processTestamentTab(TABS.OT, otCsv);
  processTestamentTab(TABS.NT, ntCsv);

  // 4. Write data natively
  fs.writeFileSync(path.join(DEST_DIR, 'testaments.json'), JSON.stringify(testaments, null, 2));
  
  let booksWritten = 0;
  for (const [id, bookData] of Object.entries(finalBooks)) {
    fs.writeFileSync(path.join(BOOKS_DEST_DIR, `${id}.json`), JSON.stringify(bookData, null, 2));
    booksWritten++;
  }

  console.log(`✅ Success! Wrote ${booksWritten} book datasets from Google Sheets.`);

  for (const [kind, byBook] of Object.entries(problems)) {
    const count = Object.values(byBook).flat().length;
    if (!count) continue;
    console.log(`\n⚠️  Chapter lines, ${kind}: ${count}`);
    for (const [id, chapters] of Object.entries(byBook)) console.log(`   ${id}: ${chapters.join(", ")}`);
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});

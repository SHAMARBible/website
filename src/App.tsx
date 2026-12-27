import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { fetchTestamentsOverview, type TestamentsData } from './api/acrosticFetcher';
import { Search } from './components/shared/Search';
import { GuideView } from './components/views/GuideView';
import { PracticeView } from './components/views/PracticeView';
import { ReadView, type Target } from './components/views/ReadView';
import { BIBLE_BOOKS } from './data/metadata/bibleBooks';

// The address says what is open: #read, #practice, #practice-2CO for one
// book's chapters, #guide, or a place to read, like #PSA-23 or #PSA-23-1.
const VIEWS = [
  { id: 'read', label: 'Read' },
  { id: 'practice', label: 'Practice' },
  { id: 'guide', label: 'Guide' }
];

const viewOf = (hash: string) => (hash === '#guide' ? 'guide' : /^#practice(-|$)/.test(hash) ? 'practice' : 'read');

const practiceBookOf = (hash: string) => {
  const bookId = hash.match(/^#practice-([1-3A-Z]{3})$/)?.[1];
  return bookId && BIBLE_BOOKS[bookId]?.verses.length > 1 ? bookId : undefined;
};

const targetOf = (hash: string): Target | null => {
  const [, bookId, chapter, verse] = hash.match(/^#([1-3A-Z]{3})(?:-(\d+))?(?:-(\d+))?$/) ?? [];
  const book = bookId && BIBLE_BOOKS[bookId];
  if (!book) return null;
  const verses = book.verses[Number(chapter) - 1];
  if (!verses) return { bookId };
  return { bookId, chapter, verse: Number(verse) >= 1 && Number(verse) <= verses ? verse : undefined };
};

interface Route {
  hash: string;
  returnTo?: number; // where the page was, when the reader has come back to it
  readSeen: boolean; // Read has been open, so there is a place in it to go back to
}

/** Marks this step in the browser's history, so that coming back to it can be told from a new link. */
const stepOf = (): string => {
  const known = window.history.state?.step;
  if (known) return known;
  const step = `${Date.now()}-${Math.random()}`;
  window.history.replaceState({ step }, '');
  return step;
};

export default function App() {
  // An object, so that going to the same place twice still counts as a move.
  const [route, setRoute] = useState<Route>(() => ({ hash: window.location.hash, readSeen: false }));
  const [data, setData] = useState<TestamentsData | null>(null);
  const [failed, setFailed] = useState(false);
  const view = viewOf(route.hash);
  const practiceBook = practiceBookOf(route.hash);
  const target = useMemo(() => targetOf(route.hash), [route]);

  useEffect(() => {
    fetchTestamentsOverview().then(setData, () => setFailed(true));
  }, []);

  // Going back returns to the same spot on the page. The Read tab does too, and Read stays loaded
  // while another page is open, so the same books and chapters are still open in it.
  const readScroll = useRef(0);
  const shownView = useRef(view);
  useEffect(() => {
    window.history.scrollRestoration = 'manual';
    const places = new Map<string, number>();
    let step = stepOf();
    const onHashChange = () => {
      places.set(step, window.scrollY);
      if (shownView.current === 'read') readScroll.current = window.scrollY;
      step = stepOf();
      const returnTo = places.get(step);
      setRoute(prev => ({ hash: window.location.hash, returnTo, readSeen: prev.readSeen || viewOf(prev.hash) === 'read' }));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);
  useLayoutEffect(() => {
    const samePage = shownView.current === view;
    shownView.current = view;
    if (route.returnTo !== undefined) window.scrollTo(0, route.returnTo);
    else if (view !== 'read') window.scrollTo(0, 0);
    else if (!samePage) window.scrollTo(0, readScroll.current);
  }, [route, view]);

  const goTo = (place: Target) => {
    const hash = `#${[place.bookId, place.chapter, place.verse].filter(Boolean).join('-')}`;
    if (window.location.hash === hash) setRoute(prev => ({ hash, readSeen: prev.readSeen }));
    else window.location.hash = hash;
  };

  return (
    <>
      <header className="bar">
        <div>
          <a href="#read" className="name">SHAMAR <span lang="he" dir="rtl">שָׁמַר</span></a>
          <nav className="tabs" aria-label="Pages">
            {VIEWS.map(v => <a key={v.id} href={`#${v.id}`} aria-current={view === v.id ? 'page' : undefined}>{v.label}</a>)}
          </nav>
          <Search onSelect={goTo} />
        </div>
      </header>
      <main>
        {view === 'guide' && <GuideView />}
        {data ? (
          <>
            <ReadView data={data} target={target} jump={route.returnTo === undefined} hidden={view !== 'read'} seen={route.readSeen} />
            {view === 'practice' && <PracticeView key={practiceBook ?? 'daily'} data={data} bookId={practiceBook} readSeen={route.readSeen} />}
          </>
        ) : view !== 'guide' && (
          <p className="label loading" role="status">{failed ? 'The lines couldn’t load. Check your connection, then reload the page.' : 'Loading the lines…'}</p>
        )}
      </main>
    </>
  );
}

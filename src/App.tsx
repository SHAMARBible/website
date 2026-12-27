import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { fetchTestamentsOverview, type TestamentsData } from './api/acrosticFetcher';
import { Search } from './components/shared/Search';
import { GuideView } from './components/views/GuideView';
import { PracticeView } from './components/views/PracticeView';
import { ReadView, type Target } from './components/views/ReadView';
import { BIBLE_BOOKS } from './data/metadata/bibleBooks';

// The address says what is open: #read, #practice, #guide, or a place to read, like #PSA-23.
const VIEWS = [
  { id: 'read', label: 'Read' },
  { id: 'practice', label: 'Practice' },
  { id: 'guide', label: 'Guide' }
];

const viewOf = (hash: string) => (hash === '#practice' || hash === '#guide' ? hash.slice(1) : 'read');

const targetOf = (hash: string): Target | null => {
  const [, bookId, chapter] = hash.match(/^#([1-3A-Z]{3})(?:-(\d+))?$/) ?? [];
  const book = bookId && BIBLE_BOOKS[bookId];
  if (!book) return null;
  return { bookId, chapter: chapter && Number(chapter) <= book.verses.length ? chapter : undefined };
};

export default function App() {
  // An object, so that going to the same place twice still counts as a move.
  const [route, setRoute] = useState(() => ({ hash: window.location.hash }));
  const [data, setData] = useState<TestamentsData | null>(null);
  const [failed, setFailed] = useState(false);
  const view = viewOf(route.hash);
  const target = useMemo(() => targetOf(route.hash), [route]);

  useEffect(() => {
    fetchTestamentsOverview().then(setData, () => setFailed(true));
  }, []);

  // Read keeps its place while another page is open.
  const readScroll = useRef(0);
  const shownView = useRef(view);
  useEffect(() => {
    window.history.scrollRestoration = 'manual';
    const onHashChange = () => {
      if (shownView.current === 'read') readScroll.current = window.scrollY;
      setRoute({ hash: window.location.hash });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);
  useLayoutEffect(() => {
    if (shownView.current === view) return;
    shownView.current = view;
    window.scrollTo(0, view === 'read' ? readScroll.current : 0);
  }, [view]);

  const goTo = (bookId: string, chapter?: string) => {
    const hash = `#${bookId}${chapter ? `-${chapter}` : ''}`;
    if (window.location.hash === hash) setRoute({ hash });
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
            <ReadView data={data} target={target} hidden={view !== 'read'} />
            {view === 'practice' && <PracticeView data={data} />}
          </>
        ) : view !== 'guide' && (
          <p className="label loading" role="status">{failed ? 'The lines couldn’t load. Check your connection, then reload the page.' : 'Loading the lines…'}</p>
        )}
      </main>
    </>
  );
}

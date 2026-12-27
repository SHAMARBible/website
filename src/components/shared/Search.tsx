import React, { useRef, useState } from 'react';
import { loadIndex, search, type SearchEntry } from '../../lib/search';

export const Search: React.FC<{ onSelect: (bookId: string, chapter?: string) => void }> = ({ onSelect }) => {
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<SearchEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState(0);
  const latest = useRef('');

  const close = () => { latest.current = ''; setHits(null); setFailed(false); };

  const run = async (text: string) => {
    setQuery(text);
    latest.current = text;
    if (!text.trim()) return close();
    try {
      const entries = await loadIndex();
      if (latest.current !== text) return;
      setFailed(false);
      setHits(search(entries, text));
      setActive(0);
    } catch {
      if (latest.current === text) { setHits([]); setFailed(true); }
    }
  };

  const choose = (hit: SearchEntry) => {
    close();
    setQuery('');
    onSelect(hit.bookId, hit.chapter);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') return close();
    if (!hits?.length) return;
    if (e.key === 'Enter') { e.preventDefault(); choose(hits[active]); }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const next = (active + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length;
      setActive(next);
      document.getElementById(`hit-${next}`)?.scrollIntoView({ block: 'nearest' });
    }
  };

  return (
    <div className="find">
      <input
        type="search" value={query} placeholder="Find a chapter or a word" aria-label="Find a chapter or a word" autoComplete="off"
        role="combobox" aria-expanded={!!hits} aria-controls="hits" aria-autocomplete="list" aria-activedescendant={hits?.length ? `hit-${active}` : undefined}
        onChange={e => run(e.target.value)} onFocus={() => { if (query) run(query); }} onBlur={close} onKeyDown={onKeyDown}
      />
      {hits && (
        <div className="hits">
          {/* Pressing the mouse must not take the focus from the box, or the list would close first. */}
          <ul id="hits" role="listbox" aria-label="Results" onMouseDown={e => e.preventDefault()}>
            {hits.map((hit, i) => (
              <li key={hit.where} id={`hit-${i}`} role="option" aria-selected={i === active} onMouseEnter={() => setActive(i)} onClick={() => choose(hit)}>
                <span className="label">{hit.where}</span>{hit.text}
              </li>
            ))}
          </ul>
          {!hits.length && (
            <p className="label" role="status">
              {failed ? 'The lines couldn’t load. Check your connection and try again.' : 'Nothing matches. Try a book and chapter, like Genesis 27, or a word, like shepherd.'}
            </p>
          )}
        </div>
      )}
    </div>
  );
};

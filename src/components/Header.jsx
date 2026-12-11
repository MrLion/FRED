import { AtlasLink as Link, useAtlasNavigate as useNavigate } from '../features/atlas/AtlasNavigation';
import { useState, useEffect, useRef, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { searchSeries } from '../api/fred';
import { Search, X, ArrowUpRight, Settings } from 'lucide-react';

import places from '../features/county/places.json';
import { sectors } from '../features/county/sectors';
import { LAYERS } from '../features/atlas/data';

export default function Header({countyState, stateName}) {
  const navigate = useNavigate();
  const location = useLocation();
  const committed = location.pathname === '/search' ? new URLSearchParams(location.search).get('q') || '' : '';
  const local = useMemo(()=>countyState ? [
    ...Object.entries(places).filter(([,place])=>place[0]===countyState).map(([id,place])=>({id,title:place[1],kind:'Place',field:'county'})),
    ...LAYERS.map(layer=>({id:layer.id,title:layer.title,kind:'Measure',field:'layer'})),
    ...Object.entries(sectors).map(([id,title])=>({id,title,kind:'Industry',field:'industry'}))
  ] : null,[countyState]);
  function pick(item) {
    const params=new URLSearchParams(location.search);
    for(const key of ['view','peer','industry']) params.delete(key);
    params.set(item.field,item.id);
    navigate('/?'+params);
  }
  return <header className="atlas-header"><Link className="atlas-brand" to="/"><span className="atlas-wordmark">FRED</span><span className="atlas-brand-rule"/><span>ECONOMIC<br/>ATLAS</span></Link><SearchInput key={local ? location.key : `${location.pathname}:${committed}`} local={local} scope={stateName || countyState} pick={pick} initialQuery={committed} onNavigate={navigate}/><div className="atlas-header-actions"><Link to="/settings" aria-label="Settings"><Settings size={18}/></Link></div></header>;
}

function SearchInput({ initialQuery, onNavigate, local,scope,pick }) {
  const [query, setQuery] = useState(initialQuery);
  const [remote, setSuggestions] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(-1);
  const term=query.trim().toLowerCase();
  const localMatches=local ? (term ? local.filter(item=>term.split(/\s+/).every(word=>item.title.toLowerCase().includes(word))).slice(0,5) : []) : [];
  const suggestions=[...localMatches,...remote];
  const form = useRef(null);
  const input = useRef(null);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      if (query.trim().length < 3) { setSuggestions([]); setLoading(false); return; }
      setLoading(true);
      try {
        const data = await searchSeries(query.trim(), { limit: 6 }, controller.signal);
        if (!controller.signal.aborted) { setSuggestions(data.series); setActive(-1); }
      } catch {
        if (!controller.signal.aborted) setSuggestions([]);
      } finally { if (!controller.signal.aborted) setLoading(false); }
    }, 350);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query,local]);
  const searchHref = term => `/search?q=${encodeURIComponent(term)}`;
  // A chart opened from the dropdown keeps the results it came from, so the series view can offer a way back.
  const go = item => {
    setOpen(false);
    if (item.field) { pick(item); return; }
    const from = query.trim();
    const back = from ? `?searchReturn=${encodeURIComponent(searchHref(from))}` : '';
    onNavigate(`/series/${encodeURIComponent(item.id)}${back}`);
  };
  const submit = event => { event.preventDefault(); if (query.trim()) { setOpen(false); onNavigate(`/search?q=${encodeURIComponent(query.trim())}`); } };
  return <form ref={form} className="header-search" onSubmit={submit} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
    <Search className="search-icon" size={18} />
    <input ref={input} value={query} aria-label={local ? "Search places and data in "+scope : "Search economic data"} role="combobox" aria-expanded={open && suggestions.length > 0} aria-controls="search-options" aria-autocomplete="list" aria-activedescendant={open && active >= 0 ? `search-option-${active}` : undefined} placeholder={local ? "Ask a question or find a place in "+scope+"…" : "Ask about a place or economic trend…"} autoComplete="off" className="search-input"
      onFocus={() => setOpen(true)} onChange={event => { setQuery(event.target.value); setSuggestions([]); setActive(-1); setOpen(true); }}
      onKeyDown={event => {
        if (event.key === 'Escape') setOpen(false);
        if (event.key === 'ArrowDown' && suggestions.length) { event.preventDefault(); setOpen(true); setActive(n => Math.min(n + 1, suggestions.length - 1)); }
        if (event.key === 'ArrowUp' && suggestions.length) { event.preventDefault(); setActive(n => Math.max(n - 1, -1)); }
        if (event.key === 'Enter' && open && suggestions[active]) { event.preventDefault(); go(suggestions[active]); }
      }} />
    {query && <button type="button" className="search-clear" aria-label="Clear search" onClick={() => { setQuery(''); setSuggestions([]); setActive(-1); input.current.focus(); }}><X size={16} /></button>}
    {loading && <span className="search-spinner" aria-label="Finding suggestions" />}
    {open && term && <div className="search-dropdown"><div id="search-options" role="listbox" aria-label={local ? "Places, measures and FRED series" : "Suggested series"}>{suggestions.map((series, i) => <div id={`search-option-${i}`} role="option" aria-selected={active === i} key={series.id} className={`search-dropdown-item ${active === i ? 'active' : ''}`} onMouseDown={event => event.preventDefault()} onMouseEnter={() => setActive(i)} onClick={() => go(series)}><span className="search-dropdown-id">{series.kind || series.id}</span><span className="search-dropdown-title">{series.title}</span><ArrowUpRight size={15} /></div>)}</div>{<button type="submit" className="search-dropdown-footer">Search FRED for “{query.trim()}” <ArrowUpRight size={14} /></button>}</div>}
  </form>;
}

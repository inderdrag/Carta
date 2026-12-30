import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { GAMES_CATALOG, GAME_CATEGORIES, GameCategory, GameId, GameSpec } from '../core/gameCatalog';
import { foley } from '../core/audio';
import { IconBook, IconClose, IconCrown, IconDeck, IconSearch } from './icons/Icons';
import { useEffects } from './Effects';
import { covers, coverImage, gameName } from '../core/covers';

const catalog = [...GAMES_CATALOG].sort((a, b) => covers[a.id][0] - covers[b.id][0]);
type Filter = GameCategory | 'all' | 'favorites';
const categories: Record<Filter, string> = {
  all: 'Все игры', favorites: 'Избранное', russian: 'Русские', casino: 'Казино и покер',
  tricks: 'Взятки', solitaire: 'Пасьянсы', rummy: 'Сброс и рамми',
};
const filters: Filter[] = ['all', 'favorites', ...GAME_CATEGORIES.flatMap(c => c.id === 'all' ? [] : [c.id])];
const normalize = (text: string) => text.toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]/g, '');

export function useLobby() {
  const [category, setCategory] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [favorites, setFavorites] = useState<GameId[]>(() => {
    try {
      const ids: unknown = JSON.parse(localStorage.getItem('carta.favorites') ?? '[]');
      return catalog.filter(g => Array.isArray(ids) && ids.includes(g.id)).map(g => g.id);
    } catch { return []; }
  });
  const [last, setLast] = useState(() => {
    try { return catalog.find(g => g.id === localStorage.getItem('carta.lastGame')); } catch { return; }
  });
  const position = useRef(0);
  const remember = (game: GameSpec) => {
    position.current = window.scrollY;
    setLast(game);
    try { localStorage.setItem('carta.lastGame', game.id); } catch { /* session only */ }
  };
  const toggle = (id: GameId) => {
    foley.tap();
    const next = favorites.includes(id) ? favorites.filter(x => x !== id) : [...favorites, id];
    setFavorites(next);
    try { localStorage.setItem('carta.favorites', JSON.stringify(next)); } catch { /* session only */ }
  };
  return { category, setCategory, search, setSearch, favorites, toggle, position, last, remember };
}

function Heart({ active = false }: { active?: boolean }) {
  return <svg width="17" height="17" viewBox="0 0 24 24" fill={active ? 'currentColor' : 'none'} stroke="currentColor"
    strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 21C9 18 2 14 2 8.3 2 2.8 8.5 1 12 6c3.5-5 10-3.2 10 2.3C22 14 15 18 12 21Z" />
  </svg>;
}

export function Crest() {
  return <svg viewBox="0 0 42 46" width="36" height="40" aria-hidden="true">
    <defs><linearGradient id="gold-crest" x2=".45" y2="1">
      <stop stopColor="#ffdc8d"/><stop offset=".48" stopColor="#ffefb6"/><stop offset="1" stopColor="#b88336"/>
    </linearGradient></defs>
    <path fill="url(#gold-crest)" fillRule="evenodd" d="M21 1C17 9 2 15 2 26c0 11 12 14 17 6-1 6-3 9-7 11h18c-4-2-6-5-7-11 5 8 17 5 17-6C40 15 25 9 21 1Zm0 6C17 14 6 18 6 26c0 8 9 10 15 1 6 9 15 7 15-1 0-8-11-12-15-19Zm0 5c-3 5-12 9-12 14 0 6 7 6 12-4 5 10 12 10 12 4 0-5-9-9-12-14Z"/>
  </svg>;
}

export function SalonLobby({ lobby, onPlay, onRules }: {
  lobby: ReturnType<typeof useLobby>; onPlay: (id: GameId) => void; onRules: (g: GameSpec) => void;
}) {
  const { category, setCategory, search, setSearch, favorites, toggle, position, last } = lobby;
  const { enabled } = useEffects();
  const searchBox = useRef<HTMLInputElement>(null);
  const q = normalize(search);
  const featured = last ?? catalog[0];
  const games = catalog.filter(g => {
    if (category === 'favorites' ? !favorites.includes(g.id) : category !== 'all' && g.category !== category) return false;
    return !q || [gameName(g.id), g.title, g.id, g.playersLabel, g.subtitle].some(t => normalize(t).includes(q));
  });
  useLayoutEffect(() => { window.scrollTo({ top: position.current, behavior: 'instant' }); }, [position]);
  useEffect(() => {
    const shortcut = (e: KeyboardEvent) => {
      if (e.code !== 'Slash' || e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement ||
          document.querySelector('[aria-modal=true]')) return;
      e.preventDefault();
      searchBox.current?.focus();
      searchBox.current?.scrollIntoView({ block: 'center' });
    };
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, []);
  const play = (game: GameSpec) => {
    lobby.remember(game);
    onPlay(game.id);
  };
  return <motion.div className="salon" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
      transition={{ duration: enabled ? .16 : 0 }}>
    <section className="salon-feature">
      <div className="queen" aria-hidden="true" />
      {enabled && <div className="embers" aria-hidden="true">
        {Array.from({ length: 28 }, (_, i) => <i key={i} style={{
          left: (25 + i * 29 % 75) + '%', top: (16 + i * 47 % 98) + '%',
          animationDelay: -i * .71 + 's', animationDuration: (4 + i % 6) + 's',
        }} />)}
      </div>}
      <div className="feature-copy" key={featured.id}>
        <div className="feature-kicker"><IconCrown size={20} />{last ? 'Последняя игра' : 'Выбор клуба'}</div>
        <h1>{gameName(featured.id)}</h1>
        <div className="feature-info">
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" aria-hidden="true">
            <circle cx="9" cy="8" r="3.5"/><path d="M2 20v-1a7 6 0 0 1 14 0v1M15 5a3.3 3.3 0 0 1 0 6.5M18 14q4 1 4 6"/>
          </svg>{covers[featured.id][2]}
          <i/><IconDeck size={18}/>{featured.id === 'spider' ? '104 карты' : featured.id === 'blackjack-21' ? '52 или 36 карт' : featured.deckPreset === '36' ? '36 карт' : featured.deckPreset + ' карты'}
        </div>
        <div className="feature-actions">
          <button type="button" className="play-now" onClick={() => play(featured)}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M3 2.6Q3 .6 5 1.6l9 5.3q1.7 1.1 0 2.2l-9 5.3q-2 1-2-1Z"/></svg>
            Играть
          </button>
          <button type="button" className="read-now" onClick={() => onRules(featured)}><IconBook size={19}/>Правила</button>
        </div>
      </div>
    </section>
    <div className="browse">
      <nav className="browse-tabs" aria-label="Категории игр">
        {filters.map(key => <button key={key} type="button" onClick={() => { foley.tap(); setCategory(key); }}
          aria-pressed={category === key}>
          {key === 'favorites' && <Heart active={category === key}/>}
          {categories[key]}
          {key === 'all' && <small>{catalog.length}</small>}
        </button>)}
      </nav>
      <label className="game-search">
        <IconSearch size={18} />
        <input ref={searchBox} type="search" aria-label="Поиск игр" value={search} placeholder="Поиск игр"
          onKeyDown={e => {
            if (e.key === 'Escape') { setSearch(''); e.currentTarget.blur(); }
            if (e.key === 'Enter' && games.length === 1) play(games[0]);
          }}
          onChange={e => setSearch(e.target.value)}/>
        {search ? <button type="button" aria-label="Очистить поиск" onClick={() => { setSearch(''); searchBox.current?.focus(); }}><IconClose size={15}/></button> : <kbd>/</kbd>}
      </label>
    </div>
    <section className="covers" aria-label="Каталог игр">
      {games.map((game, i) => {
        const title = gameName(game.id);
        const liked = favorites.includes(game.id);
        return <article className="cover" key={game.id} style={{ animationDelay: Math.min(i, 8) * 34 + 'ms' }}>
          <button type="button" className="cover-open" onClick={() => play(game)} aria-label={game.title}>
            <span className="cover-art" style={coverImage(game.id)}/>
            <span className="cover-title">{title}</span>
          </button>
          <button type="button" className="cover-like" aria-pressed={liked} title={liked ? 'Убрать из избранного' : 'В избранное'}
            aria-label={'Избранное — ' + title} onClick={() => toggle(game.id)}><Heart active={liked}/></button>
          <button type="button" className="cover-book" title="Как играть" aria-label={'Правила — ' + title}
            onClick={() => onRules(game)}><IconBook size={18}/></button>
        </article>;
      })}
      {!games.length && <div className="empty-search" role="status">
        {category === 'favorites' && !favorites.length ? 'Нажмите на сердечко, чтобы добавить игру в избранное.' : 'По этому запросу игр нет.'}
        <button className="apple-btn" onClick={() => { setSearch(''); setCategory('all'); }}>Показать все игры</button>
      </div>}
    </section>
  </motion.div>;
}

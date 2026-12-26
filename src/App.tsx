import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useEffects } from './components/Effects';
import { Card } from './core/cards';
import { foley } from './core/audio';
import { AccountMode, ThemeMode, formatMoney, useEconomy } from './core/economy';
import {
  GAMES_CATALOG,
  GAME_CATEGORIES,
  GameCategory,
  GameId,
  GameSpec,
} from './core/gameCatalog';
import { SPRING_SHEET, SPRING_UI } from './core/springs';
import { PlayingCard } from './components/cards/PlayingCard';
import {
  IconBook,
  IconClose,
  IconMoon,
  IconSearch,
  IconSun,
  IconVolumeOff,
  IconVolumeOn,
  SuitPip,
} from './components/icons/Icons';
import { CartaWalletModal } from './components/wallet/CartaWalletModal';
import { DeckAtelierModal } from './components/atelier/DeckAtelierModal';
import { VaultMarketModal } from './components/club/VaultMarketModal';
import { SitGoTournamentModal } from './components/club/SitGoTournamentModal';
import { AmbientMode } from './core/audio';
import { RussianClassicsGames } from './games/RussianClassicsGames';
import { CasinoAndPokerGames } from './games/CasinoAndPokerGames';
import { TrickTakingGames } from './games/TrickTakingGames';
import { SolitaireGames } from './games/SolitaireGames';
import { SheddingAndRummyGames } from './games/SheddingAndRummyGames';

function getTileCards(game: GameSpec): [Card, Card] {
  switch (game.id) {
    case 'durak-podkidnoy':
      return [{ id: 't-dp-1', suit: 'spades', rank: 14 }, { id: 't-dp-2', suit: 'hearts', rank: 11 }];
    case 'durak-perevodnoy':
      return [{ id: 't-dpr-1', suit: 'diamonds', rank: 11 }, { id: 't-dpr-2', suit: 'hearts', rank: 11 }];
    case 'texas-holdem':
      return [{ id: 't-th-1', suit: 'hearts', rank: 13 }, { id: 't-th-2', suit: 'hearts', rank: 12 }];
    case 'blackjack-21':
      return [{ id: 't-bj-1', suit: 'diamonds', rank: 14 }, { id: 't-bj-2', suit: 'diamonds', rank: 13 }];
    case 'thousand-1000':
      return [{ id: 't-1k-1', suit: 'hearts', rank: 12 }, { id: 't-1k-2', suit: 'hearts', rank: 13 }];
    case 'klondike':
      return [{ id: 't-kl-1', suit: 'spades', rank: 14 }, { id: 't-kl-2', suit: 'diamonds', rank: 14 }];
    case 'sto-odno-101':
      return [{ id: 't-101-1', suit: 'diamonds', rank: 13 }, { id: 't-101-2', suit: 'hearts', rank: 11 }];
    case 'hearts':
      return [{ id: 't-ht-1', suit: 'spades', rank: 12 }, { id: 't-ht-2', suit: 'hearts', rank: 14 }];
    case 'spades':
      return [{ id: 't-sp-1', suit: 'spades', rank: 14 }, { id: 't-sp-2', suit: 'spades', rank: 13 }];
    case 'five-card-draw':
      return [{ id: 't-fc-1', suit: 'clubs', rank: 14 }, { id: 't-fc-2', suit: 'spades', rank: 13 }];
    case 'baccarat':
      return [{ id: 't-bc-1', suit: 'clubs', rank: 8 }, { id: 't-bc-2', suit: 'diamonds', rank: 13 }];
    case 'hi-lo':
      return [{ id: 't-hl-1', suit: 'diamonds', rank: 7 }, { id: 't-hl-2', suit: 'spades', rank: 13 }];
    case 'spider':
      return [{ id: 't-spd-1', suit: 'spades', rank: 13 }, { id: 't-spd-2', suit: 'spades', rank: 12 }];
    case 'freecell':
      return [{ id: 't-fcl-1', suit: 'diamonds', rank: 12 }, { id: 't-fcl-2', suit: 'clubs', rank: 11 }];
    case 'pyramid-13':
      return [{ id: 't-pyr-1', suit: 'diamonds', rank: 13 }, { id: 't-pyr-2', suit: 'hearts', rank: 12 }];
    case 'gin-rummy':
      return [{ id: 't-gin-1', suit: 'hearts', rank: 11 }, { id: 't-gin-2', suit: 'hearts', rank: 12 }];
    case 'war-pyanitsa':
      return [{ id: 't-war-1', suit: 'clubs', rank: 6 }, { id: 't-war-2', suit: 'hearts', rank: 14 }];
    default:
      return [{ id: 't-ch-1', suit: 'diamonds', rank: 13 }, { id: 't-ch-2', suit: 'spades', rank: 13 }];
  }
}

const SHORT_SUBTITLES: Record<GameId, string> = {
  'durak-podkidnoy': '2–4 игрока • Колода 36 карт',
  'durak-perevodnoy': 'Перевод атаки • Колода 36 карт',
  'texas-holdem': '4 игрока • Безлимитный стол',
  'blackjack-21': 'Против дилера • Классика и Очко',
  'thousand-1000': '3 игрока • Марьяж и прикуп',
  klondike: 'Одиночная игра • 52 карты',
  'sto-odno-101': 'Дуэль • Заказ масти Дамой',
  'five-card-draw': 'Покер с обменом • 52 карты',
  baccarat: 'Пунто Банко • Игрок и Банкир',
  'hi-lo': 'Серия прогнозов • Кэшаут',
  hearts: '4 игрока • Пиковая Дама',
  spades: '4 игрока • Контракты на взятки',
  spider: '10 колонок • 1, 2 или 4 масти',
  freecell: '8 каскадов • Открытый расклад',
  'pyramid-13': '28 карт • Пары в сумму 13',
  'gin-rummy': '10 карт • Сеты, стриты и Стук',
  'war-pyanitsa': 'Дуэль колод • Спор рангов',
  'chests-sunduchki': 'Охота за каре • 36 карт',
};

const SHORT_CAT_LABELS: Record<GameCategory | 'all', string> = {
  all: 'Все игры',
  russian: 'Русские',
  casino: 'Казино и Покер',
  tricks: 'Взятки',
  solitaire: 'Пасьянсы',
  rummy: 'Рамми',
};

const GameRouter: React.FC<{ game: GameSpec; onOpenWallet: () => void }> = ({ game, onOpenWallet }) => {
  if (game.category === 'russian') return <RussianClassicsGames gameId={game.id} onOpenWallet={onOpenWallet} />;
  if (game.category === 'casino') return <CasinoAndPokerGames gameId={game.id} onOpenWallet={onOpenWallet} />;
  if (game.category === 'tricks') return <TrickTakingGames gameId={game.id} onOpenWallet={onOpenWallet} />;
  if (game.category === 'solitaire') return <SolitaireGames gameId={game.id} onOpenWallet={onOpenWallet} />;
  return <SheddingAndRummyGames gameId={game.id} onOpenWallet={onOpenWallet} />;
};

/**
 * Stitch Screen 1 (`carta_4`): Breathable 3-Column Apple Gallery Card Tile
 */
const GameGalleryTile: React.FC<{
  game: GameSpec;
  index: number;
  onOpen: () => void;
  locale: 'ru' | 'intl';
  fourColor: boolean;
}> = ({ game, index, onOpen, locale, fourColor }) => {
  const [hovered, setHovered] = useState(false);
  const [c1, c2] = useMemo(() => getTileCards(game), [game]);

  return (
    <motion.div
      className="game-tile"
      data-category={game.category}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, delay: Math.min(index, 6) * 0.042, ease: [0.2, 0.8, 0.2, 1] }}
      whileTap={{ scale: 0.985, transition: { duration: 0.1 } }}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onClick={onOpen}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen();
        }
      }}
      style={{
        borderRadius: 22,
        padding: '1rem',
        background: 'var(--bg-card-surface)',
        border: hovered ? '1px solid rgba(200, 159, 83, 0.55)' : '1px solid var(--border-subtle)',
        cursor: 'pointer',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.9rem',

      }}
    >
      {/* Emerald Wool Felt Window with Two Engraved Ivory Cards */}
      <div
        className="gallery-felt"
        style={{
          height: 205,
          borderRadius: 16,
          border: '1px solid rgba(250, 246, 238, 0.06)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '0.75rem',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            transform: hovered
              ? 'translateX(-7px) translateY(-5px) rotate(-9deg)'
              : 'rotate(-5deg)',
            transition: 'transform 240ms cubic-bezier(0.2, 0, 0, 1)',
            zIndex: 1,
          }}
        >
          <PlayingCard
            card={c1}
            faceUp
            size="md"
            dealFrom="none"
            locale={locale}
            fourColor={fourColor}
          />
        </div>
        <div
          style={{
            transform: hovered
              ? 'translateX(7px) translateY(-5px) rotate(9deg)'
              : 'rotate(5deg)',
            transition: 'transform 240ms cubic-bezier(0.2, 0, 0, 1)',
            zIndex: 2,
          }}
        >
          <PlayingCard
            card={c2}
            faceUp
            size="md"
            dealFrom="none"
            locale={locale}
            fourColor={fourColor}
          />
        </div>
      </div>

      {/* Crisp Stitch 2-Line Russian Title & Subtitle */}
      <div style={{ padding: '0 0.25rem 0.15rem' }}>
        <div style={{ fontSize: '1.05rem', fontWeight: 600, color: 'var(--fg-primary)', letterSpacing: '-0.01em' }}>
          {game.title}
        </div>
        <div style={{ fontSize: '0.82rem', color: 'var(--fg-secondary)', marginTop: 3 }}>
          {SHORT_SUBTITLES[game.id]}
        </div>
      </div>
    </motion.div>
  );
};

export const App: React.FC = () => {
  const {
    state,
    activeBalance,
    playerLevel,
    setAccountMode,
    setTheme,
    toggleSound,
    setAmbientMode,
    setAmbientVolume,
  } = useEconomy();

  const [activeGameId, setActiveGameId] = useState<GameId | null>(null);
  const [category, setCategory] = useState<GameCategory | 'all'>('all');
  const [search, setSearch] = useState('');
  const [walletOpen, setWalletOpen] = useState(false);
  const [atelierOpen, setAtelierOpen] = useState(false);
  const [vaultOpen, setVaultOpen] = useState(false);
  const [sitGoOpen, setSitGoOpen] = useState(false);
  const [audioMenuOpen, setAudioMenuOpen] = useState(false);
  const [rulesGame, setRulesGame] = useState<GameSpec | null>(null);

  const effects = useEffects();
  const dialogOpen = Boolean(walletOpen || atelierOpen || vaultOpen || sitGoOpen || rulesGame);
  useEffect(() => {
    if (!audioMenuOpen && !dialogOpen) return;
    const dismiss = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (audioMenuOpen) setAudioMenuOpen(false);
      else {
        setWalletOpen(false);
        setAtelierOpen(false);
        setVaultOpen(false);
        setSitGoOpen(false);
        setRulesGame(null);
      }
    };
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Element && !event.target.closest('.ambience-anchor')) setAudioMenuOpen(false);
    };
    window.addEventListener('keydown', dismiss);
    if (audioMenuOpen) window.addEventListener('pointerdown', outside);
    return () => {
      window.removeEventListener('keydown', dismiss);
      window.removeEventListener('pointerdown', outside);
    };
  }, [audioMenuOpen, dialogOpen]);

  useEffect(() => {
    if (!dialogOpen) return;
    const dialog = document.querySelector<HTMLElement>('[aria-modal="true"]');
    dialog?.focus({ preventScroll: true });
  }, [dialogOpen]);

  const activeGame = useMemo(
    () => GAMES_CATALOG.find((g) => g.id === activeGameId) ?? null,
    [activeGameId]
  );

  // Preload all high-DPI copperplate Aces, Court Cards, and 8 luxury backs
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const suits = ['spades', 'hearts', 'diamonds', 'clubs'];
      const backs = [
        'imperial-crimson',
        'russian-satin',
        'venetian-cobalt',
        'monte-carlo-emerald',
        'cupertino-silver',
        'obsidian-gold',
        'kyoto-vermilion',
        'royal-bordeaux',
      ];
      for (const s of suits) {
        for (const r of [11, 12, 13, 14]) {
          const img = new Image();
          img.src = `./cards/faces/${s}-${r}.png`;
        }
      }
      for (const b of backs) {
        const img = new Image();
        img.src = `./cards/backs/${b}.png`;
      }
      const v3Preloads = [
        './v3/textures/felt-emerald.jpg',
        './v3/textures/felt-burgundy.jpg',
        './v3/textures/felt-navy.jpg',
        './v3/textures/felt-obsidian.jpg',
        './v3/textures/rail-walnut.jpg',
        './v3/textures/rail-leather.jpg',
        './v3/chips/chip-100.png',
        './v3/chips/chip-500.png',
        './v3/chips/chip-1000.png',
        './v3/chips/chip-5000.png',
        './v3/markers/marker-d.png',
        './v3/markers/marker-sb.png',
        './v3/markers/marker-bb.png',
        './v3/markers/marker-allin.png',
        './v3/avatars/orlov.png',
        './v3/avatars/vera.png',
        './v3/avatars/victor.png',
        './v3/avatars/elena.png',
      ];
      for (const src of v3Preloads) {
        const img = new Image();
        img.src = src;
      }
    }, 120);
    return () => window.clearTimeout(timer);
  }, []);

  // Order lobby so Stitch's 6 hero games appear right at the top row!
  const orderedCatalog = useMemo(() => {
    const priority: GameId[] = [
      'durak-podkidnoy',
      'texas-holdem',
      'blackjack-21',
      'thousand-1000',
      'klondike',
      'sto-odno-101',
    ];
    return [...GAMES_CATALOG].sort((a, b) => {
      const ia = priority.indexOf(a.id);
      const ib = priority.indexOf(b.id);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return 0;
    });
  }, []);

  const filteredGames = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orderedCatalog.filter((g) => {
      if (category !== 'all' && g.category !== category) return false;
      if (!q) return true;
      return g.title.toLowerCase().includes(q) || SHORT_SUBTITLES[g.id].toLowerCase().includes(q);
    });
  }, [orderedCatalog, category, search]);

  const openGame = (id: GameId) => {
    foley.cardSlide();
    setActiveGameId(id);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const cycleAccountMode = (e: React.MouseEvent) => {
    e.stopPropagation();
    const order: AccountMode[] = ['real_rub', 'real_usd', 'virtual'];
    setAccountMode(order[(order.indexOf(state.accountMode) + 1) % order.length]);
  };

  const cycleTheme = () => {
    const order: ThemeMode[] = ['baize', 'ivory', 'obsidian'];
    setTheme(order[(order.indexOf(state.theme) + 1) % order.length]);
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Slim 52px Translucent Frosted Top Bar (Exact Stitch Spec) */}
      <header inert={dialogOpen}
        className="apple-toolbar"
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 100,
          height: 52,
          padding: '0 1.75rem',
        }}
      >
        <div
          style={{
            maxWidth: 'var(--app-max-width)',
            height: '100%',
            margin: '0 auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem',
          }}
        >
          {/* Left: ← Игры Pill + Red Spade + Gelasio Wordmark */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', minWidth: 0 }}>
            {activeGame && (
              <button
                type="button"
                className="apple-btn"
                onClick={() => {
                  foley.tap();
                  setActiveGameId(null);
                }}
                style={{ padding: '0.28rem 0.78rem', fontSize: '0.8rem', color: 'var(--fg-secondary)' }}
              >
                ← Игры
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                foley.tap();
                setActiveGameId(null);
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                border: 'none',
                background: 'transparent',
                color: 'var(--fg-primary)',
                cursor: 'pointer',
                padding: 0,
              }}
            >
              <SuitPip suit="spades" size={18} colorOverride="#C8232C" />
              <span className="font-display" style={{ fontSize: '1.16rem', fontWeight: 600, letterSpacing: '-0.015em' }}>
                Carta{activeGame ? ` • ${activeGame.title}` : ''}
              </span>
            </button>
          </div>

          {/* Right: Unified Balance Capsule + Колода + Circular Icon Buttons */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <div
              onClick={() => {
                foley.tap();
                setWalletOpen(true);
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') setWalletOpen(true);
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                padding: '0.28rem 0.82rem',
                borderRadius: 9999,
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-subtle)',
                cursor: 'pointer',
              }}
              title="Открыть Carta Wallet (клик по символу валюты переключает счёт)"
            >
              <span
                onClick={cycleAccountMode}
                className="font-mono"
                style={{ color: '#C89F53', fontWeight: 700, fontSize: '0.8rem' }}
              >
                {state.accountMode === 'real_rub' ? '₽' : state.accountMode === 'real_usd' ? '$' : '◈'}
              </span>
              <span className="font-mono tabular" style={{ fontSize: '0.81rem', color: 'var(--fg-primary)' }}>
                {Math.round(activeBalance).toLocaleString('ru-RU')}
              </span>
              {!activeGame && (
                <>
                  <span style={{ color: '#C89F53', fontSize: '0.75rem' }}>•</span>
                  <span className="font-mono" style={{ fontSize: '0.78rem', color: 'var(--fg-primary)' }}>
                    Ур. {playerLevel.level}
                  </span>
                </>
              )}
            </div>

            {!activeGame && (
              <>
                <button
                  type="button"
                  className="apple-btn"
                  onClick={() => {
                    foley.tap();
                    setSitGoOpen(true);
                  }}
                  style={{
                    padding: '0.32rem 0.82rem',
                    fontSize: '0.79rem',
                    borderColor: state.sitGo.active ? 'rgba(200, 159, 83, 0.7)' : undefined,
                    color: state.sitGo.active ? '#E5C375' : undefined,
                  }}
                  title="Турнир Кубок Carta (Sit & Go на 8 игроков)"
                >
                  Кубок{state.sitGo.active ? ' • Live' : ''}
                </button>

                <button
                  type="button"
                  className="apple-btn"
                  onClick={() => {
                    foley.tap();
                    setVaultOpen(true);
                  }}
                  style={{ padding: '0.32rem 0.82rem', fontSize: '0.79rem' }}
                  title="Клубный Сейф и События дня"
                >
                  Сейф
                </button>

                <button
                  type="button"
                  className="apple-btn"
                  onClick={() => {
                    foley.tap();
                    setAtelierOpen(true);
                  }}
                  style={{ padding: '0.32rem 0.86rem', fontSize: '0.79rem' }}
                >
                  Колода
                </button>
              </>
            )}

            {activeGame && (
              <button
                type="button"
                className="apple-btn"
                onClick={() => {
                  foley.tap();
                  setRulesGame(activeGame);
                }}
                style={{ width: 32, height: 32, padding: 0 }}
                aria-label="Правила игры"
                title="Правила игры"
              >
                <IconBook size={15} color="var(--fg-secondary)" />
              </button>
            )}

            <button
              type="button"
              className="apple-btn"
              onClick={cycleTheme}
              style={{ width: 32, height: 32, padding: 0 }}
              aria-label="Переключить тему"
              title="Переключить тему"
            >
              {state.theme === 'ivory' ? <IconSun size={15} color="var(--fg-secondary)" /> : <IconMoon size={15} color="var(--fg-secondary)" />}
            </button>

            <div className="ambience-anchor" style={{ position: 'relative' }}>
              <button
                type="button"
                className="apple-btn"
                onClick={() => {
                  foley.tap();
                  setAudioMenuOpen((v) => !v);
                }}
                style={{
                  width: 32,
                  height: 32,
                  padding: 0,
                  borderColor: state.ambientMode !== 'off' ? 'rgba(200, 159, 83, 0.65)' : undefined,
                }}
                aria-label="Звук и атмосфера клуба"
                title="Звук и атмосфера клуба"
              >
                {state.soundEnabled ? <IconVolumeOn size={15} color={state.ambientMode !== 'off' ? '#C89F53' : 'var(--fg-secondary)'} /> : <IconVolumeOff size={15} color="var(--fg-secondary)" />}
              </button>

              <AnimatePresence>
                {audioMenuOpen && (
                  <motion.div
                    className="ambience-menu"
                    initial={{ opacity: 0, y: 8, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.96 }}
                    transition={{ duration: 0.14 }}
                    style={{
                      position: 'absolute',
                      top: 'calc(100% + 8px)',
                      right: 0,
                      width: 244,
                      padding: '0.85rem',
                      borderRadius: 16,
                      background: 'rgba(14, 31, 24, 0.97)',
                      border: '1px solid rgba(200, 159, 83, 0.35)',
                      boxShadow: '0 22px 48px rgba(0, 0, 0, 0.65)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.7rem',
                      zIndex: 180,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#FAF6EE' }}>Звуки карт и фишек</span>
                      <button
                        type="button"
                        className="apple-btn"
                        onClick={toggleSound}
                        style={{ padding: '2px 10px', fontSize: '0.72rem' }}
                      >
                        {state.soundEnabled ? 'Вкл' : 'Выкл'}
                      </button>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                      <span style={{ fontSize: '0.72rem', color: '#A1AEA6' }}>Атмосфера салона</span>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.35rem' }}>
                        {(
                          [
                            { id: 'off', label: 'Тишина' },
                            { id: 'jazz', label: 'Тихий джаз' },
                            { id: 'fireplace', label: 'Камин' },
                            { id: 'rain', label: 'Дождь' },
                          ] as { id: AmbientMode; label: string }[]
                        ).map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setAmbientMode(m.id)}
                            style={{
                              padding: '0.35rem 0.55rem',
                              borderRadius: 10,
                              border: state.ambientMode === m.id ? '1px solid #C89F53' : '1px solid #27332D',
                              background: state.ambientMode === m.id ? 'rgba(200, 159, 83, 0.16)' : '#13261E',
                              color: state.ambientMode === m.id ? '#E5C375' : '#FAF6EE',
                              fontSize: '0.74rem',
                              fontWeight: 500,
                              cursor: 'pointer',
                            }}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="effect-choice">
                      <span>{effects.reduced ? 'Движение ограничено в ОС' : 'Свет и анимация'}</span>
                      <button type="button" className="apple-btn" aria-pressed={effects.enabled} disabled={effects.reduced}
                        aria-label="Кинематографические эффекты" onClick={effects.toggle}>
                        {effects.enabled ? 'Вкл' : 'Мин.'}
                      </button>
                    </div>
                    {state.ambientMode !== 'off' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: '#A1AEA6' }}>
                          <span>Громкость фона</span>
                          <span className="font-mono">{Math.round(state.ambientVolume * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          className="raise-slider"
                          min={0.05}
                          max={1}
                          step={0.05}
                          value={state.ambientVolume}
                          onChange={(e) => setAmbientVolume(Number(e.target.value))}
                          style={{ width: '100%' }}
                        />
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content — Full-Viewport Adaptive */}
      <main inert={dialogOpen}
        style={{
          flex: 1,
          width: '100%',
          maxWidth: 'var(--app-max-width)',
          margin: '0 auto',
          padding: activeGame ? '0.38rem clamp(1rem, 2vw, 2rem) 0.45rem' : '1.15rem clamp(1rem, 2.2vw, 2.25rem) 2.5rem',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <AnimatePresence mode="wait">
          {activeGame ? (
            <motion.section
              key={activeGame.id}
              className="game-scene"
              initial={{ opacity: 0, y: 12, scale: 0.975 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.988, transition: { duration: 0.16 } }}
              transition={SPRING_UI}
            >
              {effects.enabled && (
                <div className="light-shaft" aria-hidden="true">
                  {Array.from({ length: 22 }, (_, i) => (
                    <i key={i} style={{
                      left: (7 + i * 31 % 84) + '%', top: (6 + i * 53 % 86) + '%',
                      animationDuration: (8 + i % 7) + 's', animationDelay: (-i * 1.75) + 's',
                    }} />
                  ))}
                </div>
              )}
              <GameRouter game={activeGame} onOpenWallet={() => setWalletOpen(true)} />
            </motion.section>
          ) : (
            <motion.div
              key="stitch-lobby"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              style={{ display: 'flex', flexDirection: 'column', gap: '1.65rem', paddingTop: '0.45rem' }}
            >
              {/* Category Segmented Tabs + Compact Spotlight Search Pill */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
                <div className="apple-segmented">
                  {GAME_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      className="apple-segment"
                      data-active={category === cat.id}
                      onClick={() => {
                        foley.tap();
                        setCategory(cat.id);
                      }}
                    >
                      {SHORT_CAT_LABELS[cat.id]}
                    </button>
                  ))}
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    padding: '0.42rem 0.95rem',
                    borderRadius: 9999,
                    background: 'var(--bg-card-surface)',
                    border: '1px solid var(--border-subtle)',
                    width: 248,
                  }}
                >
                  <IconSearch size={15} color="var(--fg-secondary)" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Поиск игры..."
                    style={{
                      border: 'none',
                      outline: 'none',
                      background: 'transparent',
                      color: 'var(--fg-primary)',
                      fontFamily: 'inherit',
                      fontSize: '0.82rem',
                      width: '100%',
                    }}
                  />
                </div>
              </div>

              {/* Breathable 3-Column Apple Gallery Grid */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 320px), 1fr))',
                  gap: '1.35rem',
                }}
              >
                {filteredGames.length === 0 && (
                  <div className="empty-search" role="status">
                    Игры не найдены
                    <button className="apple-btn" onClick={() => { setSearch(''); setCategory('all'); }}>
                      Показать все игры
                    </button>
                  </div>
                )}
                {filteredGames.map((game, index) => (
                  <GameGalleryTile
                    key={game.id}
                    index={index}
                    game={game}
                    onOpen={() => openGame(game.id)}
                    locale={state.indexLocale}
                    fourColor={state.fourColorDeck}
                  />
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <CartaWalletModal open={walletOpen} onClose={() => setWalletOpen(false)} />
      <DeckAtelierModal open={atelierOpen} onClose={() => setAtelierOpen(false)} />
      <VaultMarketModal open={vaultOpen} onClose={() => setVaultOpen(false)} />
      <SitGoTournamentModal open={sitGoOpen} onClose={() => setSitGoOpen(false)} />

      <AnimatePresence>
        {rulesGame && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setRulesGame(null)}
            style={{
              position: 'fixed',
              inset: 0,
              background: 'var(--material-scrim)',
              backdropFilter: 'blur(10px)',
              zIndex: 210,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '1.25rem',
            }}
          >
            <motion.div
              initial={{ opacity: 0, y: 30, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.98, transition: { duration: 0.16 } }}
              transition={SPRING_SHEET}
              onClick={(e) => e.stopPropagation()}
              className="apple-sheet rules-sheet"
              role="dialog" aria-modal="true" aria-label="Правила игры" tabIndex={-1}
              style={{
                width: '100%',
                maxWidth: 520,
                borderRadius: 24,
                padding: '1.35rem 1.5rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.9rem',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2 className="font-display" style={{ margin: 0, fontSize: '1.15rem' }}>
                  {rulesGame.title}
                </h2>
                <button type="button" aria-label="Закрыть" className="apple-btn" onClick={() => setRulesGame(null)} style={{ padding: '0.34rem' }}>
                  <IconClose size={16} />
                </button>
              </div>
              <ul style={{ margin: 0, paddingLeft: '1.15rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {rulesGame.rules.map((r, i) => (
                  <li key={i} className="type-body" style={{ color: 'var(--fg-secondary)' }}>
                    {r}
                  </li>
                ))}
              </ul>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

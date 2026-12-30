import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { GameGuide } from './components/GameGuide';
import { useEffects } from './components/Effects';
import { Crest, SalonLobby, useLobby } from './components/SalonLobby';
import { gameName } from './core/covers';
import { foley } from './core/audio';
import { AccountMode, ThemeMode, useEconomy } from './core/economy';
import {
  GAMES_CATALOG,
  GameId,
  GameSpec,
} from './core/gameCatalog';
import { SPRING_UI } from './core/springs';
import {
  IconBook,
  IconMoon,
  IconTrophy, IconVault, IconDeck, IconChevronLeft, IconLayers,
  IconSun,
  IconVolumeOff,
  IconVolumeOn,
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

const GameRouter: React.FC<{ game: GameSpec; onOpenWallet: () => void }> = ({ game, onOpenWallet }) => {
  if (game.category === 'russian') return <RussianClassicsGames gameId={game.id} onOpenWallet={onOpenWallet} />;
  if (game.category === 'casino') return <CasinoAndPokerGames gameId={game.id} onOpenWallet={onOpenWallet} />;
  if (game.category === 'tricks') return <TrickTakingGames gameId={game.id} onOpenWallet={onOpenWallet} />;
  if (game.category === 'solitaire') return <SolitaireGames gameId={game.id} onOpenWallet={onOpenWallet} />;
  return <SheddingAndRummyGames gameId={game.id} onOpenWallet={onOpenWallet} />;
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
  const lobby = useLobby();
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
      <header inert={dialogOpen} className="apple-toolbar salon-header" data-playing={!!activeGame}>
        <div className="topline">
          {activeGame ? (
            <div className="back-to-lobby">
              <button type="button" className="salon-link" onClick={() => { foley.tap(); setActiveGameId(null); }}>
                <IconChevronLeft size={18} /> Игры
              </button>
              <span className="font-display">{gameName(activeGame.id)}</span>
            </div>
          ) : (
            <>
              <button type="button" className="brand" onClick={() => window.scrollTo({ top: 0, behavior: effects.enabled ? 'smooth' : 'instant' })}>
                <Crest/>Carta
              </button>
              <nav className="salon-nav" aria-label="Разделы клуба">
                <button className="salon-link" aria-current="page" onClick={() => {
                  lobby.setSearch(''); lobby.setCategory('all');
                  window.scrollTo({ top: 0, behavior: effects.enabled ? 'smooth' : 'instant' });
                }}><IconLayers size={18}/>Игры</button>
                <button className="salon-link" onClick={() => { foley.tap(); setSitGoOpen(true); }}>
                  <IconTrophy size={18}/>Кубок{state.sitGo.active && <i/>}
                </button>
                <button className="salon-link" onClick={() => { foley.tap(); setVaultOpen(true); }}><IconVault size={18}/>Сейф</button>
                <button className="salon-link" onClick={() => { foley.tap(); setAtelierOpen(true); }}><IconDeck size={18}/>Колода</button>
              </nav>
            </>
          )}
          <div className="top-tools">
            {activeGame && <button className="salon-link toolbar-guide" onClick={() => { foley.tap(); setRulesGame(activeGame); }}
              aria-label="Правила игры" title="Правила игры"><IconBook size={18}/><span>Правила</span></button>}
            <div className="account">
              <button type="button" onClick={cycleAccountMode} disabled={!!activeGame}
                title={activeGame ? 'Сменить счёт можно в меню игр' : 'Переключить счёт'}
                aria-label={activeGame ? 'Текущий счёт' : 'Переключить счёт'}>
                {state.accountMode === 'real_rub' ? '₽' : state.accountMode === 'real_usd' ? '$' : '◈'}
              </button>
              <button type="button" title="Открыть кошелёк" onClick={() => { foley.tap(); setWalletOpen(true); }}>
                {Math.round(activeBalance).toLocaleString('ru-RU')}
                {!activeGame && <span>Ур. {playerLevel.level}</span>}
              </button>
            </div>

            <button
              type="button"
              className="apple-btn"
              onClick={cycleTheme}
              style={{ width: 32, height: 32, padding: 0 }}
              aria-label="Переключить тему"
              title="Переключить тему"
            >
              {state.theme === 'ivory' ? <IconSun size={18} color="var(--fg-secondary)" /> : <IconMoon size={18} color="var(--fg-secondary)" />}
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
                aria-expanded={audioMenuOpen}
                aria-label="Звук и атмосфера клуба"
                title="Звук, атмосфера и анимация"
              >
                {state.soundEnabled ? <IconVolumeOn size={18} color={state.ambientMode !== 'off' ? '#C89F53' : 'var(--fg-secondary)'} /> : <IconVolumeOff size={18} color="var(--fg-secondary)" />}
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
                      width: 278,
                      padding: '1.1rem',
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

      <main inert={dialogOpen} className={activeGame ? 'table-main' : 'lobby-main'}>
        {/* A table can be dealing or sweeping cards when the player leaves.
            Unmount it immediately so nested layout animations never hold up navigation. */}
        {activeGame ? (
          <motion.section
            key={activeGame.id}
            className="game-scene"
            initial={effects.enabled ? { opacity: 0, y: 12, scale: 0.975 } : false}
            animate={{ opacity: 1, y: 0, scale: 1 }}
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
          <SalonLobby key="lobby" lobby={lobby} onPlay={openGame} onRules={setRulesGame}/>
        )}
      </main>

      <CartaWalletModal accountLocked={!!activeGame} open={walletOpen} onClose={() => setWalletOpen(false)} />
      <DeckAtelierModal open={atelierOpen} onClose={() => setAtelierOpen(false)} />
      <VaultMarketModal open={vaultOpen} onClose={() => setVaultOpen(false)} />
      <SitGoTournamentModal open={sitGoOpen} onClose={() => setSitGoOpen(false)} />

      <AnimatePresence>
        {rulesGame && <GameGuide game={rulesGame} onClose={() => setRulesGame(null)} />}
      </AnimatePresence>
    </div>
  );
};

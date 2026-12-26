import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CARD_BACKS,
  Card,
  Rank,
  SUITS,
  Suit,
  TABLE_FELTS,
} from '../../core/cards';
import { useEconomy } from '../../core/economy';
import { SPRING_SHEET } from '../../core/springs';
import { foley } from '../../core/audio';
import { PlayingCard } from '../cards/PlayingCard';
import { IconClose, SuitPip } from '../icons/Icons';

const SHOWCASE_RANKS: { rank: Rank; label: string }[] = [
  { rank: 14, label: 'Т' },
  { rank: 13, label: 'К' },
  { rank: 12, label: 'Д' },
  { rank: 11, label: 'В' },
  { rank: 10, label: '10' },
  { rank: 9, label: '9' },
  { rank: 8, label: '8' },
  { rank: 7, label: '7' },
  { rank: 6, label: '6' },
];

/**
 * Stitch Screen 2 (`carta_2`): Carta • Ателье Колоды и Рубашек
 */
export const DeckAtelierModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const {
    state,
    setIndexLocale,
    setFourColorDeck,
    buyOrEquipBack,
    buyOrEquipFelt,
  } = useEconomy();

  const [inspectSuit, setInspectSuit] = useState<Suit>('spades');
  const [inspectRank, setInspectRank] = useState<Rank>(13); // Король Пик как на референсе Stitch
  const [flippedBack, setFlippedBack] = useState(false);
  const [rot, setRot] = useState({ x: 4, y: -8 });
  const [notice, setNotice] = useState<string | null>(null);

  const previewCard: Card = {
    id: `atelier-${inspectSuit}-${inspectRank}`,
    suit: inspectSuit,
    rank: inspectRank,
  };

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 2400);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'var(--material-scrim)',
            backdropFilter: 'blur(12px)',
            zIndex: 200,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.25rem',
          }}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Carta • Ателье Колоды и Рубашек"
            initial={{ opacity: 0, y: 30, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98, transition: { duration: 0.16 } }}
            transition={SPRING_SHEET}
            onClick={(e) => e.stopPropagation()}
            className="apple-sheet"
            tabIndex={-1}
            style={{
              width: '100%',
              maxWidth: 1080,
              maxHeight: '92vh',
              borderRadius: 28,
              padding: '1.6rem 1.85rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.35rem',
              overflowY: 'auto',
            }}
          >
            {/* Stitch Header */}
            <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                <SuitPip suit="spades" size={19} colorOverride="#C8232C" />
                <h2 className="font-display" style={{ margin: 0, fontSize: '1.25rem', fontWeight: 600, letterSpacing: '-0.01em' }}>
                  Carta • Ателье Колоды и Рубашек
                </h2>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                <div
                  className="font-mono tabular"
                  style={{
                    padding: '0.32rem 0.85rem',
                    borderRadius: 9999,
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-subtle)',
                    color: '#C89F53',
                    fontSize: '0.82rem',
                  }}
                >
                  {state.chips.toLocaleString('ru-RU')} ◈
                </div>

                <button type="button" className="apple-btn" onClick={onClose} style={{ padding: '0.34rem 0.85rem', color: 'var(--fg-secondary)' }}>
                  <IconClose size={14} />
                  <span>В лобби</span>
                </button>
              </div>
            </header>

            {notice && (
              <div
                style={{
                  padding: '0.5rem 0.95rem',
                  borderRadius: 12,
                  background: 'var(--accent-brass-soft)',
                  border: '1px solid var(--accent-brass)',
                  fontSize: '0.82rem',
                }}
              >
                {notice}
              </div>
            )}

            {/* 12-Column Split: Left 5 Cols Spotlight Stage / Right 7 Cols Configurator */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
                gap: '1.5rem',
                alignItems: 'stretch',
              }}
            >
              {/* LEFT: Dramatic Dark-Emerald Felt Spotlight Stage */}
              <section
                style={{
                  borderRadius: 22,
                  padding: '1.35rem 1.2rem',
                  backgroundColor: '#113526',
                  backgroundImage:
                    'radial-gradient(circle at 50% 46%, rgba(250, 246, 238, 0.12) 0%, rgba(17, 53, 38, 0.42) 48%, rgba(8, 22, 16, 0.88) 100%)',
                  boxShadow: 'inset 0 0 0 1px rgba(200, 159, 83, 0.24)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '1.15rem',
                  minHeight: 490,
                }}
              >
                {/* Minimal Top Segmented Pill ("Лицо | Рубашка") */}
                <div className="apple-segmented" style={{ background: 'rgba(14, 31, 24, 0.85)' }}>
                  <button
                    type="button"
                    className="apple-segment"
                    data-active={!flippedBack}
                    onClick={() => {
                      foley.cardSlide();
                      setFlippedBack(false);
                    }}
                  >
                    Лицо
                  </button>
                  <button
                    type="button"
                    className="apple-segment"
                    data-active={flippedBack}
                    onClick={() => {
                      foley.cardSlide();
                      setFlippedBack(true);
                    }}
                  >
                    Рубашка
                  </button>
                </div>

                {/* Museum-Grade Gently Tilted 3D Ivory Card */}
                <div
                  onPointerMove={(e) => {
                    const r = e.currentTarget.getBoundingClientRect();
                    const nx = (e.clientX - r.left) / r.width - 0.5;
                    const ny = (e.clientY - r.top) / r.height - 0.5;
                    setRot({ x: -ny * 20, y: nx * 24 });
                  }}
                  onPointerLeave={() => setRot({ x: 4, y: -8 })}
                  onClick={() => {
                    foley.cardSlide();
                    setFlippedBack((f) => !f);
                  }}
                  style={{
                    perspective: 900,
                    cursor: 'pointer',
                  }}
                >
                  <div
                    style={{
                      transform: `rotateX(${rot.x}deg) rotateY(${rot.y}deg) rotate(-1.5deg)`,
                      transition: 'transform 200ms cubic-bezier(0.2, 0, 0, 1)',
                      filter: 'drop-shadow(18px 28px 34px rgba(4, 10, 7, 0.75))',
                    }}
                  >
                    <PlayingCard
                      card={previewCard}
                      faceUp={!flippedBack}
                      backId={state.equippedBack}
                      locale={state.indexLocale}
                      fourColor={state.fourColorDeck}
                      dealFrom="none"
                      size="xl"
                    />
                  </div>
                </div>

                {/* Bottom Suit & Rank Selector Pills */}
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: '0.6rem' }}>
                  {/* 4 Circular Ivory Suit Pills */}
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      padding: 4,
                      borderRadius: 9999,
                      background: 'rgba(14, 31, 24, 0.82)',
                      border: '1px solid #27332D',
                    }}
                  >
                    {SUITS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => {
                          foley.tap();
                          setFlippedBack(false);
                          setInspectSuit(s);
                        }}
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: 9999,
                          background: '#FAF6EE',
                          border: inspectSuit === s ? '2px solid #C89F53' : '1px solid transparent',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <SuitPip suit={s} size={14} fourColor={state.fourColorDeck} />
                      </button>
                    ))}
                  </div>

                  {/* Rank Capsule */}
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 2,
                      padding: 4,
                      borderRadius: 9999,
                      background: 'rgba(14, 31, 24, 0.82)',
                      border: '1px solid #27332D',
                    }}
                  >
                    {SHOWCASE_RANKS.map(({ rank, label }) => {
                      const active = inspectRank === rank;
                      return (
                        <button
                          key={rank}
                          type="button"
                          onClick={() => {
                            foley.tap();
                            setFlippedBack(false);
                            setInspectRank(rank);
                          }}
                          style={{
                            padding: '0.22rem 0.5rem',
                            borderRadius: 9999,
                            border: active ? '1px solid rgba(200, 159, 83, 0.55)' : '1px solid transparent',
                            background: active ? '#13261E' : 'transparent',
                            color: active ? '#C89F53' : '#A1AEA6',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>

              {/* RIGHT: Deck Controls, 4x2 Card Backs Gallery & 4 Felt Swatches */}
              <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '1.1rem' }}>
                {/* Top Controls Row */}
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.65rem' }}>
                  <div className="apple-segmented">
                    <button
                      type="button"
                      className="apple-segment"
                      data-active={state.indexLocale === 'intl'}
                      onClick={() => setIndexLocale('intl')}
                      style={{ fontSize: '0.76rem' }}
                    >
                      Оригинал гравюры J Q K A
                    </button>
                    <button
                      type="button"
                      className="apple-segment"
                      data-active={state.indexLocale === 'ru'}
                      onClick={() => setIndexLocale('ru')}
                      style={{ fontSize: '0.76rem' }}
                    >
                      Русские В Д К Т
                    </button>
                  </div>

                  <div className="apple-segmented">
                    <button
                      type="button"
                      className="apple-segment"
                      data-active={!state.fourColorDeck}
                      onClick={() => setFourColorDeck(false)}
                      style={{ fontSize: '0.76rem' }}
                    >
                      2 цвета
                    </button>
                    <button
                      type="button"
                      className="apple-segment"
                      data-active={state.fourColorDeck}
                      onClick={() => setFourColorDeck(true)}
                      style={{ fontSize: '0.76rem' }}
                    >
                      4 цвета
                    </button>
                  </div>
                </div>

                {/* 4x2 Luxury Card Backs Gallery */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                    gap: '0.75rem',
                  }}
                >
                  {CARD_BACKS.map((back) => {
                    const owned = state.ownedBacks.includes(back.id);
                    const active = state.equippedBack === back.id;
                    return (
                      <button
                        key={back.id}
                        type="button"
                        onClick={() => {
                          const res = buyOrEquipBack(back.id);
                          if (res.ok) {
                            setFlippedBack(true);
                            flash(`Активна рубашка «${back.name}»`);
                          } else if (res.reason) {
                            flash(res.reason);
                          }
                        }}
                        style={{
                          padding: '0.75rem 0.55rem 0.65rem',
                          borderRadius: 18,
                          background: 'rgba(19, 38, 30, 0.55)',
                          border: active ? '1.5px solid #C89F53' : '1px solid var(--border-subtle)',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: '0.45rem',
                          color: 'var(--fg-primary)',
                          transition: 'border-color 140ms ease, transform 100ms ease',
                        }}
                      >
                        <div
                          style={{
                            width: 68,
                            height: 95,
                            borderRadius: 6,
                            overflow: 'hidden',
                            boxShadow: '0 8px 18px rgba(0,0,0,0.45)',
                            border: '1px solid rgba(250,246,238,0.2)',
                          }}
                        >
                          <img
                            src={`./cards/backs/${back.id}.png`}
                            alt={back.name}
                            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                          />
                        </div>
                        <div style={{ fontSize: '0.75rem', fontWeight: 600, textAlign: 'center', lineHeight: 1.2 }}>
                          {back.name}
                        </div>
                        {active ? (
                          <span
                            style={{
                              padding: '2px 9px',
                              borderRadius: 9999,
                              background: '#2E7D5B',
                              color: '#FAF6EE',
                              fontSize: '0.68rem',
                              fontWeight: 600,
                            }}
                          >
                            Активна
                          </span>
                        ) : (
                          <span className="font-mono tabular" style={{ fontSize: '0.7rem', color: owned ? 'var(--fg-secondary)' : '#C89F53' }}>
                            {owned ? 'Выбрать' : `${back.priceChips.toLocaleString('ru-RU')} ◈`}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Bottom Table Felt Swatches Bar */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0.7rem 1rem',
                    borderRadius: 16,
                    background: 'rgba(19, 38, 30, 0.45)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <span className="type-caption" style={{ color: 'var(--fg-secondary)' }}>
                    Сукно стола
                  </span>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                    {TABLE_FELTS.map((felt) => {
                      const active = state.equippedFelt === felt.id;
                      return (
                        <button
                          key={felt.id}
                          type="button"
                          title={`${felt.name}${state.ownedFelts.includes(felt.id) ? '' : ` (${felt.priceChips} ◈)`}`}
                          onClick={() => {
                            const res = buyOrEquipFelt(felt.id);
                            if (res.ok) flash(`Сукно: ${felt.name}`);
                            else if (res.reason) flash(res.reason);
                          }}
                          style={{
                            width: 28,
                            height: 28,
                            borderRadius: 9999,
                            background: felt.swatch,
                            border: active ? '2px solid #C89F53' : '1px solid rgba(250,246,238,0.22)',
                            boxShadow: active ? '0 0 0 2px rgba(200,159,83,0.25)' : 'none',
                            cursor: 'pointer',
                          }}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

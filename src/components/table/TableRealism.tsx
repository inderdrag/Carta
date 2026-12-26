import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Card, CardBackId, IndexLocale } from '../../core/cards';
import { foley } from '../../core/audio';
import { CardSize, PlayingCard, getScaledCardDims, useCardViewportScale } from '../cards/PlayingCard';

/* ==========================================================================
   1. Physical Paulson Clay Chip Stacks with Flying Spring Physics
   Breaks any amount into authentic 5000 / 1000 / 500 / 100 clay chips!
   ========================================================================== */

type ChipDenom = 5000 | 1000 | 500 | 100;

export function decomposeAmountToChips(amount: number, maxChips = 9): ChipDenom[] {
  const safe = Math.max(0, Math.round(amount));
  if (safe <= 0) return [];
  const res: ChipDenom[] = [];
  let rem = safe;
  const denoms: ChipDenom[] = [5000, 1000, 500, 100];
  for (const d of denoms) {
    while (rem >= d && res.length < maxChips) {
      res.push(d);
      rem -= d;
    }
  }
  if (res.length === 0) res.push(100);
  return res;
}

export const ClayChipStack: React.FC<{
  amount: number;
  chipSize?: number;
  maxColumns?: number;
  flyFrom?: 'bottom' | 'top' | 'left' | 'right' | 'none';
  sweepTo?: 'player' | 'opponent' | null;
  animateKey?: string | number;
  label?: string;
}> = ({
  amount,
  chipSize = 34,
  maxColumns = 3,
  flyFrom = 'bottom',
  sweepTo = null,
  animateKey,
  label,
}) => {
  const columns = useMemo(() => {
    const chips = decomposeAmountToChips(amount, maxColumns * 4);
    const cols: ChipDenom[][] = [];
    for (const c of chips) {
      const existing = cols.find((col) => col[0] === c && col.length < 5);
      if (existing) existing.push(c);
      else if (cols.length < maxColumns) cols.push([c]);
      else cols[cols.length - 1].push(c);
    }
    return cols;
  }, [amount, maxColumns]);

  if (amount <= 0) return null;

  const initialPos =
    flyFrom === 'none'
      ? false
      : flyFrom === 'bottom'
        ? { opacity: 0, y: 46, scale: 0.78 }
        : flyFrom === 'top'
          ? { opacity: 0, y: -46, scale: 0.78 }
          : flyFrom === 'left'
            ? { opacity: 0, x: -56, scale: 0.78 }
            : { opacity: 0, x: 56, scale: 0.78 };

  const sweepTarget =
    sweepTo === 'player'
      ? { opacity: 0.12, y: 120, scale: 0.84 }
      : sweepTo === 'opponent'
        ? { opacity: 0.12, y: -120, scale: 0.84 }
        : { opacity: 1, x: 0, y: 0, scale: 1 };

  return (
    <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
      <motion.div
        key={animateKey ?? `chips-${Math.round(amount / 50)}`}
        initial={initialPos}
        animate={sweepTarget}
        transition={{ type: 'spring', stiffness: sweepTo ? 220 : 360, damping: sweepTo ? 26 : 26 }}
        style={{
          display: 'inline-flex',
          alignItems: 'flex-end',
          gap: Math.round(chipSize * 0.14),
          minHeight: chipSize + 14,
        }}
      >
        {columns.map((col, colIdx) => (
          <div
            key={colIdx}
            style={{
              position: 'relative',
              width: chipSize,
              height: chipSize + (col.length - 1) * 4,
            }}
          >
            {col.map((denom, i) => (
              <motion.img
                key={`${colIdx}-${i}`}
                src={`./v3/chips/chip-${denom}.png`}
                alt={`${denom}`}
                draggable={false}
                initial={flyFrom === 'none' ? false : { y: -24 - i * 2, x: (colIdx % 2 ? -1 : 1) * 9, rotate: -25, opacity: 0 }}
                animate={{ y: 0, x: 0, rotate: 0, opacity: 1 }}
                transition={{ delay: (i + colIdx) * 0.038, type: 'spring', stiffness: 510, damping: 21, mass: 0.65 }}
                style={{
                  position: 'absolute',
                  left: 0,
                  bottom: i * 4,
                  width: chipSize,
                  height: chipSize,
                  objectFit: 'contain',
                  filter:
                    i === 0
                      ? 'drop-shadow(0 5px 7px rgba(2, 8, 5, 0.75))'
                      : 'drop-shadow(0 2px 3px rgba(2, 8, 5, 0.55))',
                  pointerEvents: 'none',
                }}
              />
            ))}
          </div>
        ))}
      </motion.div>

      {label && (
        <span
          className="font-mono tabular"
          style={{
            padding: '2px 10px',
            borderRadius: 9999,
            background: 'rgba(12, 24, 19, 0.82)',
            border: '1px solid rgba(200, 159, 83, 0.35)',
            fontSize: '0.76rem',
            color: '#FAF6EE',
            whiteSpace: 'nowrap',
          }}
        >
          {label}
        </span>
      )}
    </div>
  );
};

/* ==========================================================================
   2. Brushed Brass Poker Markers (D, SB, BB, ALL-IN)
   ========================================================================== */

export const PokerMarker: React.FC<{
  kind: 'd' | 'sb' | 'bb' | 'allin';
  size?: number;
  layoutId?: string;
}> = ({ kind, size = 28, layoutId }) => {
  const isPlaque = kind === 'allin';
  return (
    <motion.img
      layout={Boolean(layoutId)}
      layoutId={layoutId}
      transition={{ type: 'spring', stiffness: 320, damping: 28 }}
      src={`./v3/markers/marker-${kind}.png`}
      alt={kind.toUpperCase()}
      draggable={false}
      className="brass-glint"
      style={{
        width: isPlaque ? Math.round(size * 1.65) : size,
        height: size,
        objectFit: 'contain',
        display: 'block',
        pointerEvents: 'none',
        flexShrink: 0,
      }}
    />
  );
};

/* ==========================================================================
   3. Volumetric 3D Deck Stack (Physical Card Thickness + Riffle Shuffle)
   ========================================================================== */

export const VolumetricDeck: React.FC<{
  count: number;
  maxCount?: number;
  topCard: Card;
  backId: CardBackId;
  size?: CardSize;
  playable?: boolean;
  onClick?: () => void;
  shuffleKey?: number;
  showCountBadge?: boolean;
}> = ({
  count,
  maxCount = 36,
  topCard,
  backId,
  size = 'sm',
  playable = false,
  onClick,
  shuffleKey = 0,
  showCountBadge = true,
}) => {
  const layers = Math.max(1, Math.min(7, Math.ceil((count / Math.max(1, maxCount)) * 7)));

  return (
    <motion.div
      key={shuffleKey}
      initial={shuffleKey > 0 ? { rotate: -4, scale: 0.96 } : false}
      animate={{ rotate: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 340, damping: 22 }}
      style={{ position: 'relative', display: 'inline-flex', paddingBottom: layers * 1.8, paddingRight: layers * 1.4 }}
    >
      {/* Physical paper-edge thickness layers beneath the top card */}
      {Array.from({ length: layers - 1 }).map((_, idx) => {
        const depth = layers - 1 - idx;
        return (
          <div
            key={idx}
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              bottom: (layers - 1 - depth) * 1.8,
              right: (layers - 1 - depth) * 1.4,
              top: depth * 1.8,
              left: depth * 1.4,
              borderRadius: size === 'sm' ? 9 : 11,
              background: idx % 2 === 0 ? '#EAE2D2' : '#D9CFBC',
              border: '1px solid rgba(22, 23, 26, 0.35)',
              boxShadow: depth === layers - 1 ? '0 10px 22px rgba(2, 8, 5, 0.65)' : undefined,
              pointerEvents: 'none',
            }}
          />
        );
      })}

      <div style={{ position: 'relative', zIndex: 4 }}>
        <PlayingCard
          card={topCard}
          faceUp={false}
          backId={backId}
          size={size}
          dealFrom="none"
          playable={playable}
          onClick={onClick}
        />
        {showCountBadge && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              pointerEvents: 'none',
            }}
          >
            <span
              className="font-mono tabular"
              style={{
                padding: '2px 9px',
                borderRadius: 9999,
                background: 'rgba(14, 31, 24, 0.92)',
                border: '1px solid rgba(200, 159, 83, 0.5)',
                color: '#FAF6EE',
                fontSize: '0.76rem',
                boxShadow: '0 4px 10px rgba(0,0,0,0.45)',
              }}
            >
              {count}
            </span>
          </div>
        )}
      </div>
    </motion.div>
  );
};

/* ==========================================================================
   4. Photorealistic Cameo Opponent Avatar + Laconic Live Reaction Bubble
   ========================================================================== */

const AVATAR_BY_NAME: Record<string, string> = {
  'Граф Орлов': './v3/avatars/orlov.png',
  'Княгиня Вера': './v3/avatars/vera.png',
  Виктор: './v3/avatars/victor.png',
  Елена: './v3/avatars/elena.png',
  Марк: './v3/avatars/mark.png',
  Барон: './v3/avatars/baron.png',
  София: './v3/avatars/sofia.png',
  Вы: './v3/avatars/player.png',
};

export function getAvatarForName(name: string): string {
  return AVATAR_BY_NAME[name] ?? './v3/avatars/orlov.png';
}

export const OpponentAvatar: React.FC<{
  name: string;
  size?: number;
  active?: boolean;
  thinking?: boolean;
  reaction?: string | null;
}> = ({ name, size = 40, active = false, thinking = false, reaction = null }) => {
  return (
    <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
      <div
        style={{
          width: size,
          height: size,
          borderRadius: 9999,
          padding: 1.5,
          background: active ? 'linear-gradient(135deg, #E5C375, #9F7932)' : 'rgba(200, 159, 83, 0.35)',
          boxShadow: active ? '0 0 14px rgba(200, 159, 83, 0.45)' : '0 4px 12px rgba(0, 0, 0, 0.5)',
        }}
      >
        <img
          src={getAvatarForName(name)}
          alt={name}
          draggable={false}
          style={{
            width: '100%',
            height: '100%',
            borderRadius: 9999,
            objectFit: 'cover',
            display: 'block',
          }}
        />
      </div>

      {/* Subtle thinking pulse dot */}
      {thinking && (
        <motion.span
          animate={{ opacity: [0.35, 1, 0.35], scale: [0.85, 1.15, 0.85] }}
          transition={{ duration: 1.1, repeat: Infinity }}
          style={{
            position: 'absolute',
            bottom: -1,
            right: -1,
            width: 10,
            height: 10,
            borderRadius: 9999,
            background: '#C89F53',
            border: '2px solid #0E1F18',
          }}
        />
      )}

      {/* Laconic live speech reaction pill */}
      <AnimatePresence>
        {reaction && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.94 }}
            transition={{ duration: 0.18 }}
            style={{
              position: 'absolute',
              bottom: 'calc(100% + 6px)',
              left: '50%',
              transform: 'translateX(-50%)',
              padding: '3px 10px',
              borderRadius: 9999,
              background: 'rgba(14, 31, 24, 0.95)',
              border: '1px solid rgba(200, 159, 83, 0.55)',
              color: '#FAF6EE',
              fontSize: '0.72rem',
              fontWeight: 500,
              whiteSpace: 'nowrap',
              boxShadow: '0 8px 20px rgba(0, 0, 0, 0.55)',
              zIndex: 60,
              pointerEvents: 'none',
            }}
          >
            «{reaction}»
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

/* ==========================================================================
   5. Physical Messy Discard Pile ("Бито" / Last Trick) with Click-to-Peek
   ========================================================================== */

export const PhysicalDiscardPile: React.FC<{
  totalCount: number;
  lastCards: Card[];
  backId: CardBackId;
  locale?: IndexLocale;
  fourColor?: boolean;
  label?: string;
}> = ({ totalCount, lastCards, backId, locale = 'intl', fourColor = false, label = 'Бито' }) => {
  const [peeking, setPeeking] = useState(false);

  if (totalCount <= 0) return null;

  const visibleStack = Math.min(5, Math.max(1, Math.ceil(totalCount / 2)));
  const angles = [-8, 5, -3, 7, -4];

  const handlePeek = () => {
    if (lastCards.length === 0) return;
    foley.cardSlide();
    setPeeking(true);
    window.setTimeout(() => setPeeking(false), 2600);
  };

  return (
    <div style={{ position: 'relative', display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}>
      <button
        type="button"
        onClick={handlePeek}
        title="Нажмите, чтобы подсмотреть последние карты"
        style={{
          position: 'relative',
          width: 68,
          height: 92,
          border: 'none',
          background: 'transparent',
          padding: 0,
          cursor: lastCards.length > 0 ? 'pointer' : 'default',
        }}
      >
        {Array.from({ length: visibleStack }).map((_, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, x: -70, y: 18, rotate: -18 }}
            animate={{ opacity: 1, x: (i % 2 === 0 ? -1 : 1) * i * 1.4, y: -i * 1.2, rotate: angles[i % angles.length] }}
            transition={{ type: 'spring', stiffness: 280, damping: 24 }}
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <PlayingCard
              card={{ id: `disc-${i}`, suit: 'spades', rank: 14 }}
              faceUp={false}
              backId={backId}
              size="xs"
              dealFrom="none"
            />
          </motion.div>
        ))}
      </button>

      <span
        className="font-mono tabular"
        style={{
          fontSize: '0.7rem',
          color: 'rgba(250, 246, 238, 0.78)',
          padding: '1px 8px',
          borderRadius: 9999,
          background: 'rgba(12, 24, 19, 0.72)',
          border: '1px solid rgba(200, 159, 83, 0.25)',
        }}
      >
        {label}: {totalCount}
      </span>

      {/* Floating 2.6-second Last-Trick / Last-Bito Peek Popover */}
      <AnimatePresence>
        {peeking && lastCards.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.96 }}
            style={{
              position: 'absolute',
              right: 'calc(100% + 12px)',
              top: '50%',
              transform: 'translateY(-50%)',
              padding: '0.6rem 0.75rem',
              borderRadius: 14,
              background: 'rgba(12, 24, 19, 0.96)',
              border: '1px solid rgba(200, 159, 83, 0.5)',
              boxShadow: '0 18px 40px rgba(0, 0, 0, 0.72)',
              zIndex: 80,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '0.35rem',
            }}
          >
            <span style={{ fontSize: '0.68rem', color: '#C89F53', fontWeight: 600, whiteSpace: 'nowrap' }}>
              Последняя взятка
            </span>
            <div style={{ display: 'flex', alignItems: 'center' }}>
              {lastCards.slice(-4).map((c, idx) => (
                <div key={c.id + idx} style={{ marginLeft: idx === 0 ? 0 : -16 }}>
                  <PlayingCard
                    card={c}
                    faceUp
                    size="xs"
                    dealFrom="none"
                    locale={locale}
                    fourColor={fourColor}
                  />
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

/* ==========================================================================
   6. Interactive 3D Card Squeeze / Corner Peel (Hold'em & Baccarat Ritual)
   Hold & drag the corner to slowly peel back the card; click once to flip!
   ========================================================================== */

export const SqueezeCard: React.FC<{
  card: Card;
  revealed: boolean;
  onReveal: () => void;
  backId: CardBackId;
  size?: CardSize;
  locale?: IndexLocale;
  fourColor?: boolean;
  highlighted?: boolean;
  dealIndex?: number;
  dealFrom?: 'deck' | 'top' | 'bottom' | 'none';
}> = ({
  card,
  revealed,
  onReveal,
  backId,
  size = 'md',
  locale = 'intl',
  fourColor = false,
  highlighted = false,
  dealIndex = 0,
  dealFrom = 'bottom',
}) => {
  const vpScale = useCardViewportScale();
  const dims = getScaledCardDims(size, vpScale);
  const [peel, setPeel] = useState(0); // 0..1 corner bend progress
  const dragRef = useRef<{ startX: number; startY: number; moved: boolean } | null>(null);

  if (revealed) {
    return (
      <PlayingCard
        card={card}
        faceUp
        backId={backId}
        size={size}
        locale={locale}
        fourColor={fourColor}
        highlighted={highlighted}
        dealFrom="none"
      />
    );
  }

  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { startX: e.clientX, startY: e.clientY, moved: false };
    foley.cardSlide();
  };

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const dx = dragRef.current.startX - e.clientX;
    const dy = dragRef.current.startY - e.clientY;
    const dist = Math.max(0, dx * 0.65 + dy * 0.85);
    if (Math.hypot(dx, dy) > 5) dragRef.current.moved = true;
    const progress = Math.max(0, Math.min(1, dist / (dims.h * 0.68)));
    setPeel(progress);
  };

  const onUp = () => {
    if (!dragRef.current) return;
    const { moved } = dragRef.current;
    dragRef.current = null;
    if (!moved || peel >= 0.42) {
      foley.cardSnap();
      setPeel(0);
      onReveal();
    } else {
      setPeel(0);
    }
  };

  const peelPct = Math.round(peel * 100);
  // Diagonal clip polygon revealing top-left / bottom-right corner face as user peels!
  const cutX = Math.max(0, 100 - peel * 135);
  const cutY = Math.max(0, 100 - peel * 135);

  const initialMotion =
    dealFrom === 'none'
      ? false
      : dealFrom === 'top'
        ? { opacity: 0, y: -46, scale: 0.88 }
        : dealFrom === 'deck'
          ? { opacity: 0, x: 96, y: -64, scale: 0.82, rotate: -10 }
          : { opacity: 0, y: 42, scale: 0.9 };

  return (
    <motion.div
      initial={initialMotion}
      animate={{ opacity: 1, x: 0, y: 0, scale: 1, rotate: 0 }}
      transition={{
        type: 'spring',
        stiffness: 340,
        damping: 28,
        delay: Math.min(0.6, dealIndex * 0.09),
      }}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={() => {
        dragRef.current = null;
        setPeel(0);
      }}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          foley.cardSnap();
          onReveal();
        }
      }}
      title="Потяните за уголок, чтобы подсмотреть карту, или кликните чтобы открыть"
      style={{
        position: 'relative',
        width: dims.w,
        height: dims.h,
        cursor: peel > 0 ? 'grabbing' : 'grab',
        userSelect: 'none',
        touchAction: 'none',
      }}
    >
      {/* Underlying Real Card Face (gradually revealed under the peeled corner) */}
      <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        <PlayingCard
          card={card}
          faceUp
          backId={backId}
          size={size}
          locale={locale}
          fourColor={fourColor}
          dealFrom="none"
        />
      </div>

      {/* Peeling Card Back Layer that folds back along the diagonal crease */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: dims.radius,
          overflow: 'hidden',
          clipPath: `polygon(0 0, 100% 0, 100% ${cutY}%, ${cutX}% 100%, 0 100%)`,
          boxShadow: '0 8px 18px rgba(2, 8, 5, 0.55)',
          transition: dragRef.current ? 'none' : 'clip-path 220ms cubic-bezier(0.2, 0.9, 0.3, 1)',
          pointerEvents: 'none',
        }}
      >
        <img
          src={`./cards/backs/${backId}.png`}
          alt="Закрытая карта — потяните уголок"
          draggable={false}
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
        <div className="card-linen-grain" style={{ position: 'absolute', inset: 0 }} />
      </div>

      {/* Realistic Curled Corner Flap & Soft Crease Shadow */}
      {peel > 0.02 && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            right: `${Math.min(72, peel * 68)}%`,
            bottom: `${Math.min(72, peel * 68)}%`,
            width: Math.round(dims.w * (0.28 + peel * 0.45)),
            height: Math.round(dims.h * (0.22 + peel * 0.38)),
            borderRadius: 6,
            background: 'linear-gradient(135deg, rgba(250,246,238,0.95) 0%, #DCD2BE 55%, rgba(168,140,86,0.85) 100%)',
            boxShadow: '-6px -6px 18px rgba(0, 0, 0, 0.58)',
            transform: `rotate(${-6 - peel * 14}deg)`,
            pointerEvents: 'none',
            zIndex: 8,
          }}
        />
      )}

      {/* Subtle corner cue hint before first peel */}
      {peelPct === 0 && (
        <span
          style={{
            position: 'absolute',
            bottom: 6,
            right: 6,
            padding: '1px 6px',
            borderRadius: 9999,
            background: 'rgba(12, 24, 19, 0.86)',
            border: '1px solid rgba(200, 159, 83, 0.55)',
            color: '#E5C375',
            fontSize: '0.62rem',
            fontWeight: 600,
            pointerEvents: 'none',
          }}
        >
          Потяни ↗
        </span>
      )}
    </motion.div>
  );
};

import React, { useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Card, CardBackId } from '../../core/cards';
import { CardSize, PlayingCard } from '../cards/PlayingCard';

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
  animateKey?: string | number;
  label?: string;
}> = ({
  amount,
  chipSize = 34,
  maxColumns = 3,
  flyFrom = 'bottom',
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

  return (
    <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
      <motion.div
        key={animateKey ?? `chips-${Math.round(amount / 50)}`}
        initial={initialPos}
        animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 360, damping: 26 }}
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
                initial={flyFrom === 'none' ? false : { y: -12, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: i * 0.035, type: 'spring', stiffness: 420, damping: 28 }}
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
      style={{
        width: isPlaque ? Math.round(size * 1.65) : size,
        height: size,
        objectFit: 'contain',
        display: 'block',
        filter: 'drop-shadow(0 4px 8px rgba(2, 8, 5, 0.72))',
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

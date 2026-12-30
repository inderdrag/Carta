import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Card,
  Rank,
  SUITS,
  SUIT_NAMES_RU,
  Suit,
  createDeck,
  getCardFullNameRu,
  getRankNameRu,
  isRedSuit,
  shuffleCards,
} from '../core/cards';
import { AccountMode, formatMoney, useEconomy } from '../core/economy';
import { foley } from '../core/audio';
import { GAMES_CATALOG, GameId, GameTableProps } from '../core/gameCatalog';
import { CardSize, PlayingCard, getScaledCardDims, useCardViewportScale } from '../components/cards/PlayingCard';
import { TableStakeBar } from '../components/wallet/TableStakeBar';
import {
  IconArrowUpRight,
  IconAtelier,
  IconBook,
  IconCheck,
  IconCrown,
  IconDeck,
  IconLayers,
  IconRefresh,
  IconTrophy,
  IconUndo,
  SuitPip,
} from '../components/icons/Icons';

/* ==========================================================================
   Solitaire Core Domain Helpers (Ace rank === 14 -> Solitaire value === 1)
   ========================================================================== */

/**
 * Critical mapping: in core/cards.ts Ace has rank === 14.
 * In all 4 solitaire games Ace is value 1, 2..10 = 2..10, J = 11, Q = 12, K = 13.
 */
function solVal(rank: Rank): number {
  return rank === 14 ? 1 : rank;
}

function solRankByValue(val: number): Rank {
  return (val === 1 ? 14 : val) as Rank;
}

function formatTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function getChipsForMode(mode: AccountMode): number[] {
  if (mode === 'real_rub') return [100, 500, 1000, 5000];
  if (mode === 'real_usd') return [10, 25, 50, 100];
  return [25, 100, 500, 1000];
}

function roundPayout(amount: number, mode: AccountMode): number {
  return mode === 'real_usd' ? Math.round(amount * 100) / 100 : Math.round(amount);
}

interface ActiveWager {
  amount: number;
  mode: AccountMode;
}

interface MilestoneTier {
  threshold: number;
  multiplier: number;
  label: string;
}

function getActiveMilestone(progress: number, milestones: MilestoneTier[]): MilestoneTier | null {
  let active: MilestoneTier | null = null;
  for (const m of milestones) {
    if (progress >= m.threshold) active = m;
  }
  return active;
}

function useContainerWidth(defaultWidth = 960): [React.RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState<number>(defaultWidth);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      if (el.clientWidth > 0) setWidth(el.clientWidth);
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => measure());
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  return [ref, width];
}

function useCtrlZUndo(onUndo: () => void, enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const handler = (e: KeyboardEvent) => {
      if (document.querySelector('[aria-modal="true"]')) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.code === 'KeyZ') {
        e.preventDefault();
        onUndo();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onUndo, enabled]);
}

function getStackMarginTop(prevFaceUp: boolean, colLength: number, size: CardSize, scale = 1): number {
  const h = getScaledCardDims(size, scale).h;
  if (size === 'xs') {
    if (!prevFaceUp) {
      const visible = Math.round((colLength > 16 ? 8 : 11) * scale);
      return -(h - visible);
    }
    const visible = Math.round((colLength > 17 ? 20 : colLength > 13 ? 23 : 26) * scale);
    return -(h - visible);
  }
  if (size === 'sm') {
    if (!prevFaceUp) {
      const visible = Math.round((colLength > 16 ? 10 : 13) * scale);
      return -(h - visible);
    }
    const visible = Math.round((colLength > 17 ? 24 : colLength > 13 ? 27 : 31) * scale);
    return -(h - visible);
  }
  if (size === 'md') {
    if (!prevFaceUp) {
      const visible = Math.round((colLength > 16 ? 11 : 15) * scale);
      return -(h - visible);
    }
    const visible = Math.round((colLength > 16 ? 28 : colLength > 12 ? 33 : 39) * scale);
    return -(h - visible);
  }
  // size === 'lg'
  if (!prevFaceUp) {
    const visible = Math.round((colLength > 16 ? 12 : 16) * scale);
    return -(h - visible);
  }
  const visible = Math.round((colLength > 16 ? 33 : colLength > 12 ? 39 : 46) * scale);
  return -(h - visible);
}

/* ==========================================================================
   Shared Salon Slot, Progress & Victory Components
   ========================================================================== */

const BaizeSlot: React.FC<{
  size: CardSize;
  activeTarget?: boolean;
  label?: string;
  suit?: Suit;
  fourColor?: boolean;
  onClick?: () => void;
  children?: React.ReactNode;
}> = ({ size, activeTarget = false, label, suit, fourColor = false, onClick, children }) => {
  const vpScale = useCardViewportScale();
  const dims = getScaledCardDims(size, vpScale);
  return (
    <div
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={(e) => {
        if (onClick && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onClick();
        }
      }}
      style={{
        position: 'relative',
        width: dims.w,
        height: dims.h,
        borderRadius: dims.radius,
        border: activeTarget
          ? '1.5px solid rgba(200, 159, 83, 0.92)'
          : '1px dashed rgba(200, 159, 83, 0.45)',
        background: activeTarget
          ? 'radial-gradient(circle at 50% 50%, rgba(200, 159, 83, 0.22) 0%, rgba(12, 24, 19, 0.42) 100%)'
          : 'rgba(12, 24, 19, 0.24)',
        boxShadow: activeTarget ? '0 0 16px rgba(200, 159, 83, 0.24)' : 'inset 0 1px 4px rgba(0,0,0,0.22)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 4,
        cursor: onClick ? 'pointer' : 'default',
        transition: 'border-color 140ms ease, background 140ms ease, box-shadow 140ms ease',
        userSelect: 'none',
        flexShrink: 0,
      }}
    >
      {suit && (
        <div style={{ opacity: activeTarget ? 0.95 : 0.62 }}>
          <SuitPip
            suit={suit}
            size={size === 'xs' ? 18 : 24}
            fourColor={fourColor}
            colorOverride={
              fourColor
                ? suit === 'hearts'
                  ? '#E55B64'
                  : suit === 'diamonds'
                    ? '#6CA8F2'
                    : suit === 'clubs'
                      ? '#5CD699'
                      : '#C89F53'
                : '#C89F53'
            }
            ornate
          />
        </div>
      )}
      {label && (
        <span
          style={{
            fontSize: size === 'xs' ? '0.62rem' : '0.68rem',
            fontWeight: 700,
            letterSpacing: '0.06em',
            color: activeTarget ? '#F3D592' : 'rgba(250, 246, 238, 0.68)',
            textTransform: 'uppercase',
          }}
        >
          {label}
        </span>
      )}
      {children}
    </div>
  );
};

const SalonHudFrame: React.FC<{
  gameId: GameId;
  stake: number;
  onChangeStake: (next: number) => void;
  onOpenWallet: () => void;
  activeWager: ActiveWager | null;
  settled: boolean;
  isWon: boolean;
  winPayoutAmount: number | null;
  victoryMultiplier: number;
  progressCurrent: number;
  progressTotal: number;
  progressUnitLabel: string;
  milestones: MilestoneTier[];
  moves: number;
  elapsedSec: number;
  canUndo: boolean;
  canAutoComplete?: boolean;
  autoCompleting?: boolean;
  statusText: string;
  onActivateCurrentStake: () => void;
  onCashoutMilestone: () => void;
  onNewDeal: () => void;
  onUndo: () => void;
  onSmartMove?: () => void;
  onAutoComplete?: () => void;
  modeControls?: React.ReactNode;
  children: React.ReactNode;
}> = ({
  gameId,
  stake,
  onChangeStake,
  onOpenWallet,
  activeWager,
  settled,
  isWon,
  winPayoutAmount,
  victoryMultiplier,
  progressCurrent,
  progressTotal,
  progressUnitLabel,
  milestones,
  moves,
  elapsedSec,
  canUndo,
  canAutoComplete = false,
  autoCompleting = false,
  statusText,
  onActivateCurrentStake,
  onCashoutMilestone,
  onNewDeal,
  onUndo,
  onSmartMove,
  onAutoComplete,
  modeControls,
  children,
}) => {
  const { state } = useEconomy();
  const [showRules, setShowRules] = useState(false);

  const spec = useMemo(() => GAMES_CATALOG.find((g) => g.id === gameId), [gameId]);
  const modeChips = useMemo(() => getChipsForMode(state.accountMode), [state.accountMode]);

  useEffect(() => {
    if (!activeWager || settled) {
      if (!modeChips.includes(stake)) {
        onChangeStake(modeChips[1] ?? modeChips[0]);
      }
    }
  }, [state.accountMode, modeChips, stake, activeWager, settled, onChangeStake]);

  const effectiveMode = activeWager ? activeWager.mode : state.accountMode;
  const baseWagerAmount = activeWager ? activeWager.amount : stake;
  const maxPrize = roundPayout(baseWagerAmount * victoryMultiplier, effectiveMode);
  const reachedMilestone = getActiveMilestone(progressCurrent, milestones);
  const milestonePayout =
    activeWager && reachedMilestone
      ? roundPayout(activeWager.amount * reachedMilestone.multiplier, activeWager.mode)
      : 0;

  const pct = Math.min(100, Math.round((progressCurrent / Math.max(1, progressTotal)) * 100));

  return (
    <div className="solitaire-room" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', width: '100%' }}>
      {/* Prize Stake Bar */}
      <TableStakeBar
        stake={stake}
        onChangeStake={onChangeStake}
        locked={Boolean(activeWager && !settled)}
        potLabel={activeWager && !settled ? `Приз при сборе (×${victoryMultiplier})` : `Потенциал сбора (×${victoryMultiplier})`}
        potAmount={maxPrize}
        onOpenWallet={onOpenWallet}
        chips={modeChips}
      />

      <div className="solitaire-tools"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.65rem',
          padding: '0.45rem 0.95rem',
          borderRadius: 999,
          background: '#0E1F18',
          border: '1px solid #27332D',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          {modeControls}

          {!activeWager && moves === 0 && !settled && (
            <button
              type="button"
              className="apple-btn"
              onClick={onActivateCurrentStake}
              style={{
                padding: '0.26rem 0.72rem',
                fontSize: '0.75rem',
                background: '#13261E',
                border: '1px solid #27332D',
                color: '#A1AEA6',
              }}
            >
              На ставку {formatMoney(stake, state.accountMode)}
            </button>
          )}

          {activeWager && !settled && !isWon && reachedMilestone && milestonePayout > 0 && (
            <button
              type="button"
              className="apple-btn apple-btn-emerald"
              onClick={onCashoutMilestone}
              style={{ padding: '0.26rem 0.72rem', fontSize: '0.75rem' }}
            >
              Забрать {formatMoney(milestonePayout, activeWager.mode)}
            </button>
          )}
        </div>

        {/* Centered Monospace Stats Pill ("12/52 • Ходы: 18 • 01:24") */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            padding: '0.26rem 0.85rem',
            borderRadius: 999,
            background: 'rgba(12, 24, 19, 0.72)',
            border: '1px solid #27332D',
            fontFamily: 'var(--font-mono)',
            fontSize: '0.8rem',
            fontWeight: 500,
            color: '#FAF6EE',
          }}
          className="tabular"
        >
          {progressCurrent}/{progressTotal} • Ходы: {moves} • {formatTimer(elapsedSec)}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="apple-btn"
            disabled={!canUndo || settled || autoCompleting}
            onClick={onUndo}
            title="Отмена хода (Ctrl+Z)"
            style={{
              padding: '0.32rem 0.76rem',
              fontSize: '0.77rem',
              background: '#13261E',
              border: '1px solid #27332D',
              color: '#A1AEA6',
            }}
          >
            <IconUndo size={14} />
            <span>Отмена</span>
          </button>

          {onSmartMove && (
            <button
              type="button"
              className="apple-btn"
              disabled={settled || isWon || autoCompleting}
              onClick={onSmartMove}
              style={{
                padding: '0.32rem 0.8rem',
                fontSize: '0.77rem',
                background: '#13261E',
                border: '1px solid #5E4200',
                color: '#C89F53',
              }}
            >
              <IconArrowUpRight size={14} color="#C89F53" />
              <span>Автоход</span>
            </button>
          )}

          {canAutoComplete && onAutoComplete && (
            <button
              type="button"
              className="apple-btn apple-btn-brass"
              disabled={autoCompleting}
              onClick={onAutoComplete}
              style={{ padding: '0.32rem 0.82rem', fontSize: '0.77rem' }}
            >
              <IconAtelier size={14} />
              <span>{autoCompleting ? 'Сборка...' : 'Автосбор'}</span>
            </button>
          )}

          <button
            type="button"
            className="apple-btn"
            disabled={autoCompleting}
            onClick={onNewDeal}
            style={{
              padding: '0.32rem 0.76rem',
              fontSize: '0.77rem',
              background: '#13261E',
              border: '1px solid #27332D',
              color: '#A1AEA6',
            }}
          >
            <IconRefresh size={14} />
            <span>Новая</span>
          </button>
        </div>
      </div>

      {/* Celebratory Victory Banner */}
      {isWon && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.8rem',
            padding: '0.85rem 1.15rem',
            borderRadius: 18,
            background: 'linear-gradient(135deg, rgba(216, 177, 98, 0.26) 0%, rgba(18, 44, 31, 0.88) 100%)',
            border: '1px solid rgba(232, 198, 122, 0.65)',
            boxShadow: '0 12px 28px rgba(0, 0, 0, 0.3)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                background: 'rgba(216, 177, 98, 0.25)',
                border: '1px solid rgba(216, 177, 98, 0.55)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <IconCrown size={21} color="#F3D592" />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.96rem', color: '#FAF6EE' }}>
                Безупречный сбор пасьянса!
              </div>
              <div className="tabular" style={{ fontSize: '0.8rem', color: 'rgba(250, 246, 238, 0.82)' }}>
                {winPayoutAmount && winPayoutAmount > 0
                  ? `Выплата салона: ${formatMoney(winPayoutAmount, effectiveMode)} (×${victoryMultiplier}) • `
                  : ''}
                Ходов: {moves} • Время: {formatTimer(elapsedSec)}
              </div>
            </div>
          </div>

          <button
            type="button"
            className="apple-btn"
            onClick={onNewDeal}
            style={{
              padding: '0.45rem 1rem',
              fontSize: '0.82rem',
              fontWeight: 700,
              background: 'linear-gradient(135deg, #E6C67C 0%, #C59B45 100%)',
              color: '#121C17',
              border: 'none',
            }}
          >
            <IconRefresh size={15} color="#121C17" />
            <span>Раздать новую партию</span>
          </button>
        </div>
      )}

      {/* Main PBR Wool Baize Play Surface (syncs with all 4 VIP League Halls + 3D Walnut Frame) */}
      <div
        className="felt-arena arena-docked"
        style={{
          padding: '1.2rem 1.25rem 1.5rem',
        }}
      >
        <div style={{ position: 'relative', zIndex: 2 }}>{children}</div>
      </div>

      <div className="solitaire-hints"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.5rem',
          padding: '0 0.35rem',
          fontSize: '0.76rem',
          color: 'var(--fg-secondary)',
        }}
      >
        <span>{statusText}</span>
        <span>Перетаскивайте карты мышкой или кликайте дважды для умного автохода</span>
      </div>
    </div>
  );
};

/* ==========================================================================
   1. KLONDIKE — ПАСЬЯНС КОСЫНКА
   ========================================================================== */

interface KlondikeBoard {
  tableau: Card[][];
  stock: Card[];
  waste: Card[];
  foundations: Record<Suit, Card[]>;
}

type KlondikeSelection =
  | { zone: 'waste' }
  | { zone: 'tableau'; col: number; index: number }
  | { zone: 'foundation'; suit: Suit };

const KLONDIKE_MILESTONES: MilestoneTier[] = [
  { threshold: 13, multiplier: 0.5, label: '13 карт' },
  { threshold: 26, multiplier: 1.1, label: '26 карт' },
  { threshold: 39, multiplier: 1.75, label: '39 карт' },
];

function createKlondikeBoard(): KlondikeBoard {
  const deck = shuffleCards(createDeck('52'));
  const tableau: Card[][] = [];
  let cursor = 0;

  for (let col = 0; col < 7; col++) {
    const pile: Card[] = [];
    for (let row = 0; row <= col; row++) {
      pile.push({
        ...deck[cursor++],
        faceUp: row === col,
      });
    }
    tableau.push(pile);
  }

  const stock = deck.slice(cursor).map((c) => ({ ...c, faceUp: false }));
  return {
    tableau,
    stock,
    waste: [],
    foundations: { spades: [], hearts: [], diamonds: [], clubs: [] },
  };
}

function cloneKlondikeBoard(b: KlondikeBoard): KlondikeBoard {
  return {
    tableau: b.tableau.map((col) => col.map((c) => ({ ...c }))),
    stock: b.stock.map((c) => ({ ...c })),
    waste: b.waste.map((c) => ({ ...c })),
    foundations: {
      spades: b.foundations.spades.map((c) => ({ ...c })),
      hearts: b.foundations.hearts.map((c) => ({ ...c })),
      diamonds: b.foundations.diamonds.map((c) => ({ ...c })),
      clubs: b.foundations.clubs.map((c) => ({ ...c })),
    },
  };
}

function canPlaceOnKlondikeFoundation(card: Card, pile: Card[], suit: Suit): boolean {
  if (card.suit !== suit) return false;
  return solVal(card.rank) === pile.length + 1;
}

function canPlaceOnKlondikeTableau(movingHead: Card, targetCol: Card[]): boolean {
  if (targetCol.length === 0) {
    return solVal(movingHead.rank) === 13; // Король (13)
  }
  const top = targetCol[targetCol.length - 1];
  if (!top.faceUp) return false;
  return isRedSuit(movingHead.suit) !== isRedSuit(top.suit) && solVal(movingHead.rank) === solVal(top.rank) - 1;
}

const KlondikeTable: React.FC<{
  stake: number;
  onChangeStake: (next: number) => void;
  onOpenWallet: () => void;
}> = ({ stake, onChangeStake, onOpenWallet }) => {
  const { state, canAfford, placeWager, settlePayout } = useEconomy();
  const [containerRef, boardWidth] = useContainerWidth(920);
  const cardSize: CardSize = boardWidth >= 1200 ? 'lg' : boardWidth >= 820 ? 'md' : boardWidth < 600 ? 'xs' : 'sm';

  const [drawCount, setDrawCount] = useState<1 | 3>(1);
  const [board, setBoard] = useState<KlondikeBoard>(() => createKlondikeBoard());
  const [history, setHistory] = useState<KlondikeBoard[]>([]);
  const [selected, setSelected] = useState<KlondikeSelection | null>(null);
  const [moves, setMoves] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [activeWager, setActiveWager] = useState<ActiveWager | null>(null);
  const [settled, setSettled] = useState(false);
  const [winPayout, setWinPayout] = useState<number | null>(null);
  const [autoCompleting, setAutoCompleting] = useState(false);
  const [statusText, setStatusText] = useState(
    'Соберите четыре базовых дома от Туза до Короля. На пустую колонку ложится только Король.'
  );

  const foundationCount =
    board.foundations.spades.length +
    board.foundations.hearts.length +
    board.foundations.diamonds.length +
    board.foundations.clubs.length;

  const isWon = foundationCount === 52;
  const allTableauFaceUp = useMemo(
    () => board.tableau.every((col) => col.every((c) => c.faceUp)),
    [board.tableau]
  );
  const canAutoComplete = !isWon && !settled && allTableauFaceUp;
  const victoryMultiplier = 2.5;

  // Timer
  useEffect(() => {
    if ((moves === 0 && !activeWager) || isWon || settled) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [moves, activeWager, isWon, settled]);

  // Settle Victory Payout (stake * 2.5)
  const settledRef = useRef(false);
  useEffect(() => {
    if (isWon && !settledRef.current) {
      settledRef.current = true;
      setSettled(true);
      setAutoCompleting(false);
      foley.winChime();
      if (activeWager) {
        const payout = roundPayout(activeWager.amount * victoryMultiplier, activeWager.mode);
        settlePayout(payout, activeWager.amount, 'Пасьянс Косынка', 'Полный сбор ×2.5', activeWager.mode);
        setWinPayout(payout);
        setStatusText(`Пасьянс Косынка собран! Начислено ${formatMoney(payout, activeWager.mode)}.`);
      } else {
        setStatusText('Пасьянс Косынка блестяще собран!');
      }
    }
  }, [isWon, activeWager, settlePayout]);

  // Smooth Auto-Complete Stepper
  useEffect(() => {
    if (!autoCompleting) return;
    if (foundationCount >= 52) {
      setAutoCompleting(false);
      return;
    }

    const timer = window.setTimeout(() => {
      setBoard((prev) => {
        const next = cloneKlondikeBoard(prev);
        const total =
          next.foundations.spades.length +
          next.foundations.hearts.length +
          next.foundations.diamonds.length +
          next.foundations.clubs.length;
        if (total >= 52) return prev;

        // 1. Try top of any tableau column (prefer lowest foundation pile first so piles rise evenly)
        const suitsSorted = [...SUITS].sort(
          (a, b) => next.foundations[a].length - next.foundations[b].length
        );

        for (const suit of suitsSorted) {
          const neededVal = next.foundations[suit].length + 1;
          if (neededVal > 13) continue;

          // Check tableau tops
          for (let c = 0; c < 7; c++) {
            const col = next.tableau[c];
            if (col.length > 0) {
              const top = col[col.length - 1];
              if (top.suit === suit && solVal(top.rank) === neededVal) {
                col.pop();
                next.foundations[suit].push({ ...top, faceUp: true });
                foley.cardSlide();
                return next;
              }
            }
          }

          // Check waste top
          if (next.waste.length > 0) {
            const wTop = next.waste[next.waste.length - 1];
            if (wTop.suit === suit && solVal(wTop.rank) === neededVal) {
              next.waste.pop();
              next.foundations[suit].push({ ...wTop, faceUp: true });
              foley.cardSlide();
              return next;
            }
          }
        }

        // 2. Fallback sweep from waste / stock / tableau if needed card was buried in Draw-3 stock
        for (const suit of suitsSorted) {
          const neededVal = next.foundations[suit].length + 1;
          if (neededVal > 13) continue;

          const wIdx = next.waste.findIndex((c) => c.suit === suit && solVal(c.rank) === neededVal);
          if (wIdx !== -1) {
            const [picked] = next.waste.splice(wIdx, 1);
            next.foundations[suit].push({ ...picked, faceUp: true });
            foley.cardSlide();
            return next;
          }

          const sIdx = next.stock.findIndex((c) => c.suit === suit && solVal(c.rank) === neededVal);
          if (sIdx !== -1) {
            const [picked] = next.stock.splice(sIdx, 1);
            next.foundations[suit].push({ ...picked, faceUp: true });
            foley.cardSlide();
            return next;
          }

          for (let c = 0; c < 7; c++) {
            const tIdx = next.tableau[c].findIndex((card) => card.suit === suit && solVal(card.rank) === neededVal);
            if (tIdx !== -1) {
              const [picked] = next.tableau[c].splice(tIdx, 1);
              next.foundations[suit].push({ ...picked, faceUp: true });
              foley.cardSlide();
              return next;
            }
          }
        }

        return prev;
      });
      setMoves((m) => m + 1);
    }, 52);

    return () => window.clearTimeout(timer);
  }, [autoCompleting, foundationCount]);

  const settleUnfinishedIfAny = useCallback(() => {
    if (activeWager && !settledRef.current) {
      const m = getActiveMilestone(foundationCount, KLONDIKE_MILESTONES);
      if (m) {
        const payout = roundPayout(activeWager.amount * m.multiplier, activeWager.mode);
        settlePayout(payout, activeWager.amount, 'Пасьянс Косынка', `Рубеж ${m.label} (×${m.multiplier})`, activeWager.mode);
      } else if (moves > 0) {
        settlePayout(0, activeWager.amount, 'Пасьянс Косынка', 'Новая раздача', activeWager.mode);
      }
    }
  }, [activeWager, foundationCount, moves, settlePayout]);

  const startNewDeal = useCallback(
    (nextDrawCount: 1 | 3 = drawCount) => {
      settleUnfinishedIfAny();
      foley.shuffle();
      foley.dealCadence(7, 80);

      let nextWager: ActiveWager | null = null;
      if (stake > 0 && canAfford(stake)) {
        const ok = placeWager(stake, 'Пасьянс Косынка');
        if (ok) nextWager = { amount: stake, mode: state.accountMode };
      }

      settledRef.current = false;
      setSettled(false);
      setWinPayout(null);
      setAutoCompleting(false);
      setActiveWager(nextWager);
      setBoard(createKlondikeBoard());
      setHistory([]);
      setSelected(null);
      setMoves(0);
      setElapsedSec(0);
      setStatusText(
        nextWager
          ? `Раздача на ставку ${formatMoney(nextWager.amount, nextWager.mode)}. Сдача по ${nextDrawCount === 1 ? '1 карте' : '3 карты'}.`
          : 'Недостаточно средств для ставки — раздача открыта в свободном режиме.'
      );
    },
    [settleUnfinishedIfAny, stake, canAfford, placeWager, state.accountMode, drawCount]
  );

  const handleActivateCurrentStake = () => {
    if (activeWager || moves > 0 || settled) return;
    if (!canAfford(stake)) {
      setStatusText('Недостаточно средств на выбранном счёте. Откройте кошелёк для пополнения.');
      onOpenWallet();
      return;
    }
    if (placeWager(stake, 'Пасьянс Косынка')) {
      setActiveWager({ amount: stake, mode: state.accountMode });
      setStatusText(`Ставка ${formatMoney(stake, state.accountMode)} принята в банк текущей партии.`);
    }
  };

  const handleCashoutMilestone = () => {
    if (!activeWager || settledRef.current) return;
    const m = getActiveMilestone(foundationCount, KLONDIKE_MILESTONES);
    if (!m) return;
    settledRef.current = true;
    setSettled(true);
    const payout = roundPayout(activeWager.amount * m.multiplier, activeWager.mode);
    settlePayout(payout, activeWager.amount, 'Пасьянс Косынка', `Рубеж ${m.label} (×${m.multiplier})`, activeWager.mode);
    setStatusText(`Вы зафиксировали рубеж ${m.label}: выплачено ${formatMoney(payout, activeWager.mode)}.`);
  };

  const pushHistory = (snapshot: KlondikeBoard) => {
    setHistory((h) => [...h.slice(-79), cloneKlondikeBoard(snapshot)]);
  };

  const handleUndo = useCallback(() => {
    if (settled || autoCompleting || history.length === 0) return;
    const prev = history[history.length - 1];
    foley.cardSlide();
    setBoard(prev);
    setHistory((h) => h.slice(0, -1));
    setSelected(null);
    setMoves((m) => Math.max(0, m - 1));
    setStatusText('Ход отменён.');
  }, [settled, autoCompleting, history]);

  useCtrlZUndo(handleUndo, history.length > 0 && !settled && !autoCompleting);

  const getSelectedCards = (sel: KlondikeSelection, b: KlondikeBoard = board): Card[] => {
    if (sel.zone === 'waste') {
      const top = b.waste[b.waste.length - 1];
      return top ? [top] : [];
    }
    if (sel.zone === 'foundation') {
      const pile = b.foundations[sel.suit];
      const top = pile[pile.length - 1];
      return top ? [top] : [];
    }
    return b.tableau[sel.col]?.slice(sel.index) ?? [];
  };

  const executeMoveToFoundation = (sel: KlondikeSelection, suit: Suit): boolean => {
    const cards = getSelectedCards(sel);
    if (cards.length !== 1) return false;
    const card = cards[0];
    if (!canPlaceOnKlondikeFoundation(card, board.foundations[suit], suit)) return false;

    pushHistory(board);
    const next = cloneKlondikeBoard(board);
    if (sel.zone === 'waste') {
      next.waste.pop();
    } else if (sel.zone === 'foundation') {
      next.foundations[sel.suit].pop();
    } else {
      next.tableau[sel.col].pop();
      const col = next.tableau[sel.col];
      if (col.length > 0 && !col[col.length - 1].faceUp) {
        col[col.length - 1].faceUp = true;
      }
    }
    next.foundations[suit].push({ ...card, faceUp: true });
    foley.cardSnap();
    setBoard(next);
    setSelected(null);
    setMoves((m) => m + 1);
    setStatusText(`${getCardFullNameRu(card)} отправлена в базовый дом.`);
    return true;
  };

  const executeMoveToTableau = (sel: KlondikeSelection, targetColIdx: number): boolean => {
    if (sel.zone === 'tableau' && sel.col === targetColIdx) return false;
    const cards = getSelectedCards(sel);
    if (cards.length === 0) return false;
    if (!canPlaceOnKlondikeTableau(cards[0], board.tableau[targetColIdx])) return false;

    pushHistory(board);
    const next = cloneKlondikeBoard(board);
    if (sel.zone === 'waste') {
      next.waste.pop();
    } else if (sel.zone === 'foundation') {
      next.foundations[sel.suit].pop();
    } else {
      next.tableau[sel.col].splice(sel.index);
      const srcCol = next.tableau[sel.col];
      if (srcCol.length > 0 && !srcCol[srcCol.length - 1].faceUp) {
        srcCol[srcCol.length - 1].faceUp = true;
      }
    }
    next.tableau[targetColIdx].push(...cards.map((c) => ({ ...c, faceUp: true })));
    foley.cardSnap();
    setBoard(next);
    setSelected(null);
    setMoves((m) => m + 1);
    setStatusText(`Перенос: ${getCardFullNameRu(cards[0])}.`);
    return true;
  };

  const trySmartMoveForSelection = (sel: KlondikeSelection): boolean => {
    const cards = getSelectedCards(sel);
    if (cards.length === 0) return false;
    const head = cards[0];

    // 1. Single card -> Suit Foundation first
    if (cards.length === 1 && sel.zone !== 'foundation') {
      if (canPlaceOnKlondikeFoundation(head, board.foundations[head.suit], head.suit)) {
        return executeMoveToFoundation(sel, head.suit);
      }
    }

    // 2. Non-empty tableau columns first, then empty column for Kings
    for (let c = 0; c < 7; c++) {
      if (sel.zone === 'tableau' && sel.col === c) continue;
      if (board.tableau[c].length > 0 && canPlaceOnKlondikeTableau(head, board.tableau[c])) {
        return executeMoveToTableau(sel, c);
      }
    }
    for (let c = 0; c < 7; c++) {
      if (sel.zone === 'tableau' && sel.col === c) continue;
      // Avoid moving a King already sitting at index 0 to another empty column
      if (sel.zone === 'tableau' && sel.index === 0 && board.tableau[c].length === 0) continue;
      if (board.tableau[c].length === 0 && canPlaceOnKlondikeTableau(head, board.tableau[c])) {
        return executeMoveToTableau(sel, c);
      }
    }
    return false;
  };

  const handleGlobalSmartMove = () => {
    if (settled || isWon || autoCompleting) return;
    if (selected) {
      if (!trySmartMoveForSelection(selected)) {
        setSelected(null);
        setStatusText('Для выбранной карты нет доступного автохода.');
      }
      return;
    }

    // 1. Any tableau top or waste top to Foundation
    for (let c = 0; c < 7; c++) {
      const col = board.tableau[c];
      if (col.length > 0) {
        const top = col[col.length - 1];
        if (canPlaceOnKlondikeFoundation(top, board.foundations[top.suit], top.suit)) {
          executeMoveToFoundation({ zone: 'tableau', col: c, index: col.length - 1 }, top.suit);
          return;
        }
      }
    }
    if (board.waste.length > 0) {
      const wTop = board.waste[board.waste.length - 1];
      if (canPlaceOnKlondikeFoundation(wTop, board.foundations[wTop.suit], wTop.suit)) {
        executeMoveToFoundation({ zone: 'waste' }, wTop.suit);
        return;
      }
    }

    // 2. Tableau deep run that uncovers a face-down card or frees a column for a King
    for (let c = 0; c < 7; c++) {
      const col = board.tableau[c];
      const firstFaceUp = col.findIndex((card) => card.faceUp);
      if (firstFaceUp === -1) continue;
      if (firstFaceUp > 0 || (firstFaceUp === 0 && solVal(col[0].rank) !== 13)) {
        if (trySmartMoveForSelection({ zone: 'tableau', col: c, index: firstFaceUp })) return;
      }
    }

    // 3. Waste top to Tableau
    if (board.waste.length > 0) {
      if (trySmartMoveForSelection({ zone: 'waste' })) return;
    }

    // 4. Deal from Stock if no board move available
    if (board.stock.length > 0 || board.waste.length > 0) {
      handleStockClick();
      return;
    }

    setStatusText('Подходящих автоходов сейчас не найдено.');
  };

  const handleStockClick = () => {
    if (settled || isWon || autoCompleting) return;
    setSelected(null);
    if (board.stock.length > 0) {
      pushHistory(board);
      const next = cloneKlondikeBoard(board);
      const count = Math.min(drawCount, next.stock.length);
      for (let i = 0; i < count; i++) {
        const drawn = next.stock.pop();
        if (drawn) next.waste.push({ ...drawn, faceUp: true });
      }
      foley.cardSlide();
      setBoard(next);
      setMoves((m) => m + 1);
      setStatusText(`Открыто из колоды: ${count}.`);
    } else if (board.waste.length > 0) {
      pushHistory(board);
      const next = cloneKlondikeBoard(board);
      next.stock = next.waste.reverse().map((c) => ({ ...c, faceUp: false }));
      next.waste = [];
      foley.shuffle();
      setBoard(next);
      setMoves((m) => m + 1);
      setStatusText('Колода перевёрнута заново.');
    }
  };

  const handleWasteTopClick = () => {
    if (settled || isWon || autoCompleting || board.waste.length === 0) return;
    if (selected?.zone === 'waste') {
      if (!trySmartMoveForSelection(selected)) setSelected(null);
      return;
    }
    foley.tap();
    setSelected({ zone: 'waste' });
  };

  const handleFoundationClick = (suit: Suit) => {
    if (settled || isWon || autoCompleting) return;
    if (selected) {
      if (selected.zone === 'foundation' && selected.suit === suit) {
        if (!trySmartMoveForSelection(selected)) setSelected(null);
        return;
      }
      if (executeMoveToFoundation(selected, suit)) return;
    }
    if (board.foundations[suit].length > 0) {
      foley.tap();
      setSelected({ zone: 'foundation', suit });
    }
  };

  const handleTableauCardClick = (colIdx: number, cardIdx: number) => {
    if (settled || isWon || autoCompleting) return;
    const col = board.tableau[colIdx];
    const card = col[cardIdx];
    if (!card) return;

    if (selected) {
      if (selected.zone === 'tableau' && selected.col === colIdx && selected.index === cardIdx) {
        if (!trySmartMoveForSelection(selected)) setSelected(null);
        return;
      }
      if (!(selected.zone === 'tableau' && selected.col === colIdx)) {
        if (executeMoveToTableau(selected, colIdx)) return;
      }
    }

    if (!card.faceUp) return;
    foley.tap();
    setSelected({ zone: 'tableau', col: colIdx, index: cardIdx });
  };

  const handleEmptyTableauClick = (colIdx: number) => {
    if (settled || isWon || autoCompleting || !selected) return;
    executeMoveToTableau(selected, colIdx);
  };

  const vpScale = useCardViewportScale();
  const selectedHead = selected ? getSelectedCards(selected)[0] ?? null : null;
  const visibleWaste = drawCount === 3 ? board.waste.slice(-3) : board.waste.slice(-1);
  const dims = getScaledCardDims(cardSize, vpScale);

  return (
    <SalonHudFrame
      gameId="klondike"
      stake={stake}
      onChangeStake={onChangeStake}
      onOpenWallet={onOpenWallet}
      activeWager={activeWager}
      settled={settled}
      isWon={isWon}
      winPayoutAmount={winPayout}
      victoryMultiplier={victoryMultiplier}
      progressCurrent={foundationCount}
      progressTotal={52}
      progressUnitLabel="В домах"
      milestones={KLONDIKE_MILESTONES}
      moves={moves}
      elapsedSec={elapsedSec}
      canUndo={history.length > 0}
      canAutoComplete={canAutoComplete}
      autoCompleting={autoCompleting}
      statusText={statusText}
      onActivateCurrentStake={handleActivateCurrentStake}
      onCashoutMilestone={handleCashoutMilestone}
      onNewDeal={() => startNewDeal(drawCount)}
      onUndo={handleUndo}
      onSmartMove={handleGlobalSmartMove}
      onAutoComplete={() => {
        foley.winChime();
        setSelected(null);
        setAutoCompleting(true);
      }}
      modeControls={
        <div className="apple-segmented" style={{ background: 'rgba(255,255,255,0.08)' }}>
          {([1, 3] as const).map((cnt) => (
            <button
              key={cnt}
              type="button"
              disabled={autoCompleting}
              className="apple-segment"
              data-active={drawCount === cnt}
              onClick={() => {
                if (drawCount !== cnt) {
                  setDrawCount(cnt);
                  startNewDeal(cnt);
                }
              }}
              style={{ fontSize: '0.75rem', padding: '0.26rem 0.65rem' }}
            >
              {cnt === 1 ? 'Сдача по 1 карте' : 'Сдача по 3 карты'}
            </button>
          ))}
        </div>
      }
    >
      <div
        ref={containerRef}
        style={{
          maxWidth: 1320,
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '1.25rem',
        }}
      >
        {/* Top Row: Stock + Waste (left) & 4 Suit Foundations (right) */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.75rem',
          }}
        >
          {/* Stock + Waste */}
          <div style={{ display: 'flex', alignItems: 'center', gap: cardSize === 'xs' ? 8 : 12 }}>
            {board.stock.length > 0 ? (
              <PlayingCard
                card={board.stock[board.stock.length - 1]}
                faceUp={false}
                backId={state.equippedBack}
                size={cardSize}
                onClick={handleStockClick}
                badge={String(board.stock.length)}
              />
            ) : (
              <BaizeSlot
                size={cardSize}
                label={board.waste.length > 0 ? 'Заново' : 'Пусто'}
                onClick={board.waste.length > 0 ? handleStockClick : undefined}
              >
                {board.waste.length > 0 && <IconRefresh size={16} color="rgba(243,213,146,0.75)" />}
              </BaizeSlot>
            )}

            {/* Waste Fan */}
            <div
              style={{
                position: 'relative',
                width: dims.w + (drawCount === 3 ? 34 : 0),
                height: dims.h,
              }}
            >
              {visibleWaste.length === 0 ? (
                <BaizeSlot size={cardSize} label="Сброс" />
              ) : (
                visibleWaste.map((card, idx) => {
                  const isTop = idx === visibleWaste.length - 1;
                  const isSel = isTop && selected?.zone === 'waste';
                  return (
                    <div
                      key={card.id}
                      style={{
                        position: 'absolute',
                        left: idx * 17,
                        top: 0,
                        zIndex: idx + 1,
                      }}
                    >
                      <PlayingCard
                        card={card}
                        faceUp
                        backId={state.equippedBack}
                        locale={state.indexLocale}
                        fourColor={state.fourColorDeck}
                        size={cardSize}
                        selected={isSel}
                        playable={isTop}
                        draggableZone={isTop && !settled && !isWon && !autoCompleting}
                        onDragStartCard={() => setSelected({ zone: 'waste' })}
                        onDropOnZone={(zoneId) => {
                          if (zoneId.startsWith('kl-col-')) {
                            executeMoveToTableau({ zone: 'waste' }, Number(zoneId.replace('kl-col-', '')));
                          } else if (zoneId.startsWith('kl-found-')) {
                            executeMoveToFoundation({ zone: 'waste' }, zoneId.replace('kl-found-', '') as Suit);
                          }
                        }}
                        onClick={isTop ? handleWasteTopClick : undefined}
                      />
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* 4 Suit Foundations (Туз -> Король) */}
          <div style={{ display: 'flex', alignItems: 'center', gap: cardSize === 'xs' ? 7 : 10 }}>
            {SUITS.map((suit) => {
              const pile = board.foundations[suit];
              const top = pile[pile.length - 1];
              const canDrop =
                Boolean(selectedHead) &&
                (selected ? getSelectedCards(selected).length === 1 : false) &&
                selectedHead !== null &&
                canPlaceOnKlondikeFoundation(selectedHead, pile, suit);
              const isSel = selected?.zone === 'foundation' && selected.suit === suit;

              return (
                <div key={suit} data-drop-zone={`kl-found-${suit}`} style={{ borderRadius: dims.radius }}>
                  {top ? (
                    <PlayingCard
                      card={top}
                      faceUp
                      backId={state.equippedBack}
                      locale={state.indexLocale}
                      fourColor={state.fourColorDeck}
                      size={cardSize}
                      selected={isSel}
                      highlighted={canDrop}
                      onClick={() => handleFoundationClick(suit)}
                    />
                  ) : (
                    <BaizeSlot
                      size={cardSize}
                      suit={suit}
                      fourColor={state.fourColorDeck}
                      label="Туз"
                      activeTarget={canDrop}
                      onClick={() => handleFoundationClick(suit)}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* 7 Tableau Columns */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
            gap: cardSize === 'xs' ? 6 : 10,
            alignItems: 'start',
          }}
        >
          {board.tableau.map((col, colIdx) => {
            const canDropCol =
              selectedHead !== null &&
              !(selected?.zone === 'tableau' && selected.col === colIdx) &&
              canPlaceOnKlondikeTableau(selectedHead, col);

            return (
              <div
                key={colIdx}
                data-drop-zone={`kl-col-${colIdx}`}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  minHeight: dims.h + 18,
                  borderRadius: dims.radius + 4,
                  padding: '2px 0',
                }}
              >
                {col.length === 0 ? (
                  <BaizeSlot
                    size={cardSize}
                    label="К"
                    activeTarget={canDropCol}
                    onClick={() => handleEmptyTableauClick(colIdx)}
                  />
                ) : (
                  col.map((card, cardIdx) => {
                    const isSelectedRun =
                      selected?.zone === 'tableau' &&
                      selected.col === colIdx &&
                      cardIdx >= selected.index;
                    const isTopCard = cardIdx === col.length - 1;
                    const marginTop =
                      cardIdx === 0
                        ? 0
                        : getStackMarginTop(Boolean(col[cardIdx - 1].faceUp), col.length, cardSize, vpScale);

                    return (
                      <div
                        key={card.id}
                        style={{
                          marginTop,
                          zIndex: isSelectedRun ? 40 + cardIdx : cardIdx + 1,
                        }}
                      >
                        <PlayingCard
                          card={card}
                          faceUp={Boolean(card.faceUp)}
                          backId={state.equippedBack}
                          locale={state.indexLocale}
                          fourColor={state.fourColorDeck}
                          size={cardSize}
                          selected={isSelectedRun}
                          highlighted={isTopCard && canDropCol}
                          draggableZone={Boolean(card.faceUp) && !settled && !isWon && !autoCompleting}
                          onDragStartCard={() => setSelected({ zone: 'tableau', col: colIdx, index: cardIdx })}
                          onDropOnZone={(zoneId) => {
                            const src: KlondikeSelection = { zone: 'tableau', col: colIdx, index: cardIdx };
                            if (zoneId.startsWith('kl-col-')) {
                              const tCol = Number(zoneId.replace('kl-col-', ''));
                              if (tCol !== colIdx) executeMoveToTableau(src, tCol);
                            } else if (zoneId.startsWith('kl-found-')) {
                              executeMoveToFoundation(src, zoneId.replace('kl-found-', '') as Suit);
                            }
                          }}
                          onClick={() => handleTableauCardClick(colIdx, cardIdx)}
                        />
                      </div>
                    );
                  })
                )}
              </div>
            );
          })}
        </div>
      </div>
    </SalonHudFrame>
  );
};

/* ==========================================================================
   2. SPIDER — ПАСЬЯНС ПАУК (1, 2 ИЛИ 4 МАСТИ)
   ========================================================================== */

type SpiderSuitMode = 1 | 2 | 4;

interface SpiderBoard {
  columns: Card[][];
  stock: Card[];
  conqueredSuits: Suit[];
}

interface SpiderSelection {
  col: number;
  index: number;
}

const SPIDER_PAYOUT_MULT: Record<SpiderSuitMode, number> = {
  1: 2.0,
  2: 3.5,
  4: 6.0,
};

function getSpiderMilestones(mode: SpiderSuitMode): MilestoneTier[] {
  if (mode === 1) {
    return [
      { threshold: 2, multiplier: 0.5, label: '2 свиты' },
      { threshold: 4, multiplier: 1.0, label: '4 свиты' },
      { threshold: 6, multiplier: 1.5, label: '6 свит' },
    ];
  }
  if (mode === 2) {
    return [
      { threshold: 2, multiplier: 0.8, label: '2 свиты' },
      { threshold: 4, multiplier: 1.6, label: '4 свиты' },
      { threshold: 6, multiplier: 2.5, label: '6 свит' },
    ];
  }
  return [
    { threshold: 2, multiplier: 1.2, label: '2 свиты' },
    { threshold: 4, multiplier: 2.6, label: '4 свиты' },
    { threshold: 6, multiplier: 4.2, label: '6 свит' },
  ];
}

function createSpiderBoard(suitMode: SpiderSuitMode): SpiderBoard {
  const suitSets: Suit[] =
    suitMode === 1
      ? ['spades', 'spades', 'spades', 'spades', 'spades', 'spades', 'spades', 'spades']
      : suitMode === 2
        ? ['spades', 'spades', 'spades', 'spades', 'hearts', 'hearts', 'hearts', 'hearts']
        : ['spades', 'spades', 'hearts', 'hearts', 'diamonds', 'diamonds', 'clubs', 'clubs'];

  const raw: Card[] = [];
  suitSets.forEach((suit, setIdx) => {
    for (let r = 2; r <= 14; r++) {
      raw.push({
        id: `spider-${suit}-${r}-s${setIdx}`,
        suit,
        rank: r as Rank,
        faceUp: false,
      });
    }
  });

  const deck = shuffleCards(raw);
  const columns: Card[][] = [];
  let cursor = 0;

  for (let col = 0; col < 10; col++) {
    const count = col < 4 ? 6 : 5;
    const pile: Card[] = [];
    for (let i = 0; i < count; i++) {
      pile.push({
        ...deck[cursor++],
        faceUp: i === count - 1,
      });
    }
    columns.push(pile);
  }

  const stock = deck.slice(cursor).map((c) => ({ ...c, faceUp: false }));
  return { columns, stock, conqueredSuits: [] };
}

function cloneSpiderBoard(b: SpiderBoard): SpiderBoard {
  return {
    columns: b.columns.map((col) => col.map((c) => ({ ...c }))),
    stock: b.stock.map((c) => ({ ...c })),
    conqueredSuits: [...b.conqueredSuits],
  };
}

function isMovableSpiderRun(col: Card[], startIdx: number): boolean {
  if (startIdx < 0 || startIdx >= col.length) return false;
  if (!col[startIdx].faceUp) return false;
  const suit = col[startIdx].suit;
  for (let i = startIdx + 1; i < col.length; i++) {
    if (!col[i].faceUp || col[i].suit !== suit) return false;
    if (solVal(col[i].rank) !== solVal(col[i - 1].rank) - 1) return false;
  }
  return true;
}

function canPlaceOnSpiderColumn(movingHead: Card, targetCol: Card[]): boolean {
  if (targetCol.length === 0) return true;
  const top = targetCol[targetCol.length - 1];
  return Boolean(top.faceUp) && solVal(top.rank) === solVal(movingHead.rank) + 1;
}

/**
 * Checks all 10 columns for a complete 13-card same-suit K(13)..A(14 -> val 1) sequence.
 * Mutates cloned board in place and returns how many suites were swept.
 */
function sweepSpiderCompletedSuits(board: SpiderBoard): number {
  let swept = 0;
  for (let c = 0; c < 10; c++) {
    let keepChecking = true;
    while (keepChecking && board.columns[c].length >= 13) {
      keepChecking = false;
      const col = board.columns[c];
      const start = col.length - 13;
      const head = col[start];
      if (!head.faceUp || solVal(head.rank) !== 13) break;

      let complete = true;
      for (let k = 0; k < 13; k++) {
        const card = col[start + k];
        if (!card.faceUp || card.suit !== head.suit || solVal(card.rank) !== 13 - k) {
          complete = false;
          break;
        }
      }

      if (complete) {
        col.splice(start, 13);
        board.conqueredSuits.push(head.suit);
        if (col.length > 0 && !col[col.length - 1].faceUp) {
          col[col.length - 1].faceUp = true;
        }
        swept++;
        keepChecking = true;
      }
    }
  }
  return swept;
}

const SpiderTable: React.FC<{
  stake: number;
  onChangeStake: (next: number) => void;
  onOpenWallet: () => void;
}> = ({ stake, onChangeStake, onOpenWallet }) => {
  const { state, canAfford, placeWager, settlePayout } = useEconomy();
  const [containerRef, boardWidth] = useContainerWidth(940);
  const cardSize: CardSize = boardWidth >= 1160 ? 'md' : boardWidth < 760 ? 'xs' : 'sm';

  const [suitMode, setSuitMode] = useState<SpiderSuitMode>(1);
  const [board, setBoard] = useState<SpiderBoard>(() => createSpiderBoard(1));
  const [history, setHistory] = useState<SpiderBoard[]>([]);
  const [selected, setSelected] = useState<SpiderSelection | null>(null);
  const [moves, setMoves] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [activeWager, setActiveWager] = useState<ActiveWager | null>(null);
  const [settled, setSettled] = useState(false);
  const [winPayout, setWinPayout] = useState<number | null>(null);
  const [statusText, setStatusText] = useState(
    'Соберите 8 полных одномастных свит от Короля до Туза. Переносить группой можно карты одной масти.'
  );

  const conqueredCount = board.conqueredSuits.length;
  const isWon = conqueredCount === 8;
  const victoryMultiplier = SPIDER_PAYOUT_MULT[suitMode];
  const milestones = useMemo(() => getSpiderMilestones(suitMode), [suitMode]);

  useEffect(() => {
    if ((moves === 0 && !activeWager) || isWon || settled) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [moves, activeWager, isWon, settled]);

  const settledRef = useRef(false);
  useEffect(() => {
    if (isWon && !settledRef.current) {
      settledRef.current = true;
      setSettled(true);
      foley.winChime();
      if (activeWager) {
        const payout = roundPayout(activeWager.amount * victoryMultiplier, activeWager.mode);
        settlePayout(
          payout,
          activeWager.amount,
          'Пасьянс Паук',
          `Победа (${suitMode} ${suitMode === 1 ? 'масть' : 'масти'}) ×${victoryMultiplier}`,
          activeWager.mode
        );
        setWinPayout(payout);
        setStatusText(`Все 8 свит собраны! Начислено ${formatMoney(payout, activeWager.mode)}.`);
      } else {
        setStatusText('Все 8 свит от Короля до Туза блестяще собраны!');
      }
    }
  }, [isWon, activeWager, victoryMultiplier, suitMode, settlePayout]);

  const settleUnfinishedIfAny = useCallback(() => {
    if (activeWager && !settledRef.current) {
      const m = getActiveMilestone(conqueredCount, milestones);
      if (m) {
        const payout = roundPayout(activeWager.amount * m.multiplier, activeWager.mode);
        settlePayout(payout, activeWager.amount, 'Пасьянс Паук', `Рубеж ${m.label} (×${m.multiplier})`, activeWager.mode);
      } else if (moves > 0) {
        settlePayout(0, activeWager.amount, 'Пасьянс Паук', 'Новая раздача', activeWager.mode);
      }
    }
  }, [activeWager, conqueredCount, milestones, moves, settlePayout]);

  const startNewDeal = useCallback(
    (nextMode: SpiderSuitMode = suitMode) => {
      settleUnfinishedIfAny();
      foley.shuffle();
      foley.dealCadence(7, 80);

      let nextWager: ActiveWager | null = null;
      if (stake > 0 && canAfford(stake)) {
        const ok = placeWager(stake, 'Пасьянс Паук');
        if (ok) nextWager = { amount: stake, mode: state.accountMode };
      }

      settledRef.current = false;
      setSettled(false);
      setWinPayout(null);
      setActiveWager(nextWager);
      setBoard(createSpiderBoard(nextMode));
      setHistory([]);
      setSelected(null);
      setMoves(0);
      setElapsedSec(0);
      setStatusText(
        nextWager
          ? `Новая партия (${nextMode} ${nextMode === 1 ? 'масть' : 'масти'}, ×${SPIDER_PAYOUT_MULT[nextMode]}) на ставку ${formatMoney(nextWager.amount, nextWager.mode)}.`
          : 'Раздача открыта в свободном режиме.'
      );
    },
    [settleUnfinishedIfAny, stake, canAfford, placeWager, state.accountMode, suitMode]
  );

  const handleActivateCurrentStake = () => {
    if (activeWager || moves > 0 || settled) return;
    if (!canAfford(stake)) {
      setStatusText('Недостаточно средств для ставки. Откройте кошелёк салона.');
      onOpenWallet();
      return;
    }
    if (placeWager(stake, 'Пасьянс Паук')) {
      setActiveWager({ amount: stake, mode: state.accountMode });
      setStatusText(`Ставка ${formatMoney(stake, state.accountMode)} внесена на текущую партию.`);
    }
  };

  const handleCashoutMilestone = () => {
    if (!activeWager || settledRef.current) return;
    const m = getActiveMilestone(conqueredCount, milestones);
    if (!m) return;
    settledRef.current = true;
    setSettled(true);
    const payout = roundPayout(activeWager.amount * m.multiplier, activeWager.mode);
    settlePayout(payout, activeWager.amount, 'Пасьянс Паук', `Рубеж ${m.label} (×${m.multiplier})`, activeWager.mode);
    setStatusText(`Вы забрали выплату рубежа (${m.label}): ${formatMoney(payout, activeWager.mode)}.`);
  };

  const pushHistory = (snapshot: SpiderBoard) => {
    setHistory((h) => [...h.slice(-79), cloneSpiderBoard(snapshot)]);
  };

  const handleUndo = useCallback(() => {
    if (settled || history.length === 0) return;
    const prev = history[history.length - 1];
    foley.cardSlide();
    setBoard(prev);
    setHistory((h) => h.slice(0, -1));
    setSelected(null);
    setMoves((m) => Math.max(0, m - 1));
    setStatusText('Ход отменён.');
  }, [settled, history]);

  useCtrlZUndo(handleUndo, history.length > 0 && !settled);

  const executeSpiderMove = (sel: SpiderSelection, targetColIdx: number): boolean => {
    if (sel.col === targetColIdx) return false;
    const srcCol = board.columns[sel.col];
    if (!isMovableSpiderRun(srcCol, sel.index)) return false;
    const movingRun = srcCol.slice(sel.index);
    if (movingRun.length === 0) return false;
    if (!canPlaceOnSpiderColumn(movingRun[0], board.columns[targetColIdx])) return false;

    pushHistory(board);
    const next = cloneSpiderBoard(board);
    const taken = next.columns[sel.col].splice(sel.index);
    const rem = next.columns[sel.col];
    if (rem.length > 0 && !rem[rem.length - 1].faceUp) {
      rem[rem.length - 1].faceUp = true;
    }
    next.columns[targetColIdx].push(...taken);

    const swept = sweepSpiderCompletedSuits(next);
    if (swept > 0) {
      foley.winChime();
      setStatusText(`Полная свита от Короля до Туза собрана! Всего свит: ${next.conqueredSuits.length} из 8.`);
    } else {
      foley.cardSnap();
      setStatusText(`Перенос: ${getCardFullNameRu(movingRun[0])} (${movingRun.length} карт).`);
    }

    setBoard(next);
    setSelected(null);
    setMoves((m) => m + 1);
    return true;
  };

  const findBestTargetForSelection = (sel: SpiderSelection): number | null => {
    const srcCol = board.columns[sel.col];
    if (!isMovableSpiderRun(srcCol, sel.index)) return null;
    const head = srcCol[sel.index];

    let bestCol: number | null = null;
    let bestScore = -1;

    for (let c = 0; c < 10; c++) {
      if (c === sel.col) continue;
      const col = board.columns[c];
      if (!canPlaceOnSpiderColumn(head, col)) continue;

      let score = 0;
      if (col.length === 0) {
        if (sel.index === 0) continue; // pointless move from empty base to empty base
        score = 20;
      } else {
        const top = col[col.length - 1];
        score = top.suit === head.suit ? 100 : 50;
      }

      if (score > bestScore) {
        bestScore = score;
        bestCol = c;
      }
    }

    return bestCol;
  };

  const handleSmartMove = () => {
    if (settled || isWon) return;
    if (selected) {
      const target = findBestTargetForSelection(selected);
      if (target !== null) {
        executeSpiderMove(selected, target);
      } else {
        setSelected(null);
        setStatusText('Для выбранной серии нет подходящей колонки.');
      }
      return;
    }

    // Search best constructive move across all 10 columns
    let bestMove: { sel: SpiderSelection; target: number; score: number } | null = null;

    for (let c = 0; c < 10; c++) {
      const col = board.columns[c];
      if (col.length === 0) continue;

      // Find highest valid same-suit run root in column c
      let rootIdx = col.length - 1;
      while (rootIdx > 0 && isMovableSpiderRun(col, rootIdx - 1)) {
        rootIdx--;
      }

      const sel: SpiderSelection = { col: c, index: rootIdx };
      const head = col[rootIdx];
      const prevCard = rootIdx > 0 ? col[rootIdx - 1] : null;
      const alreadyMatchedSameSuit =
        prevCard && prevCard.faceUp && prevCard.suit === head.suit && solVal(prevCard.rank) === solVal(head.rank) + 1;

      for (let t = 0; t < 10; t++) {
        if (t === c) continue;
        const tCol = board.columns[t];
        if (!canPlaceOnSpiderColumn(head, tCol)) continue;

        let score = 0;
        if (tCol.length > 0) {
          const top = tCol[tCol.length - 1];
          if (top.suit === head.suit) {
            score = 120;
          } else if (prevCard && !prevCard.faceUp) {
            score = 80; // uncovers a face-down card
          } else if (!prevCard && tCol.length > 0) {
            score = 65; // frees an empty column
          } else if (!alreadyMatchedSameSuit && (!prevCard || !prevCard.faceUp)) {
            score = 45;
          }
        } else if (rootIdx > 0 && prevCard && !prevCard.faceUp) {
          score = 35; // move onto empty column to uncover face-down card
        }

        if (score > 0 && (!bestMove || score > bestMove.score)) {
          bestMove = { sel, target: t, score };
        }
      }
    }

    if (bestMove) {
      executeSpiderMove(bestMove.sel, bestMove.target);
      return;
    }

    setStatusText('Очевидных ходов по масти нет — попробуйте манёвр через пустую колонку или сдайте ряд.');
  };

  const handleDealRow = () => {
    if (settled || isWon || board.stock.length === 0) return;
    const totalTableauCards = board.columns.reduce((acc, col) => acc + col.length, 0);
    const hasEmptyCol = board.columns.some((col) => col.length === 0);
    if (hasEmptyCol && totalTableauCards >= 10) {
      foley.tap();
      setStatusText('Перед сдачей нового ряда заполните все пустые колонки хотя бы одной картой.');
      return;
    }

    pushHistory(board);
    const next = cloneSpiderBoard(board);
    for (let c = 0; c < 10; c++) {
      const card = next.stock.pop();
      if (card) {
        next.columns[c].push({ ...card, faceUp: true });
      }
    }

    const swept = sweepSpiderCompletedSuits(next);
    if (swept > 0) {
      foley.winChime();
      setStatusText(`Сдан новый ряд и сразу собрана полная свита! Свит: ${next.conqueredSuits.length} из 8.`);
    } else {
      foley.shuffle();
      foley.dealCadence(8, 70);
      setStatusText(`Сдано по 1 карте на каждую колонку. Осталось сдач: ${Math.floor(next.stock.length / 10)}.`);
    }

    setBoard(next);
    setSelected(null);
    setMoves((m) => m + 1);
  };

  const handleColumnCardClick = (colIdx: number, cardIdx: number) => {
    if (settled || isWon) return;
    const col = board.columns[colIdx];
    const card = col[cardIdx];
    if (!card) return;

    if (selected) {
      if (selected.col === colIdx && selected.index === cardIdx) {
        const target = findBestTargetForSelection(selected);
        if (target !== null) executeSpiderMove(selected, target);
        else setSelected(null);
        return;
      }
      if (selected.col !== colIdx) {
        if (executeSpiderMove(selected, colIdx)) return;
      }
    }

    if (!card.faceUp) return;
    if (!isMovableSpiderRun(col, cardIdx)) {
      foley.tap();
      // Select deepest valid tail in that column instead or notify
      setStatusText('Переносить группой можно только одномастную убывающую последовательность.');
      return;
    }

    foley.tap();
    setSelected({ col: colIdx, index: cardIdx });
  };

  const selectedHead =
    selected && isMovableSpiderRun(board.columns[selected.col], selected.index)
      ? board.columns[selected.col][selected.index]
      : null;

  const vpScale = useCardViewportScale();
  const dealsLeft = Math.floor(board.stock.length / 10);
  const dims = getScaledCardDims(cardSize, vpScale);

  return (
    <SalonHudFrame
      gameId="spider"
      stake={stake}
      onChangeStake={onChangeStake}
      onOpenWallet={onOpenWallet}
      activeWager={activeWager}
      settled={settled}
      isWon={isWon}
      winPayoutAmount={winPayout}
      victoryMultiplier={victoryMultiplier}
      progressCurrent={conqueredCount}
      progressTotal={8}
      progressUnitLabel="Собрано свит"
      milestones={milestones}
      moves={moves}
      elapsedSec={elapsedSec}
      canUndo={history.length > 0}
      statusText={statusText}
      onActivateCurrentStake={handleActivateCurrentStake}
      onCashoutMilestone={handleCashoutMilestone}
      onNewDeal={() => startNewDeal(suitMode)}
      onUndo={handleUndo}
      onSmartMove={handleSmartMove}
      modeControls={
        <div className="apple-segmented" style={{ background: 'rgba(255,255,255,0.08)' }}>
          {(
            [
              { mode: 1 as SpiderSuitMode, label: '1 масть ×2.0' },
              { mode: 2 as SpiderSuitMode, label: '2 масти ×3.5' },
              { mode: 4 as SpiderSuitMode, label: '4 масти ×6.0' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.mode}
              type="button"
              className="apple-segment"
              data-active={suitMode === opt.mode}
              onClick={() => {
                if (suitMode !== opt.mode) {
                  setSuitMode(opt.mode);
                  startNewDeal(opt.mode);
                }
              }}
              style={{ fontSize: '0.74rem', padding: '0.26rem 0.58rem' }}
            >
              {opt.label}
            </button>
          ))}
        </div>
      }
    >
      <div
        ref={containerRef}
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem',
          width: '100%',
        }}
      >
        {/* Top Row: Stock Deals (5 × 10) & Conquered Suites Tray (0/8) */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.75rem',
          }}
        >
          {/* Stock Deal Button */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <button
              type="button"
              disabled={dealsLeft === 0 || settled || isWon}
              onClick={handleDealRow}
              className="apple-btn"
              style={{
                padding: '0.45rem 0.88rem',
                fontSize: '0.79rem',
                fontWeight: 600,
                background:
                  dealsLeft > 0
                    ? 'linear-gradient(135deg, rgba(216, 177, 98, 0.25), rgba(168, 125, 48, 0.18))'
                    : 'rgba(255, 255, 255, 0.05)',
                border:
                  dealsLeft > 0
                    ? '1px solid rgba(216, 177, 98, 0.55)'
                    : '1px solid rgba(255, 255, 255, 0.12)',
                color: dealsLeft > 0 ? '#F6E2B3' : 'rgba(250, 246, 238, 0.42)',
                opacity: dealsLeft === 0 ? 0.55 : 1,
              }}
            >
              <IconDeck size={16} color="#D8B162" />
              <span>
                {dealsLeft > 0 ? `Сдать ряд по 10 карт (осталось ${dealsLeft})` : 'Все 5 рядов сданы'}
              </span>
            </button>
          </div>

          {/* Conquered Sets Tray (0/8 собранных свит) */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.75rem', color: 'rgba(250, 246, 238, 0.72)', marginRight: 4 }}>
              <IconLayers size={14} color="#D8B162" /> Собранные свиты ({conqueredCount}/8):
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              {Array.from({ length: 8 }).map((_, idx) => {
                const suit = board.conqueredSuits[idx];
                return (
                  <div
                    key={idx}
                    style={{
                      width: 28,
                      height: 36,
                      borderRadius: 6,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: suit
                        ? 'linear-gradient(160deg, #FDFBF6 0%, #EFE7D4 100%)'
                        : 'rgba(7, 19, 14, 0.42)',
                      border: suit
                        ? '1px solid rgba(216, 177, 98, 0.85)'
                        : '1px dashed rgba(250, 246, 238, 0.2)',
                      boxShadow: suit ? '0 2px 8px rgba(0,0,0,0.28)' : 'none',
                    }}
                  >
                    {suit ? (
                      <>
                        <span
                          style={{
                            fontSize: '0.62rem',
                            fontWeight: 700,
                            lineHeight: 1,
                            color: '#181A1C',
                            fontFamily: 'Georgia, serif',
                          }}
                        >
                          К
                        </span>
                        <SuitPip suit={suit} size={11} fourColor={state.fourColorDeck} />
                      </>
                    ) : (
                      <span style={{ fontSize: '0.6rem', color: 'rgba(250,246,238,0.28)' }}>{idx + 1}</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* 10 Spider Tableau Columns */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(10, minmax(0, 1fr))',
            gap: cardSize === 'xs' ? 4 : 6,
            alignItems: 'start',
          }}
        >
          {board.columns.map((col, colIdx) => {
            const canDrop =
              selectedHead !== null &&
              selected?.col !== colIdx &&
              canPlaceOnSpiderColumn(selectedHead, col);

            return (
              <div
                key={colIdx}
                data-drop-zone={`sp-col-${colIdx}`}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  minHeight: dims.h + 12,
                  borderRadius: dims.radius + 4,
                  padding: '2px 0',
                }}
              >
                {col.length === 0 ? (
                  <BaizeSlot
                    size={cardSize}
                    activeTarget={canDrop}
                    onClick={() => {
                      if (selected) executeSpiderMove(selected, colIdx);
                    }}
                  />
                ) : (
                  col.map((card, cardIdx) => {
                    const isSelectedRun =
                      selected !== null && selected.col === colIdx && cardIdx >= selected.index;
                    const isTopCard = cardIdx === col.length - 1;
                    const movable = Boolean(card.faceUp) && isMovableSpiderRun(col, cardIdx);
                    const marginTop =
                      cardIdx === 0
                        ? 0
                        : getStackMarginTop(Boolean(col[cardIdx - 1].faceUp), col.length, cardSize, vpScale);

                    return (
                      <div
                        key={card.id}
                        style={{
                          marginTop,
                          zIndex: isSelectedRun ? 50 + cardIdx : cardIdx + 1,
                        }}
                      >
                        <PlayingCard
                          card={card}
                          faceUp={Boolean(card.faceUp)}
                          backId={state.equippedBack}
                          locale={state.indexLocale}
                          fourColor={state.fourColorDeck}
                          size={cardSize}
                          selected={isSelectedRun}
                          highlighted={isTopCard && canDrop}
                          dimmed={Boolean(card.faceUp) && !movable && selected === null}
                          draggableZone={movable && !settled && !isWon}
                          onDragStartCard={() => setSelected({ col: colIdx, index: cardIdx })}
                          onDropOnZone={(zoneId) => {
                            if (zoneId.startsWith('sp-col-')) {
                              const tCol = Number(zoneId.replace('sp-col-', ''));
                              if (tCol !== colIdx) executeSpiderMove({ col: colIdx, index: cardIdx }, tCol);
                            }
                          }}
                          onClick={() => handleColumnCardClick(colIdx, cardIdx)}
                        />
                      </div>
                    );
                  })
                )}
              </div>
            );
          })}
        </div>
      </div>
    </SalonHudFrame>
  );
};

/* ==========================================================================
   3. FREECELL — СВОБОДНАЯ ЯЧЕЙКА
   ========================================================================== */

interface FreeCellBoard {
  cascades: Card[][];
  freeCells: (Card | null)[];
  foundations: Record<Suit, Card[]>;
}

type FreeCellSelection =
  | { zone: 'cascade'; col: number; index: number }
  | { zone: 'freecell'; slot: number }
  | { zone: 'foundation'; suit: Suit };

const FREECELL_MILESTONES: MilestoneTier[] = [
  { threshold: 13, multiplier: 0.5, label: '13 карт' },
  { threshold: 26, multiplier: 1.0, label: '26 карт' },
  { threshold: 39, multiplier: 1.6, label: '39 карт' },
];

function createFreeCellBoard(): FreeCellBoard {
  const deck = shuffleCards(createDeck('52')).map((c) => ({ ...c, faceUp: true }));
  const cascades: Card[][] = Array.from({ length: 8 }, () => []);
  deck.forEach((card, idx) => {
    cascades[idx % 8].push(card);
  });

  return {
    cascades,
    freeCells: [null, null, null, null],
    foundations: { spades: [], hearts: [], diamonds: [], clubs: [] },
  };
}

function cloneFreeCellBoard(b: FreeCellBoard): FreeCellBoard {
  return {
    cascades: b.cascades.map((col) => col.map((c) => ({ ...c }))),
    freeCells: b.freeCells.map((c) => (c ? { ...c } : null)),
    foundations: {
      spades: b.foundations.spades.map((c) => ({ ...c })),
      hearts: b.foundations.hearts.map((c) => ({ ...c })),
      diamonds: b.foundations.diamonds.map((c) => ({ ...c })),
      clubs: b.foundations.clubs.map((c) => ({ ...c })),
    },
  };
}

function isValidFreeCellRun(col: Card[], startIdx: number): boolean {
  if (startIdx < 0 || startIdx >= col.length) return false;
  for (let i = startIdx + 1; i < col.length; i++) {
    if (isRedSuit(col[i].suit) === isRedSuit(col[i - 1].suit)) return false;
    if (solVal(col[i].rank) !== solVal(col[i - 1].rank) - 1) return false;
  }
  return true;
}

function getFreeCellMaxSupermove(
  board: FreeCellBoard,
  targetColIsEmpty = false,
  sourceColBecomesEmpty = false
): number {
  const emptyFree = board.freeCells.filter((c) => c === null).length;
  let emptyCascades = board.cascades.filter((col) => col.length === 0).length;
  if (targetColIsEmpty) emptyCascades = Math.max(0, emptyCascades - 1);
  if (sourceColBecomesEmpty) emptyCascades = Math.max(0, emptyCascades);
  return (1 + emptyFree) * Math.pow(2, emptyCascades);
}

function canPlaceOnFreeCellCascade(movingHead: Card, targetCol: Card[]): boolean {
  if (targetCol.length === 0) return true;
  const top = targetCol[targetCol.length - 1];
  return isRedSuit(movingHead.suit) !== isRedSuit(top.suit) && solVal(movingHead.rank) === solVal(top.rank) - 1;
}

function isSafeToAutoHomeFreeCell(card: Card, foundations: Record<Suit, Card[]>): boolean {
  const val = solVal(card.rank);
  if (foundations[card.suit].length + 1 !== val) return false;
  if (val <= 2) return true; // Aces (1) and Twos (2) are always unconditionally safe
  const oppSuits: Suit[] = isRedSuit(card.suit) ? ['spades', 'clubs'] : ['hearts', 'diamonds'];
  const minOpp = Math.min(foundations[oppSuits[0]].length, foundations[oppSuits[1]].length);
  return minOpp >= val - 1;
}

function sweepSafeFreeCellCards(board: FreeCellBoard): number {
  let moved = 0;
  let progress = true;
  while (progress) {
    progress = false;
    for (let s = 0; s < 4; s++) {
      const card = board.freeCells[s];
      if (card && isSafeToAutoHomeFreeCell(card, board.foundations)) {
        board.freeCells[s] = null;
        board.foundations[card.suit].push({ ...card, faceUp: true });
        moved++;
        progress = true;
      }
    }
    for (let c = 0; c < 8; c++) {
      const col = board.cascades[c];
      if (col.length > 0) {
        const top = col[col.length - 1];
        if (isSafeToAutoHomeFreeCell(top, board.foundations)) {
          col.pop();
          board.foundations[top.suit].push({ ...top, faceUp: true });
          moved++;
          progress = true;
        }
      }
    }
  }
  return moved;
}

const FreeCellTable: React.FC<{
  stake: number;
  onChangeStake: (next: number) => void;
  onOpenWallet: () => void;
}> = ({ stake, onChangeStake, onOpenWallet }) => {
  const { state, canAfford, placeWager, settlePayout } = useEconomy();
  const [containerRef, boardWidth] = useContainerWidth(920);
  const cardSize: CardSize = boardWidth >= 1340 ? 'lg' : boardWidth >= 900 ? 'md' : boardWidth < 660 ? 'xs' : 'sm';

  const [board, setBoard] = useState<FreeCellBoard>(() => {
    const initial = createFreeCellBoard();
    sweepSafeFreeCellCards(initial);
    return initial;
  });
  const [history, setHistory] = useState<FreeCellBoard[]>([]);
  const [selected, setSelected] = useState<FreeCellSelection | null>(null);
  const [moves, setMoves] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [activeWager, setActiveWager] = useState<ActiveWager | null>(null);
  const [settled, setSettled] = useState(false);
  const [winPayout, setWinPayout] = useState<number | null>(null);
  const [autoCompleting, setAutoCompleting] = useState(false);
  const [statusText, setStatusText] = useState(
    'Все 52 карты открыты. Используйте 4 свободные ячейки слева для тактических перестроений.'
  );

  const foundationCount =
    board.foundations.spades.length +
    board.foundations.hearts.length +
    board.foundations.diamonds.length +
    board.foundations.clubs.length;

  const isWon = foundationCount === 52;
  const victoryMultiplier = 2.2;

  // Ordered cascades unlock Auto-Complete
  const canAutoComplete = useMemo(() => {
    if (isWon || settled) return false;
    return board.cascades.every((col) =>
      col.every((card, idx) => idx === 0 || solVal(card.rank) <= solVal(col[idx - 1].rank))
    );
  }, [board.cascades, isWon, settled]);

  const maxSupermoveDisplay = useMemo(() => getFreeCellMaxSupermove(board, false), [board]);

  useEffect(() => {
    if ((moves === 0 && !activeWager) || isWon || settled) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [moves, activeWager, isWon, settled]);

  const settledRef = useRef(false);
  useEffect(() => {
    if (isWon && !settledRef.current) {
      settledRef.current = true;
      setSettled(true);
      setAutoCompleting(false);
      foley.winChime();
      if (activeWager) {
        const payout = roundPayout(activeWager.amount * victoryMultiplier, activeWager.mode);
        settlePayout(payout, activeWager.amount, 'Свободная Ячейка', 'Полный сбор ×2.2', activeWager.mode);
        setWinPayout(payout);
        setStatusText(`Свободная Ячейка решена! Выплата: ${formatMoney(payout, activeWager.mode)}.`);
      } else {
        setStatusText('Свободная Ячейка блестяще решена!');
      }
    }
  }, [isWon, activeWager, settlePayout]);

  // Auto-Complete Stepper
  useEffect(() => {
    if (!autoCompleting) return;
    if (foundationCount >= 52) {
      setAutoCompleting(false);
      return;
    }

    const timer = window.setTimeout(() => {
      setBoard((prev) => {
        const next = cloneFreeCellBoard(prev);
        const suitsSorted = [...SUITS].sort(
          (a, b) => next.foundations[a].length - next.foundations[b].length
        );

        for (const suit of suitsSorted) {
          const neededVal = next.foundations[suit].length + 1;
          if (neededVal > 13) continue;

          for (let s = 0; s < 4; s++) {
            const fc = next.freeCells[s];
            if (fc && fc.suit === suit && solVal(fc.rank) === neededVal) {
              next.freeCells[s] = null;
              next.foundations[suit].push({ ...fc, faceUp: true });
              foley.cardSlide();
              return next;
            }
          }

          for (let c = 0; c < 8; c++) {
            const col = next.cascades[c];
            if (col.length > 0) {
              const top = col[col.length - 1];
              if (top.suit === suit && solVal(top.rank) === neededVal) {
                col.pop();
                next.foundations[suit].push({ ...top, faceUp: true });
                foley.cardSlide();
                return next;
              }
            }
          }
        }

        // Fallback direct extraction when cascades are ordered
        for (const suit of suitsSorted) {
          const neededVal = next.foundations[suit].length + 1;
          if (neededVal > 13) continue;
          for (let c = 0; c < 8; c++) {
            const idx = next.cascades[c].findIndex(
              (card) => card.suit === suit && solVal(card.rank) === neededVal
            );
            if (idx !== -1) {
              const [picked] = next.cascades[c].splice(idx, 1);
              next.foundations[suit].push({ ...picked, faceUp: true });
              foley.cardSlide();
              return next;
            }
          }
        }

        return prev;
      });
      setMoves((m) => m + 1);
    }, 50);

    return () => window.clearTimeout(timer);
  }, [autoCompleting, foundationCount]);

  const settleUnfinishedIfAny = useCallback(() => {
    if (activeWager && !settledRef.current) {
      const m = getActiveMilestone(foundationCount, FREECELL_MILESTONES);
      if (m) {
        const payout = roundPayout(activeWager.amount * m.multiplier, activeWager.mode);
        settlePayout(payout, activeWager.amount, 'Свободная Ячейка', `Рубеж ${m.label} (×${m.multiplier})`, activeWager.mode);
      } else if (moves > 0) {
        settlePayout(0, activeWager.amount, 'Свободная Ячейка', 'Новая раздача', activeWager.mode);
      }
    }
  }, [activeWager, foundationCount, moves, settlePayout]);

  const startNewDeal = useCallback(() => {
    settleUnfinishedIfAny();
    foley.shuffle();

    let nextWager: ActiveWager | null = null;
    if (stake > 0 && canAfford(stake)) {
      const ok = placeWager(stake, 'Свободная Ячейка');
      if (ok) nextWager = { amount: stake, mode: state.accountMode };
    }

    const fresh = createFreeCellBoard();
    sweepSafeFreeCellCards(fresh);

    settledRef.current = false;
    setSettled(false);
    setWinPayout(null);
    setAutoCompleting(false);
    setActiveWager(nextWager);
    setBoard(fresh);
    setHistory([]);
    setSelected(null);
    setMoves(0);
    setElapsedSec(0);
    setStatusText(
      nextWager
        ? `Новая партия на ставку ${formatMoney(nextWager.amount, nextWager.mode)}.`
        : 'Раздача открыта в свободном режиме.'
    );
  }, [settleUnfinishedIfAny, stake, canAfford, placeWager, state.accountMode]);

  const handleActivateCurrentStake = () => {
    if (activeWager || moves > 0 || settled) return;
    if (!canAfford(stake)) {
      setStatusText('Недостаточно средств для ставки. Откройте кошелёк салона.');
      onOpenWallet();
      return;
    }
    if (placeWager(stake, 'Свободная Ячейка')) {
      setActiveWager({ amount: stake, mode: state.accountMode });
      setStatusText(`Ставка ${formatMoney(stake, state.accountMode)} принята.`);
    }
  };

  const handleCashoutMilestone = () => {
    if (!activeWager || settledRef.current) return;
    const m = getActiveMilestone(foundationCount, FREECELL_MILESTONES);
    if (!m) return;
    settledRef.current = true;
    setSettled(true);
    const payout = roundPayout(activeWager.amount * m.multiplier, activeWager.mode);
    settlePayout(payout, activeWager.amount, 'Свободная Ячейка', `Рубеж ${m.label} (×${m.multiplier})`, activeWager.mode);
    setStatusText(`Зафиксирован рубеж ${m.label}: ${formatMoney(payout, activeWager.mode)}.`);
  };

  const pushHistory = (snapshot: FreeCellBoard) => {
    setHistory((h) => [...h.slice(-79), cloneFreeCellBoard(snapshot)]);
  };

  const handleUndo = useCallback(() => {
    if (settled || autoCompleting || history.length === 0) return;
    const prev = history[history.length - 1];
    foley.cardSlide();
    setBoard(prev);
    setHistory((h) => h.slice(0, -1));
    setSelected(null);
    setMoves((m) => Math.max(0, m - 1));
    setStatusText('Ход отменён.');
  }, [settled, autoCompleting, history]);

  useCtrlZUndo(handleUndo, history.length > 0 && !settled && !autoCompleting);

  const getSelectedCards = (sel: FreeCellSelection): Card[] => {
    if (sel.zone === 'freecell') {
      const c = board.freeCells[sel.slot];
      return c ? [c] : [];
    }
    if (sel.zone === 'foundation') {
      const pile = board.foundations[sel.suit];
      const top = pile[pile.length - 1];
      return top ? [top] : [];
    }
    return board.cascades[sel.col]?.slice(sel.index) ?? [];
  };

  const executeMoveToFoundation = (sel: FreeCellSelection, suit: Suit): boolean => {
    const cards = getSelectedCards(sel);
    if (cards.length !== 1) return false;
    const card = cards[0];
    if (card.suit !== suit || solVal(card.rank) !== board.foundations[suit].length + 1) return false;

    pushHistory(board);
    const next = cloneFreeCellBoard(board);
    if (sel.zone === 'freecell') next.freeCells[sel.slot] = null;
    else if (sel.zone === 'foundation') next.foundations[sel.suit].pop();
    else next.cascades[sel.col].pop();

    next.foundations[suit].push({ ...card, faceUp: true });
    const autoMoved = sweepSafeFreeCellCards(next);
    foley.cardSnap();
    setBoard(next);
    setSelected(null);
    setMoves((m) => m + 1);
    setStatusText(
      autoMoved > 0
        ? `${getCardFullNameRu(card)} в доме (+${autoMoved} безопасно автособрано).`
        : `${getCardFullNameRu(card)} отправлена в базовый дом.`
    );
    return true;
  };

  const executeMoveToFreeCell = (sel: FreeCellSelection, slot: number): boolean => {
    if (board.freeCells[slot] !== null) return false;
    const cards = getSelectedCards(sel);
    if (cards.length !== 1) return false;
    if (sel.zone === 'freecell' && sel.slot === slot) return false;

    pushHistory(board);
    const next = cloneFreeCellBoard(board);
    const card = cards[0];
    if (sel.zone === 'freecell') next.freeCells[sel.slot] = null;
    else if (sel.zone === 'foundation') next.foundations[sel.suit].pop();
    else next.cascades[sel.col].pop();

    next.freeCells[slot] = { ...card, faceUp: true };
    sweepSafeFreeCellCards(next);
    foley.cardSnap();
    setBoard(next);
    setSelected(null);
    setMoves((m) => m + 1);
    setStatusText(`${getCardFullNameRu(card)} помещена в свободную ячейку.`);
    return true;
  };

  const executeMoveToCascade = (sel: FreeCellSelection, targetColIdx: number): boolean => {
    if (sel.zone === 'cascade' && sel.col === targetColIdx) return false;
    const cards = getSelectedCards(sel);
    if (cards.length === 0) return false;
    if (sel.zone === 'cascade' && !isValidFreeCellRun(board.cascades[sel.col], sel.index)) return false;

    const targetCol = board.cascades[targetColIdx];
    if (!canPlaceOnFreeCellCascade(cards[0], targetCol)) return false;

    const maxAllowed = getFreeCellMaxSupermove(board, targetCol.length === 0);
    if (cards.length > maxAllowed) {
      foley.tap();
      setStatusText(
        `Для переноса ${cards.length} карт требуется больше свободных ячеек (сейчас лимит: ${maxAllowed}).`
      );
      return false;
    }

    pushHistory(board);
    const next = cloneFreeCellBoard(board);
    if (sel.zone === 'freecell') next.freeCells[sel.slot] = null;
    else if (sel.zone === 'foundation') next.foundations[sel.suit].pop();
    else next.cascades[sel.col].splice(sel.index);

    next.cascades[targetColIdx].push(...cards.map((c) => ({ ...c, faceUp: true })));
    const autoMoved = sweepSafeFreeCellCards(next);
    foley.cardSnap();
    setBoard(next);
    setSelected(null);
    setMoves((m) => m + 1);
    setStatusText(
      autoMoved > 0
        ? `Перенос ${getCardFullNameRu(cards[0])} (+${autoMoved} карт автособрано в дома).`
        : `Перенос: ${getCardFullNameRu(cards[0])}.`
    );
    return true;
  };

  const trySmartMoveForSelection = (sel: FreeCellSelection): boolean => {
    const cards = getSelectedCards(sel);
    if (cards.length === 0) return false;
    const head = cards[0];

    // 1. Foundation
    if (cards.length === 1 && sel.zone !== 'foundation') {
      if (solVal(head.rank) === board.foundations[head.suit].length + 1) {
        return executeMoveToFoundation(sel, head.suit);
      }
    }

    // 2. Non-empty cascade
    for (let c = 0; c < 8; c++) {
      if (sel.zone === 'cascade' && sel.col === c) continue;
      if (board.cascades[c].length > 0 && canPlaceOnFreeCellCascade(head, board.cascades[c])) {
        const maxAllowed = getFreeCellMaxSupermove(board, false);
        if (cards.length <= maxAllowed) return executeMoveToCascade(sel, c);
      }
    }

    // 3. Empty cascade (unless moving entire single-root column to another empty column)
    for (let c = 0; c < 8; c++) {
      if (sel.zone === 'cascade' && sel.col === c) continue;
      if (sel.zone === 'cascade' && sel.index === 0 && board.cascades[c].length === 0) continue;
      if (board.cascades[c].length === 0) {
        const maxAllowed = getFreeCellMaxSupermove(board, true);
        if (cards.length <= maxAllowed) return executeMoveToCascade(sel, c);
      }
    }

    // 4. Empty FreeCell (only from cascade when single card)
    if (cards.length === 1 && sel.zone === 'cascade') {
      const emptySlot = board.freeCells.findIndex((fc) => fc === null);
      if (emptySlot !== -1) return executeMoveToFreeCell(sel, emptySlot);
    }

    return false;
  };

  const handleGlobalSmartMove = () => {
    if (settled || isWon || autoCompleting) return;
    if (selected) {
      if (!trySmartMoveForSelection(selected)) {
        setSelected(null);
        setStatusText('Для выбранной карты нет выгодного автохода.');
      }
      return;
    }

    // 1. Any card directly to Foundation
    for (let s = 0; s < 4; s++) {
      const fc = board.freeCells[s];
      if (fc && solVal(fc.rank) === board.foundations[fc.suit].length + 1) {
        executeMoveToFoundation({ zone: 'freecell', slot: s }, fc.suit);
        return;
      }
    }
    for (let c = 0; c < 8; c++) {
      const col = board.cascades[c];
      if (col.length > 0) {
        const top = col[col.length - 1];
        if (solVal(top.rank) === board.foundations[top.suit].length + 1) {
          executeMoveToFoundation({ zone: 'cascade', col: c, index: col.length - 1 }, top.suit);
          return;
        }
      }
    }

    // 2. Move FreeCell card back onto a non-empty cascade
    for (let s = 0; s < 4; s++) {
      const fc = board.freeCells[s];
      if (!fc) continue;
      for (let c = 0; c < 8; c++) {
        if (board.cascades[c].length > 0 && canPlaceOnFreeCellCascade(fc, board.cascades[c])) {
          executeMoveToCascade({ zone: 'freecell', slot: s }, c);
          return;
        }
      }
    }

    // 3. Build alternating cascade onto non-empty cascade
    for (let c = 0; c < 8; c++) {
      const col = board.cascades[c];
      if (col.length === 0) continue;
      let root = col.length - 1;
      while (root > 0 && isValidFreeCellRun(col, root - 1)) root--;
      const runLen = col.length - root;
      const head = col[root];
      for (let t = 0; t < 8; t++) {
        if (t === c || board.cascades[t].length === 0) continue;
        if (canPlaceOnFreeCellCascade(head, board.cascades[t]) && runLen <= getFreeCellMaxSupermove(board, false)) {
          executeMoveToCascade({ zone: 'cascade', col: c, index: root }, t);
          return;
        }
      }
    }

    setStatusText('Прямых ходов не найдено — задействуйте свободные ячейки.');
  };

  const vpScale = useCardViewportScale();
  const selectedCards = selected ? getSelectedCards(selected) : [];
  const selectedHead = selectedCards[0] ?? null;
  const dims = getScaledCardDims(cardSize, vpScale);

  return (
    <SalonHudFrame
      gameId="freecell"
      stake={stake}
      onChangeStake={onChangeStake}
      onOpenWallet={onOpenWallet}
      activeWager={activeWager}
      settled={settled}
      isWon={isWon}
      winPayoutAmount={winPayout}
      victoryMultiplier={victoryMultiplier}
      progressCurrent={foundationCount}
      progressTotal={52}
      progressUnitLabel="В домах"
      milestones={FREECELL_MILESTONES}
      moves={moves}
      elapsedSec={elapsedSec}
      canUndo={history.length > 0}
      canAutoComplete={canAutoComplete}
      autoCompleting={autoCompleting}
      statusText={statusText}
      onActivateCurrentStake={handleActivateCurrentStake}
      onCashoutMilestone={handleCashoutMilestone}
      onNewDeal={startNewDeal}
      onUndo={handleUndo}
      onSmartMove={handleGlobalSmartMove}
      onAutoComplete={() => {
        foley.winChime();
        setSelected(null);
        setAutoCompleting(true);
      }}
      modeControls={
        <span
          className="tabular"
          style={{
            padding: '0.26rem 0.65rem',
            borderRadius: 10,
            background: 'rgba(216, 177, 98, 0.15)',
            border: '1px solid rgba(216, 177, 98, 0.35)',
            color: '#F3D592',
            fontSize: '0.75rem',
            fontWeight: 600,
          }}
        >
          Макс. перенос серии: {maxSupermoveDisplay}
        </span>
      }
    >
      <div
        ref={containerRef}
        style={{
          maxWidth: 1440,
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '1.15rem',
        }}
      >
        {/* Top Row: 4 Free Cells (left) & 4 Suit Foundations (right) */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.75rem',
          }}
        >
          {/* 4 Free Cells */}
          <div style={{ display: 'flex', alignItems: 'center', gap: cardSize === 'xs' ? 5 : 8 }}>
            {board.freeCells.map((card, slot) => {
              const isSel = selected?.zone === 'freecell' && selected.slot === slot;
              const canDrop = card === null && selectedCards.length === 1;

              return (
                <div key={`fc-${slot}`} data-drop-zone={`fc-cell-${slot}`} style={{ borderRadius: dims.radius }}>
                  {card ? (
                    <PlayingCard
                      card={card}
                      faceUp
                      backId={state.equippedBack}
                      locale={state.indexLocale}
                      fourColor={state.fourColorDeck}
                      size={cardSize}
                      selected={isSel}
                      draggableZone={!settled && !isWon && !autoCompleting}
                      onDragStartCard={() => setSelected({ zone: 'freecell', slot })}
                      onDropOnZone={(zoneId) => {
                        const src: FreeCellSelection = { zone: 'freecell', slot };
                        if (zoneId.startsWith('fc-col-')) executeMoveToCascade(src, Number(zoneId.replace('fc-col-', '')));
                        else if (zoneId.startsWith('fc-found-')) executeMoveToFoundation(src, zoneId.replace('fc-found-', '') as Suit);
                        else if (zoneId.startsWith('fc-cell-')) {
                          const targetSlot = Number(zoneId.replace('fc-cell-', ''));
                          if (targetSlot !== slot) executeMoveToFreeCell(src, targetSlot);
                        }
                      }}
                      onClick={() => {
                        if (settled || isWon || autoCompleting) return;
                        if (isSel) {
                          if (!trySmartMoveForSelection(selected)) setSelected(null);
                          return;
                        }
                        foley.tap();
                        setSelected({ zone: 'freecell', slot });
                      }}
                    />
                  ) : (
                    <BaizeSlot
                      size={cardSize}
                      label="Ячейка"
                      activeTarget={canDrop}
                      onClick={() => {
                        if (selected && !settled && !isWon && !autoCompleting) {
                          executeMoveToFreeCell(selected, slot);
                        }
                      }}
                    />
                  )}
                </div>
              );
            })}
          </div>

          {/* 4 Suit Foundations */}
          <div style={{ display: 'flex', alignItems: 'center', gap: cardSize === 'xs' ? 5 : 8 }}>
            {SUITS.map((suit) => {
              const pile = board.foundations[suit];
              const top = pile[pile.length - 1];
              const canDrop =
                selectedCards.length === 1 &&
                selectedHead !== null &&
                selectedHead.suit === suit &&
                solVal(selectedHead.rank) === pile.length + 1;
              const isSel = selected?.zone === 'foundation' && selected.suit === suit;

              return (
                <div key={suit} data-drop-zone={`fc-found-${suit}`} style={{ borderRadius: dims.radius }}>
                  {top ? (
                    <PlayingCard
                      card={top}
                      faceUp
                      backId={state.equippedBack}
                      locale={state.indexLocale}
                      fourColor={state.fourColorDeck}
                      size={cardSize}
                      selected={isSel}
                      highlighted={canDrop}
                      onClick={() => {
                        if (settled || isWon || autoCompleting) return;
                        if (selected && executeMoveToFoundation(selected, suit)) return;
                        foley.tap();
                        setSelected({ zone: 'foundation', suit });
                      }}
                    />
                  ) : (
                    <BaizeSlot
                      size={cardSize}
                      suit={suit}
                      fourColor={state.fourColorDeck}
                      label="Туз"
                      activeTarget={canDrop}
                      onClick={() => {
                        if (selected && !settled && !isWon && !autoCompleting) {
                          executeMoveToFoundation(selected, suit);
                        }
                      }}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* 8 FreeCell Cascades */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(8, minmax(0, 1fr))',
            gap: cardSize === 'xs' ? 5 : 8,
            alignItems: 'start',
          }}
        >
          {board.cascades.map((col, colIdx) => {
            const maxAllowed = getFreeCellMaxSupermove(board, col.length === 0);
            const canDrop =
              selectedHead !== null &&
              !(selected?.zone === 'cascade' && selected.col === colIdx) &&
              selectedCards.length <= maxAllowed &&
              canPlaceOnFreeCellCascade(selectedHead, col);

            return (
              <div
                key={colIdx}
                data-drop-zone={`fc-col-${colIdx}`}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  minHeight: dims.h + 14,
                  borderRadius: dims.radius + 4,
                  padding: '2px 0',
                }}
              >
                {col.length === 0 ? (
                  <BaizeSlot
                    size={cardSize}
                    activeTarget={canDrop}
                    onClick={() => {
                      if (selected && !settled && !isWon && !autoCompleting) {
                        executeMoveToCascade(selected, colIdx);
                      }
                    }}
                  />
                ) : (
                  col.map((card, cardIdx) => {
                    const isSelectedRun =
                      selected?.zone === 'cascade' &&
                      selected.col === colIdx &&
                      cardIdx >= selected.index;
                    const isTopCard = cardIdx === col.length - 1;
                    const validSubRun = isValidFreeCellRun(col, cardIdx);
                    const marginTop = cardIdx === 0 ? 0 : getStackMarginTop(true, col.length, cardSize, vpScale);

                    return (
                      <div
                        key={card.id}
                        style={{
                          marginTop,
                          zIndex: isSelectedRun ? 45 + cardIdx : cardIdx + 1,
                        }}
                      >
                        <PlayingCard
                          card={card}
                          faceUp
                          backId={state.equippedBack}
                          locale={state.indexLocale}
                          fourColor={state.fourColorDeck}
                          size={cardSize}
                          selected={isSelectedRun}
                          highlighted={isTopCard && canDrop}
                          draggableZone={validSubRun && !settled && !isWon && !autoCompleting}
                          onDragStartCard={() => setSelected({ zone: 'cascade', col: colIdx, index: cardIdx })}
                          onDropOnZone={(zoneId) => {
                            const src: FreeCellSelection = { zone: 'cascade', col: colIdx, index: cardIdx };
                            if (zoneId.startsWith('fc-col-')) {
                              const tCol = Number(zoneId.replace('fc-col-', ''));
                              if (tCol !== colIdx) executeMoveToCascade(src, tCol);
                            } else if (zoneId.startsWith('fc-cell-')) {
                              executeMoveToFreeCell(src, Number(zoneId.replace('fc-cell-', '')));
                            } else if (zoneId.startsWith('fc-found-')) {
                              executeMoveToFoundation(src, zoneId.replace('fc-found-', '') as Suit);
                            }
                          }}
                          onClick={() => {
                            if (settled || isWon || autoCompleting) return;
                            if (selected) {
                              if (
                                selected.zone === 'cascade' &&
                                selected.col === colIdx &&
                                selected.index === cardIdx
                              ) {
                                if (!trySmartMoveForSelection(selected)) setSelected(null);
                                return;
                              }
                              if (!(selected.zone === 'cascade' && selected.col === colIdx)) {
                                if (executeMoveToCascade(selected, colIdx)) return;
                              }
                            }
                            if (!validSubRun) {
                              foley.tap();
                              setStatusText(
                                'Переносить группой можно только чередующиеся по цвету убывающие карты.'
                              );
                              return;
                            }
                            foley.tap();
                            setSelected({ zone: 'cascade', col: colIdx, index: cardIdx });
                          }}
                        />
                      </div>
                    );
                  })
                )}
              </div>
            );
          })}
        </div>
      </div>
    </SalonHudFrame>
  );
};

/* ==========================================================================
   4. PYRAMID 13 — ПИРАМИДА 13 (ТУЗ–КОРОЛЬ)
   ========================================================================== */

interface PyramidBoard {
  pyramid: (Card | null)[][]; // 7 rows (0..6), row r has r+1 cards
  stock: Card[];              // top card stock[stock.length - 1] is open & pairable
  waste: Card[];              // top card waste[waste.length - 1] is open & pairable
  recyclesUsed: number;       // max 2 recycles (3 full passes)
}

type PyramidLocation =
  | { zone: 'pyramid'; row: number; col: number }
  | { zone: 'stock' }
  | { zone: 'waste' };

const PYRAMID_MILESTONES: MilestoneTier[] = [
  { threshold: 10, multiplier: 0.5, label: '10 карт' },
  { threshold: 18, multiplier: 1.1, label: '18 карт' },
  { threshold: 24, multiplier: 1.7, label: '24 карты' },
];

function createPyramidBoard(): PyramidBoard {
  const deck = shuffleCards(createDeck('52')).map((c) => ({ ...c, faceUp: true }));
  const pyramid: (Card | null)[][] = [];
  let cursor = 0;

  for (let r = 0; r < 7; r++) {
    const row: (Card | null)[] = [];
    for (let c = 0; c <= r; c++) {
      row.push({ ...deck[cursor++], faceUp: true });
    }
    pyramid.push(row);
  }

  const stock = deck.slice(cursor).map((c) => ({ ...c, faceUp: true }));
  return {
    pyramid,
    stock,
    waste: [],
    recyclesUsed: 0,
  };
}

function clonePyramidBoard(b: PyramidBoard): PyramidBoard {
  return {
    pyramid: b.pyramid.map((row) => row.map((c) => (c ? { ...c } : null))),
    stock: b.stock.map((c) => ({ ...c })),
    waste: b.waste.map((c) => ({ ...c })),
    recyclesUsed: b.recyclesUsed,
  };
}

function isPyramidCardUncovered(pyramid: (Card | null)[][], r: number, c: number): boolean {
  if (!pyramid[r]?.[c]) return false;
  if (r === 6) return true;
  return pyramid[r + 1][c] === null && pyramid[r + 1][c + 1] === null;
}

function isSamePyramidLoc(a: PyramidLocation, b: PyramidLocation): boolean {
  if (a.zone !== b.zone) return false;
  if (a.zone === 'pyramid' && b.zone === 'pyramid') {
    return a.row === b.row && a.col === b.col;
  }
  return true;
}

function getCardAtPyramidLoc(b: PyramidBoard, loc: PyramidLocation): Card | null {
  if (loc.zone === 'pyramid') {
    if (!isPyramidCardUncovered(b.pyramid, loc.row, loc.col)) return null;
    return b.pyramid[loc.row][loc.col];
  }
  if (loc.zone === 'stock') return b.stock[b.stock.length - 1] ?? null;
  return b.waste[b.waste.length - 1] ?? null;
}

function removePyramidLoc(b: PyramidBoard, loc: PyramidLocation) {
  if (loc.zone === 'pyramid') b.pyramid[loc.row][loc.col] = null;
  else if (loc.zone === 'stock') b.stock.pop();
  else b.waste.pop();
}

const PyramidTable: React.FC<{
  stake: number;
  onChangeStake: (next: number) => void;
  onOpenWallet: () => void;
}> = ({ stake, onChangeStake, onOpenWallet }) => {
  const { state, canAfford, placeWager, settlePayout } = useEconomy();
  const [containerRef, boardWidth] = useContainerWidth(920);
  const cardSize: CardSize = boardWidth >= 980 ? 'md' : boardWidth < 620 ? 'xs' : 'sm';

  const [board, setBoard] = useState<PyramidBoard>(() => createPyramidBoard());
  const [history, setHistory] = useState<PyramidBoard[]>([]);
  const [selected, setSelected] = useState<PyramidLocation | null>(null);
  const [moves, setMoves] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [activeWager, setActiveWager] = useState<ActiveWager | null>(null);
  const [settled, setSettled] = useState(false);
  const [winPayout, setWinPayout] = useState<number | null>(null);
  const [statusText, setStatusText] = useState(
    'Соединяйте открытые карты парами в сумму 13 (Туз = 1, В = 11, Д = 12). Король (13) снимается одним нажатием!'
  );

  const pyramidRemaining = useMemo(
    () => board.pyramid.reduce((sum, row) => sum + row.filter((c) => c !== null).length, 0),
    [board.pyramid]
  );
  const clearedPyramidCards = 28 - pyramidRemaining;
  const isWon = pyramidRemaining === 0;
  const victoryMultiplier = 2.8;

  useEffect(() => {
    if ((moves === 0 && !activeWager) || isWon || settled) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [moves, activeWager, isWon, settled]);

  const settledRef = useRef(false);
  useEffect(() => {
    if (isWon && !settledRef.current) {
      settledRef.current = true;
      setSettled(true);
      foley.winChime();
      if (activeWager) {
        const payout = roundPayout(activeWager.amount * victoryMultiplier, activeWager.mode);
        settlePayout(payout, activeWager.amount, 'Пирамида 13', 'Вершина покорена ×2.8', activeWager.mode);
        setWinPayout(payout);
        setStatusText(`Пирамида полностью разобрана! Выплата салона: ${formatMoney(payout, activeWager.mode)}.`);
      } else {
        setStatusText('Вершина Пирамиды покорена! Все 28 карт сняты.');
      }
    }
  }, [isWon, activeWager, settlePayout]);

  const settleUnfinishedIfAny = useCallback(() => {
    if (activeWager && !settledRef.current) {
      const m = getActiveMilestone(clearedPyramidCards, PYRAMID_MILESTONES);
      if (m) {
        const payout = roundPayout(activeWager.amount * m.multiplier, activeWager.mode);
        settlePayout(payout, activeWager.amount, 'Пирамида 13', `Рубеж ${m.label} (×${m.multiplier})`, activeWager.mode);
      } else if (moves > 0) {
        settlePayout(0, activeWager.amount, 'Пирамида 13', 'Новая раздача', activeWager.mode);
      }
    }
  }, [activeWager, clearedPyramidCards, moves, settlePayout]);

  const startNewDeal = useCallback(() => {
    settleUnfinishedIfAny();
    foley.shuffle();

    let nextWager: ActiveWager | null = null;
    if (stake > 0 && canAfford(stake)) {
      const ok = placeWager(stake, 'Пирамида 13');
      if (ok) nextWager = { amount: stake, mode: state.accountMode };
    }

    settledRef.current = false;
    setSettled(false);
    setWinPayout(null);
    setActiveWager(nextWager);
    setBoard(createPyramidBoard());
    setHistory([]);
    setSelected(null);
    setMoves(0);
    setElapsedSec(0);
    setStatusText(
      nextWager
        ? `Пирамида разложена на ставку ${formatMoney(nextWager.amount, nextWager.mode)}.`
        : 'Пирамида разложена в свободном режиме.'
    );
  }, [settleUnfinishedIfAny, stake, canAfford, placeWager, state.accountMode]);

  const handleActivateCurrentStake = () => {
    if (activeWager || moves > 0 || settled) return;
    if (!canAfford(stake)) {
      setStatusText('Недостаточно средств для ставки. Откройте кошелёк салона.');
      onOpenWallet();
      return;
    }
    if (placeWager(stake, 'Пирамида 13')) {
      setActiveWager({ amount: stake, mode: state.accountMode });
      setStatusText(`Ставка ${formatMoney(stake, state.accountMode)} принята.`);
    }
  };

  const handleCashoutMilestone = () => {
    if (!activeWager || settledRef.current) return;
    const m = getActiveMilestone(clearedPyramidCards, PYRAMID_MILESTONES);
    if (!m) return;
    settledRef.current = true;
    setSettled(true);
    const payout = roundPayout(activeWager.amount * m.multiplier, activeWager.mode);
    settlePayout(payout, activeWager.amount, 'Пирамида 13', `Рубеж ${m.label} (×${m.multiplier})`, activeWager.mode);
    setStatusText(`Выплата по рубежу (${m.label}): ${formatMoney(payout, activeWager.mode)}.`);
  };

  const pushHistory = (snapshot: PyramidBoard) => {
    setHistory((h) => [...h.slice(-79), clonePyramidBoard(snapshot)]);
  };

  const handleUndo = useCallback(() => {
    if (settled || history.length === 0) return;
    const prev = history[history.length - 1];
    foley.cardSlide();
    setBoard(prev);
    setHistory((h) => h.slice(0, -1));
    setSelected(null);
    setMoves((m) => Math.max(0, m - 1));
    setStatusText('Ход отменён.');
  }, [settled, history]);

  useCtrlZUndo(handleUndo, history.length > 0 && !settled);

  const getAllAvailableLocations = (b: PyramidBoard = board): { loc: PyramidLocation; card: Card }[] => {
    const list: { loc: PyramidLocation; card: Card }[] = [];
    for (let r = 6; r >= 0; r--) {
      for (let c = 0; c <= r; c++) {
        if (isPyramidCardUncovered(b.pyramid, r, c) && b.pyramid[r][c]) {
          list.push({ loc: { zone: 'pyramid', row: r, col: c }, card: b.pyramid[r][c]! });
        }
      }
    }
    if (b.waste.length > 0) {
      list.push({ loc: { zone: 'waste' }, card: b.waste[b.waste.length - 1] });
    }
    if (b.stock.length > 0) {
      list.push({ loc: { zone: 'stock' }, card: b.stock[b.stock.length - 1] });
    }
    return list;
  };

  const clearSingleKing = (loc: PyramidLocation, card: Card) => {
    pushHistory(board);
    const next = clonePyramidBoard(board);
    removePyramidLoc(next, loc);
    foley.cardSnap();
    setBoard(next);
    setSelected(null);
    setMoves((m) => m + 1);
    setStatusText(`${getCardFullNameRu(card)} (13 очков) снят в одиночку!`);
  };

  const clearPair = (locA: PyramidLocation, cardA: Card, locB: PyramidLocation, cardB: Card) => {
    pushHistory(board);
    const next = clonePyramidBoard(board);
    removePyramidLoc(next, locA);
    removePyramidLoc(next, locB);
    foley.cardSnap();
    setBoard(next);
    setSelected(null);
    setMoves((m) => m + 1);
    setStatusText(
      `Пара 13 снята: ${getRankNameRu(cardA.rank)} (${solVal(cardA.rank)}) + ${getRankNameRu(cardB.rank)} (${solVal(cardB.rank)}).`
    );
  };

  const handleCardLocationClick = (loc: PyramidLocation) => {
    if (settled || isWon) return;
    const clickedCard = getCardAtPyramidLoc(board, loc);
    if (!clickedCard) {
      foley.tap();
      setStatusText('Эта карта ещё перекрыта нижним рядом пирамиды.');
      return;
    }

    // Uncovered King (13) ALWAYS clears solo immediately!
    if (solVal(clickedCard.rank) === 13) {
      clearSingleKing(loc, clickedCard);
      return;
    }

    if (!selected) {
      foley.tap();
      setSelected(loc);
      const needed = 13 - solVal(clickedCard.rank);
      setStatusText(
        `Выбрана ${getCardFullNameRu(clickedCard)} (${solVal(clickedCard.rank)}) — выберите пару достоинством ${needed} (${getRankNameRu(solRankByValue(needed))}).`
      );
      return;
    }

    const firstCard = getCardAtPyramidLoc(board, selected);
    if (!firstCard) {
      setSelected(loc);
      return;
    }

    // Double-click / second click on same card -> auto-pair if partner is available
    if (isSamePyramidLoc(selected, loc)) {
      const needed = 13 - solVal(clickedCard.rank);
      const partner = getAllAvailableLocations().find(
        (item) => !isSamePyramidLoc(item.loc, loc) && solVal(item.card.rank) === needed
      );
      if (partner) {
        clearPair(loc, clickedCard, partner.loc, partner.card);
      } else {
        setSelected(null);
        setStatusText('Выбор снят.');
      }
      return;
    }

    if (solVal(firstCard.rank) + solVal(clickedCard.rank) === 13) {
      clearPair(selected, firstCard, loc, clickedCard);
      return;
    }

    foley.tap();
    setSelected(loc);
    const needed = 13 - solVal(clickedCard.rank);
    setStatusText(
      `Сумма не равна 13. Выбрана ${getCardFullNameRu(clickedCard)} (${solVal(clickedCard.rank)}) — нужна пара на ${needed} (${getRankNameRu(solRankByValue(needed))}).`
    );
  };

  const handleCycleStock = () => {
    if (settled || isWon) return;
    setSelected(null);
    if (board.stock.length > 0) {
      pushHistory(board);
      const next = clonePyramidBoard(board);
      const card = next.stock.pop();
      if (card) next.waste.push({ ...card, faceUp: true });
      foley.cardSlide();
      setBoard(next);
      setMoves((m) => m + 1);
      setStatusText('Открыта следующая карта резерва.');
    } else if (board.waste.length > 0) {
      if (board.recyclesUsed >= 2) {
        foley.tap();
        setStatusText('Использованы все 3 прохода резервной колоды.');
        return;
      }
      pushHistory(board);
      const next = clonePyramidBoard(board);
      next.stock = next.waste.reverse().map((c) => ({ ...c, faceUp: true }));
      next.waste = [];
      next.recyclesUsed += 1;
      foley.shuffle();
      setBoard(next);
      setMoves((m) => m + 1);
      setStatusText(`Резерв перевёрнут (проход ${next.recyclesUsed + 1} из 3).`);
    }
  };

  const handleSmartMove = () => {
    if (settled || isWon) return;
    const avail = getAllAvailableLocations();

    // 1. Any uncovered King (prefer pyramid Kings first)
    const king = avail.find((item) => solVal(item.card.rank) === 13);
    if (king) {
      clearSingleKing(king.loc, king.card);
      return;
    }

    // 2. If user selected a card, pair it
    if (selected) {
      const selCard = getCardAtPyramidLoc(board, selected);
      if (selCard) {
        const needed = 13 - solVal(selCard.rank);
        const partner = avail.find(
          (item) => !isSamePyramidLoc(item.loc, selected) && solVal(item.card.rank) === needed
        );
        if (partner) {
          clearPair(selected, selCard, partner.loc, partner.card);
          return;
        }
      }
    }

    // 3. Any pair involving at least one pyramid card first, then stock+waste
    for (let i = 0; i < avail.length; i++) {
      for (let j = i + 1; j < avail.length; j++) {
        if (solVal(avail[i].card.rank) + solVal(avail[j].card.rank) === 13) {
          if (avail[i].loc.zone === 'pyramid' || avail[j].loc.zone === 'pyramid') {
            clearPair(avail[i].loc, avail[i].card, avail[j].loc, avail[j].card);
            return;
          }
        }
      }
    }
    for (let i = 0; i < avail.length; i++) {
      for (let j = i + 1; j < avail.length; j++) {
        if (solVal(avail[i].card.rank) + solVal(avail[j].card.rank) === 13) {
          clearPair(avail[i].loc, avail[i].card, avail[j].loc, avail[j].card);
          return;
        }
      }
    }

    // 4. Cycle reserve
    if (board.stock.length > 0 || (board.waste.length > 0 && board.recyclesUsed < 2)) {
      handleCycleStock();
      return;
    }

    setStatusText('Доступных пар с суммой 13 больше не осталось.');
  };

  const selectedCard = selected ? getCardAtPyramidLoc(board, selected) : null;
  const neededPartnerVal = selectedCard ? 13 - solVal(selectedCard.rank) : null;

  const vpScale = useCardViewportScale();
  const dims = getScaledCardDims(cardSize, vpScale);
  const stepX = Math.round(dims.w * 1.12);
  const stepY = Math.round(dims.h * 0.365);
  const pyramidWidth = 6 * stepX + dims.w;
  const pyramidHeight = 6 * stepY + dims.h;

  const stockTop = board.stock[board.stock.length - 1] ?? null;
  const wasteTop = board.waste[board.waste.length - 1] ?? null;

  return (
    <SalonHudFrame
      gameId="pyramid-13"
      stake={stake}
      onChangeStake={onChangeStake}
      onOpenWallet={onOpenWallet}
      activeWager={activeWager}
      settled={settled}
      isWon={isWon}
      winPayoutAmount={winPayout}
      victoryMultiplier={victoryMultiplier}
      progressCurrent={clearedPyramidCards}
      progressTotal={28}
      progressUnitLabel="Снято с пирамиды"
      milestones={PYRAMID_MILESTONES}
      moves={moves}
      elapsedSec={elapsedSec}
      canUndo={history.length > 0}
      statusText={statusText}
      onActivateCurrentStake={handleActivateCurrentStake}
      onCashoutMilestone={handleCashoutMilestone}
      onNewDeal={startNewDeal}
      onUndo={handleUndo}
      onSmartMove={handleSmartMove}
      modeControls={
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
          <span
            className="tabular"
            style={{
              padding: '0.26rem 0.62rem',
              borderRadius: 10,
              background: 'rgba(255, 255, 255, 0.07)',
              fontSize: '0.75rem',
              color: 'rgba(250, 246, 238, 0.85)',
            }}
          >
            Проход резерва: {board.recyclesUsed + 1}/3
          </span>
          {selectedCard && neededPartnerVal !== null && (
            <span
              className="tabular"
              style={{
                padding: '0.26rem 0.65rem',
                borderRadius: 10,
                background: 'rgba(216, 177, 98, 0.2)',
                border: '1px solid rgba(216, 177, 98, 0.5)',
                color: '#F5DFA8',
                fontSize: '0.75rem',
                fontWeight: 600,
              }}
            >
              Нужна пара: {getRankNameRu(solRankByValue(neededPartnerVal))} ({neededPartnerVal})
            </span>
          )}
        </div>
      }
    >
      <div
        className="pyramid-board"
        ref={containerRef}
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '1.25rem',
          width: '100%',
        }}
      >
        {/* 7-Row Centered Overlapping Pyramid */}
        <div
          style={{
            position: 'relative',
            width: pyramidWidth,
            height: pyramidHeight,
            maxWidth: '100%',
          }}
        >
          {board.pyramid.map((row, r) =>
            row.map((card, c) => {
              if (!card) return null;
              const uncovered = isPyramidCardUncovered(board.pyramid, r, c);
              const isSel =
                selected?.zone === 'pyramid' && selected.row === r && selected.col === c;
              const isPartnerMatch =
                uncovered &&
                !isSel &&
                neededPartnerVal !== null &&
                solVal(card.rank) === neededPartnerVal;

              const centerX = pyramidWidth / 2 - dims.w / 2 + (c - r / 2) * stepX;
              const topY = r * stepY;

              return (
                <div
                  key={card.id}
                  style={{
                    position: 'absolute',
                    left: centerX,
                    top: topY,
                    zIndex: isSel ? 60 : 10 + r,
                  }}
                >
                  <PlayingCard
                    card={card}
                    faceUp
                    backId={state.equippedBack}
                    locale={state.indexLocale}
                    fourColor={state.fourColorDeck}
                    size={cardSize}
                    selected={isSel}
                    playable={uncovered}
                    highlighted={isPartnerMatch}
                    dimmed={!uncovered}
                    badge={uncovered && solVal(card.rank) === 13 ? '13' : undefined}
                    onClick={
                      uncovered
                        ? () => handleCardLocationClick({ zone: 'pyramid', row: r, col: c })
                        : undefined
                    }
                  />
                </div>
              );
            })
          )}
        </div>

        {/* Open Stock & Waste Cycle Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexWrap: 'wrap',
            gap: '0.9rem',
            padding: '0.65rem 1.15rem',
            borderRadius: 18,
            background: 'rgba(7, 19, 14, 0.46)',
            border: '1px solid rgba(255, 250, 240, 0.12)',
          }}
        >
          {/* Stock Open Top */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
            <span style={{ fontSize: '0.68rem', color: 'rgba(250,246,238,0.6)', letterSpacing: '0.04em' }}>
              РЕЗЕРВ ({board.stock.length})
            </span>
            {stockTop ? (
              <PlayingCard
                card={stockTop}
                faceUp
                backId={state.equippedBack}
                locale={state.indexLocale}
                fourColor={state.fourColorDeck}
                size={cardSize}
                selected={selected?.zone === 'stock'}
                playable
                highlighted={
                  selected?.zone !== 'stock' &&
                  neededPartnerVal !== null &&
                  solVal(stockTop.rank) === neededPartnerVal
                }
                badge={solVal(stockTop.rank) === 13 ? '13' : String(board.stock.length)}
                onClick={() => handleCardLocationClick({ zone: 'stock' })}
              />
            ) : (
              <BaizeSlot size={cardSize} label="Пусто" />
            )}
          </div>

          {/* Cycle Button */}
          <button
            type="button"
            className="apple-btn"
            disabled={
              settled ||
              isWon ||
              (board.stock.length === 0 && (board.waste.length === 0 || board.recyclesUsed >= 2))
            }
            onClick={handleCycleStock}
            style={{
              padding: '0.5rem 0.95rem',
              fontSize: '0.8rem',
              fontWeight: 600,
              background: 'rgba(216, 177, 98, 0.22)',
              border: '1px solid rgba(216, 177, 98, 0.5)',
              color: '#F6E2B3',
            }}
          >
            <IconRefresh size={15} />
            <span>
              {board.stock.length > 0
                ? 'Листать резерв'
                : board.waste.length > 0 && board.recyclesUsed < 2
                  ? 'Перевернуть сброс'
                  : 'Резерв исчерпан'}
            </span>
          </button>

          {/* Waste Open Top */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
            <span style={{ fontSize: '0.68rem', color: 'rgba(250,246,238,0.6)', letterSpacing: '0.04em' }}>
              СБРОС ({board.waste.length})
            </span>
            {wasteTop ? (
              <PlayingCard
                card={wasteTop}
                faceUp
                backId={state.equippedBack}
                locale={state.indexLocale}
                fourColor={state.fourColorDeck}
                size={cardSize}
                selected={selected?.zone === 'waste'}
                playable
                highlighted={
                  selected?.zone !== 'waste' &&
                  neededPartnerVal !== null &&
                  solVal(wasteTop.rank) === neededPartnerVal
                }
                badge={solVal(wasteTop.rank) === 13 ? '13' : undefined}
                onClick={() => handleCardLocationClick({ zone: 'waste' })}
              />
            ) : (
              <BaizeSlot size={cardSize} label="Сброс" />
            )}
          </div>
        </div>
      </div>
    </SalonHudFrame>
  );
};

/* ==========================================================================
   Exported Unified Solitaire Salon Router
   ========================================================================== */

export const SolitaireGames: React.FC<GameTableProps> = ({ gameId, onOpenWallet }) => {
  const { state } = useEconomy();
  const [stake, setStake] = useState<number>(() => getChipsForMode(state.accountMode)[1] ?? 100);

  if (gameId === 'spider') {
    return <SpiderTable key="spider" stake={stake} onChangeStake={setStake} onOpenWallet={onOpenWallet} />;
  }
  if (gameId === 'freecell') {
    return <FreeCellTable key="freecell" stake={stake} onChangeStake={setStake} onOpenWallet={onOpenWallet} />;
  }
  if (gameId === 'pyramid-13') {
    return <PyramidTable key="pyramid-13" stake={stake} onChangeStake={setStake} onOpenWallet={onOpenWallet} />;
  }
  return <KlondikeTable key="klondike" stake={stake} onChangeStake={setStake} onOpenWallet={onOpenWallet} />;
};

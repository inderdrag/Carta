import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Card,
  Rank,
  Suit,
  SUITS,
  SUIT_NAMES_RU,
  createDeck,
  formatRankIndex,
  getCardFullNameRu,
  getSuitHex,
  shuffleCards,
} from '../core/cards';
import { AccountMode, formatMoney, useEconomy } from '../core/economy';
import { foley } from '../core/audio';
import { GAMES_CATALOG, GameTableProps } from '../core/gameCatalog';
import { PlayingCard } from '../components/cards/PlayingCard';
import { TableStakeBar } from '../components/wallet/TableStakeBar';
import {
  IconBook,
  IconCheck,
  IconCrown,
  IconDeck,
  IconLayers,
  IconRefresh,
  IconShield,
  IconTrophy,
  SuitPip,
} from '../components/icons/Icons';

/* ==========================================================================
   Shared Helpers: Stake Denominations & Salon UI Tokens
   ========================================================================== */

function getStakeChipsForMode(mode: AccountMode): number[] {
  if (mode === 'real_usd') return [5, 25, 50, 100];
  if (mode === 'real_rub') return [100, 500, 1000, 2500];
  return [25, 100, 500, 1000];
}

const SALON_GLASS: React.CSSProperties = {
  backgroundColor: '#123024',
  backgroundImage:
    'radial-gradient(ellipse 75% 65% at 50% 45%, rgba(250, 246, 238, 0.05) 0%, rgba(18, 48, 36, 0.25) 58%, rgba(8, 21, 16, 0.5) 100%)',
  border: '1px solid rgba(200, 159, 83, 0.25)',
  boxShadow: '0 32px 64px -16px rgba(4, 10, 7, 0.8), inset 0 1px 0 rgba(200, 159, 83, 0.24)',
  borderRadius: 22,
};

const SALON_PILL: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '0.4rem',
  padding: '0.32rem 0.82rem',
  borderRadius: 999,
  background: 'rgba(14, 31, 24, 0.85)',
  border: '1px solid #27332D',
  color: '#FAF6EE',
  fontSize: '0.77rem',
  fontWeight: 500,
};

const GOLD_ACTION_BTN: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '0.48rem',
  padding: '0.58rem 1.35rem',
  borderRadius: 999,
  border: '1px solid rgba(200, 159, 83, 0.85)',
  background: '#C89F53',
  color: '#16171A',
  fontWeight: 600,
  fontSize: '0.84rem',
  cursor: 'pointer',
  boxShadow: '0 10px 24px rgba(4, 10, 7, 0.38)',
};

const SUBTLE_ACTION_BTN: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '0.42rem',
  padding: '0.56rem 1.05rem',
  borderRadius: 999,
  border: '1px solid rgba(255, 250, 240, 0.2)',
  background: 'rgba(255, 250, 240, 0.1)',
  color: '#FAF6EE',
  fontWeight: 600,
  fontSize: '0.83rem',
  cursor: 'pointer',
};

/* ==========================================================================
   1. СТО ОДНО (101 / Чешский Дурак с заказом масти Дамой) — Domain Logic
   ========================================================================== */

function canPlay101Card(card: Card, topDiscard: Card, orderedSuit: Suit | null): boolean {
  // Любая Дама ложится на любую карту независимо от масти и номинала
  if (card.rank === 12) return true;
  const activeSuit = orderedSuit ?? topDiscard.suit;
  if (card.suit === activeSuit) return true;
  if (orderedSuit === null && card.rank === topDiscard.rank) return true;
  return false;
}

function draw101Cards(
  stock: Card[],
  discard: Card[],
  count: number
): { drawn: Card[]; nextStock: Card[]; nextDiscard: Card[]; reshuffled: boolean } {
  let curStock = [...stock];
  let curDiscard = [...discard];
  const drawn: Card[] = [];
  let reshuffled = false;

  for (let i = 0; i < count; i++) {
    if (curStock.length === 0 && curDiscard.length > 1) {
      const top = curDiscard[curDiscard.length - 1];
      const under = shuffleCards(curDiscard.slice(0, -1));
      curStock = under;
      curDiscard = [top];
      reshuffled = true;
    }
    if (curStock.length === 0) break;
    const next = curStock.pop();
    if (next) drawn.push(next);
  }

  return { drawn, nextStock: curStock, nextDiscard: curDiscard, reshuffled };
}

function get101CardPoints(card: Card, isSoleLastQueen: boolean): number {
  if (card.rank === 14) return 11; // Туз
  if (card.rank === 13) return 4;  // Король
  if (card.rank === 12) return isSoleLastQueen ? 20 : 3; // Дама: 3 (или 20, если осталась последней!)
  if (card.rank === 11) return 2;  // Валет
  return card.rank; // 10=10, 9=9, 8=8, 7=7, 6=6
}

function score101StrandedHand(
  cards: Card[],
  finishedWithQueen: boolean
): { total: number; items: { card: Card; pts: number }[] } {
  const soleQueen = (cards.length === 1 && cards[0].rank === 12) || finishedWithQueen;
  const items = cards.map((card) => ({
    card,
    pts: get101CardPoints(card, card.rank === 12 && soleQueen),
  }));
  const total = items.reduce((acc, item) => acc + item.pts, 0);
  return { total, items };
}

function pickBestSuitForAi101(remainingHand: Card[]): Suit {
  const scores: Record<Suit, number> = {
    spades: 0,
    hearts: 0,
    diamonds: 0,
    clubs: 0,
  };

  for (const c of remainingHand) {
    if (c.rank === 12) continue; // Дама универсальна
    let weight = 10;
    if (c.suit === 'spades' && c.rank === 13) weight += 9;
    else if (c.rank === 7) weight += 7;
    else if (c.rank === 6 || c.rank === 14) weight += 6;
    else if (c.rank === 8) weight += 4;
    else if (c.rank === 10) weight += 3;
    scores[c.suit] += weight;
  }

  let best: Suit = 'spades';
  for (const s of SUITS) {
    if (scores[s] > scores[best]) best = s;
  }
  return best;
}

function chooseAi101CardToPlay(
  aiHand: Card[],
  topDiscard: Card,
  orderedSuit: Suit | null,
  playerCardCount: number
): Card | null {
  const playable = aiHand.filter((c) => canPlay101Card(c, topDiscard, orderedSuit));
  if (playable.length === 0) return null;

  const nonQueens = playable.filter((c) => c.rank !== 12);
  // Бережём Даму как универсальный козырь-переключатель, если есть обычный ход
  const pool = nonQueens.length > 0 ? nonQueens : playable;

  const suitCounts: Record<Suit, number> = { spades: 0, hearts: 0, diamonds: 0, clubs: 0 };
  for (const c of aiHand) {
    if (c.rank !== 12) suitCounts[c.suit] += 1;
  }

  let bestCard = pool[0];
  let bestScore = -Infinity;

  for (const card of pool) {
    let score = 0;
    const pressure = playerCardCount <= 3 ? 1.8 : 1.0;

    if (card.suit === 'spades' && card.rank === 13) score += 45 * pressure;
    else if (card.rank === 7) score += 32 * pressure;
    else if (card.rank === 6) score += 24 * pressure;
    else if (card.rank === 14) score += 22 * pressure;
    else if (card.rank === 8) {
      const hasFollowUp = aiHand.some(
        (other) => other.id !== card.id && (other.suit === card.suit || other.rank === 8 || other.rank === 12)
      );
      score += hasFollowUp ? 20 : -8;
    } else {
      score += get101CardPoints(card, false);
    }

    score += suitCounts[card.suit] * 3;
    if (score > bestScore) {
      bestScore = score;
      bestCard = card;
    }
  }

  return bestCard;
}

interface StoOdnoOutcome {
  winner: 'player' | 'ai' | 'tie';
  headline: string;
  detail: string;
  payout: number;
  strandedOwner: 'player' | 'ai';
  strandedPoints: number;
  strandedBreakdown: { card: Card; pts: number }[];
}

interface StoOdnoGameState {
  phase: 'idle' | 'playing' | 'finished';
  wager: number;
  wagerMode: AccountMode;
  stock: Card[];
  discard: Card[];
  playerHand: Card[];
  aiHand: Card[];
  turn: 'player' | 'ai';
  orderedSuit: Suit | null;
  awaitingQueenSuit: boolean;
  mustCoverEight: boolean;
  hasDrawnThisTurn: boolean;
  lastDrawnCardId: string | null;
  consecutiveEmptyPasses: number;
  banner: string;
  effectBadge: string | null;
  actionSeq: number;
  outcome: StoOdnoOutcome | null;
}

const INITIAL_101_STATE: StoOdnoGameState = {
  phase: 'idle',
  wager: 100,
  wagerMode: 'virtual',
  stock: [],
  discard: [],
  playerHand: [],
  aiHand: [],
  turn: 'player',
  orderedSuit: null,
  awaitingQueenSuit: false,
  mustCoverEight: false,
  hasDrawnThisTurn: false,
  lastDrawnCardId: null,
  consecutiveEmptyPasses: 0,
  banner: 'Выберите ставку партии и нажмите «Сдать карты» для начала дуэли в Сто одно.',
  effectBadge: null,
  actionSeq: 0,
  outcome: null,
};

/* ==========================================================================
   1. СТО ОДНО (101) — Interactive Salon Table Component
   ========================================================================== */

const StoOdnoTable: React.FC<{ onOpenWallet: () => void }> = ({ onOpenWallet }) => {
  const { state: econ, canAfford, placeWager, settlePayout } = useEconomy();
  const chipOptions = useMemo(() => getStakeChipsForMode(econ.accountMode), [econ.accountMode]);
  const [stake, setStake] = useState<number>(() => chipOptions[1] ?? chipOptions[0]);
  const [showRules, setShowRules] = useState(false);
  const [game, setGame] = useState<StoOdnoGameState>(INITIAL_101_STATE);

  const spec = useMemo(() => GAMES_CATALOG.find((g) => g.id === 'sto-odno-101'), []);
  const isLocked = game.phase === 'playing';

  useEffect(() => {
    if (!isLocked && !chipOptions.includes(stake)) {
      setStake(chipOptions[1] ?? chipOptions[0]);
    }
  }, [chipOptions, isLocked, stake]);

  const startNewDeal = () => {
    if (!canAfford(stake, econ.accountMode)) {
      foley.tap();
      onOpenWallet();
      return;
    }
    const ok = placeWager(stake, 'Сто одно (101)', econ.accountMode);
    if (!ok) {
      onOpenWallet();
      return;
    }

    foley.shuffle();
    const deck = shuffleCards(createDeck('36'));
    const playerHand = deck.slice(0, 5);
    const aiHand = deck.slice(5, 10);
    const starter = deck[10];
    const stock = deck.slice(11);

    setGame({
      phase: 'playing',
      wager: stake,
      wagerMode: econ.accountMode,
      stock,
      discard: [starter],
      playerHand,
      aiHand,
      turn: 'player',
      orderedSuit: null,
      awaitingQueenSuit: false,
      mustCoverEight: false,
      hasDrawnThisTurn: false,
      lastDrawnCardId: null,
      consecutiveEmptyPasses: 0,
      banner: `Партия началась! На кону открыта ${getCardFullNameRu(starter)} — ваш ход.`,
      effectBadge: null,
      actionSeq: 1,
      outcome: null,
    });
  };

  const finish101Round = (
    winner: 'player' | 'ai' | 'tie',
    finalPlayerHand: Card[],
    finalAiHand: Card[],
    finalStock: Card[],
    finalDiscard: Card[],
    finishedWithQueen: boolean,
    wager: number,
    wagerMode: AccountMode,
    reasonPrefix?: string
  ) => {
    if (winner === 'player') {
      const payout = Math.round(wager * 2 * 100) / 100;
      const scored = score101StrandedHand(finalAiHand, finishedWithQueen);
      settlePayout(payout, wager, 'Сто одно (101)', `Победа (+${scored.total} очк. у соперника)`, wagerMode);
      setGame((prev) => ({
        ...prev,
        phase: 'finished',
        playerHand: finalPlayerHand,
        aiHand: finalAiHand,
        stock: finalStock,
        discard: finalDiscard,
        awaitingQueenSuit: false,
        mustCoverEight: false,
        banner: `${reasonPrefix ? `${reasonPrefix} ` : ''}Вы вышли из карт! У соперника осталось ${scored.total} очк. Выигрыш: ${formatMoney(payout, wagerMode)}.`,
        effectBadge: 'Чистый выход',
        outcome: {
          winner: 'player',
          headline: 'Ваша победа в «Сто одно»',
          detail: `${reasonPrefix ? `${reasonPrefix} ` : ''}На руках соперника остались штрафные карты на сумму ${scored.total} очк.`,
          payout,
          strandedOwner: 'ai',
          strandedPoints: scored.total,
          strandedBreakdown: scored.items,
        },
      }));
    } else if (winner === 'ai') {
      const scored = score101StrandedHand(finalPlayerHand, finishedWithQueen);
      settlePayout(0, wager, 'Сто одно (101)', `Поражение (${scored.total} очк. на руках)`, wagerMode);
      setGame((prev) => ({
        ...prev,
        phase: 'finished',
        playerHand: finalPlayerHand,
        aiHand: finalAiHand,
        stock: finalStock,
        discard: finalDiscard,
        awaitingQueenSuit: false,
        mustCoverEight: false,
        banner: `${reasonPrefix ? `${reasonPrefix} ` : ''}Соперник сбросил последнюю карту. Ваш остаток: ${scored.total} очк.`,
        effectBadge: 'Партия завершена',
        outcome: {
          winner: 'ai',
          headline: 'Победа соперника Салона',
          detail: `${reasonPrefix ? `${reasonPrefix} ` : ''}У вас на руках остались несыгранные карты на ${scored.total} очк.`,
          payout: 0,
          strandedOwner: 'player',
          strandedPoints: scored.total,
          strandedBreakdown: scored.items,
        },
      }));
    } else {
      settlePayout(wager, wager, 'Сто одно (101)', 'Ничья по очкам', wagerMode);
      const scored = score101StrandedHand(finalAiHand, false);
      setGame((prev) => ({
        ...prev,
        phase: 'finished',
        playerHand: finalPlayerHand,
        aiHand: finalAiHand,
        stock: finalStock,
        discard: finalDiscard,
        awaitingQueenSuit: false,
        mustCoverEight: false,
        banner: 'Колода иссякла при равных очках на руках — возврат ставки.',
        effectBadge: 'Ничья',
        outcome: {
          winner: 'tie',
          headline: 'Равный счёт — Возврат банка',
          detail: `Оба игрока набрали по ${scored.total} очк. Ставка возвращена.`,
          payout: wager,
          strandedOwner: 'ai',
          strandedPoints: scored.total,
          strandedBreakdown: scored.items,
        },
      }));
    }
  };

  const applyPlayed101Card = (actor: 'player' | 'ai', card: Card) => {
    if (game.phase !== 'playing' || game.turn !== actor || game.awaitingQueenSuit) return;
    const topDiscard = game.discard[game.discard.length - 1];
    if (!canPlay101Card(card, topDiscard, game.orderedSuit)) return;

    foley.cardSnap();

    const actorHand = actor === 'player' ? game.playerHand : game.aiHand;
    const opponentHand = actor === 'player' ? game.aiHand : game.playerHand;
    const nextActorHand = actorHand.filter((c) => c.id !== card.id);
    let nextOpponentHand = [...opponentHand];
    let nextStock = [...game.stock];
    let nextDiscard = [...game.discard, card];

    // Штрафной добор для 6 (+1), 7 (+2) и Короля Пик (+4) применяется сразу, даже на финальном ходе
    let penaltyDrawCount = 0;
    if (card.rank === 6) penaltyDrawCount = 1;
    else if (card.rank === 7) penaltyDrawCount = 2;
    else if (card.suit === 'spades' && card.rank === 13) penaltyDrawCount = 4;

    if (penaltyDrawCount > 0) {
      const drawRes = draw101Cards(nextStock, nextDiscard, penaltyDrawCount);
      if (drawRes.reshuffled) foley.shuffle();
      nextStock = drawRes.nextStock;
      nextDiscard = drawRes.nextDiscard;
      nextOpponentHand = [...nextOpponentHand, ...drawRes.drawn];
    }

    const nextPlayerHand = actor === 'player' ? nextActorHand : nextOpponentHand;
    const nextAiHand = actor === 'ai' ? nextActorHand : nextOpponentHand;

    // Проверка мгновенной победы при выходе из карт
    if (nextActorHand.length === 0) {
      const prefix =
        penaltyDrawCount > 0
          ? `${getCardFullNameRu(card)} заставляет взять +${penaltyDrawCount}!`
          : card.rank === 12
            ? 'Эффектный выход Дамой!'
            : undefined;
      finish101Round(
        actor,
        nextPlayerHand,
        nextAiHand,
        nextStock,
        nextDiscard,
        card.rank === 12,
        game.wager,
        game.wagerMode,
        prefix
      );
      return;
    }

    // Дама — заказ активной масти
    if (card.rank === 12) {
      if (actor === 'player') {
        setGame((prev) => ({
          ...prev,
          playerHand: nextPlayerHand,
          aiHand: nextAiHand,
          stock: nextStock,
          discard: nextDiscard,
          orderedSuit: null,
          awaitingQueenSuit: true,
          mustCoverEight: false,
          hasDrawnThisTurn: false,
          lastDrawnCardId: null,
          consecutiveEmptyPasses: 0,
          banner: 'Вы сыграли Даму — закажите активную масть для следующего хода.',
          effectBadge: 'Дама: заказ масти',
          actionSeq: prev.actionSeq + 1,
        }));
        return;
      } else {
        const chosen = pickBestSuitForAi101(nextAiHand);
        setGame((prev) => ({
          ...prev,
          playerHand: nextPlayerHand,
          aiHand: nextAiHand,
          stock: nextStock,
          discard: nextDiscard,
          orderedSuit: chosen,
          awaitingQueenSuit: false,
          mustCoverEight: false,
          hasDrawnThisTurn: false,
          lastDrawnCardId: null,
          consecutiveEmptyPasses: 0,
          turn: 'player',
          banner: `Соперник положил ${getCardFullNameRu(card)} и заказал масть: ${SUIT_NAMES_RU[chosen].nom}!`,
          effectBadge: `Заказаны ${SUIT_NAMES_RU[chosen].nom}`,
          actionSeq: prev.actionSeq + 1,
        }));
        return;
      }
    }

    // Особые эффекты повторного хода / пропуска хода соперника
    const actorLabel = actor === 'player' ? 'Вы положили' : 'Соперник положил';
    const oppTargetLabel = actor === 'player' ? 'соперник берёт' : 'вы берёте';
    const oppSkipLabel = actor === 'player' ? 'Соперник пропускает ход — ваш ход!' : 'Вы пропускаете ход — соперник продолжает!';

    if (card.suit === 'spades' && card.rank === 13) {
      setGame((prev) => ({
        ...prev,
        playerHand: nextPlayerHand,
        aiHand: nextAiHand,
        stock: nextStock,
        discard: nextDiscard,
        orderedSuit: null,
        mustCoverEight: false,
        hasDrawnThisTurn: false,
        lastDrawnCardId: null,
        consecutiveEmptyPasses: 0,
        turn: actor,
        banner: `Король Пик! ${oppTargetLabel === 'соперник берёт' ? 'Соперник берёт' : 'Вы берёте'} +4 карты и пропуск хода!`,
        effectBadge: 'Король Пик: +4 и пропуск',
        actionSeq: prev.actionSeq + 1,
      }));
      return;
    }

    if (card.rank === 7) {
      setGame((prev) => ({
        ...prev,
        playerHand: nextPlayerHand,
        aiHand: nextAiHand,
        stock: nextStock,
        discard: nextDiscard,
        orderedSuit: null,
        mustCoverEight: false,
        hasDrawnThisTurn: false,
        lastDrawnCardId: null,
        consecutiveEmptyPasses: 0,
        turn: actor,
        banner: `Семёрка (${getCardFullNameRu(card)}) — ${oppTargetLabel} +2 карты! ${oppSkipLabel}`,
        effectBadge: 'Семёрка: +2 и пропуск',
        actionSeq: prev.actionSeq + 1,
      }));
      return;
    }

    if (card.rank === 6) {
      setGame((prev) => ({
        ...prev,
        playerHand: nextPlayerHand,
        aiHand: nextAiHand,
        stock: nextStock,
        discard: nextDiscard,
        orderedSuit: null,
        mustCoverEight: false,
        hasDrawnThisTurn: false,
        lastDrawnCardId: null,
        consecutiveEmptyPasses: 0,
        turn: actor,
        banner: `Шестёрка (${getCardFullNameRu(card)}) — ${oppTargetLabel} +1 карту! ${oppSkipLabel}`,
        effectBadge: 'Шестёрка: +1 и пропуск',
        actionSeq: prev.actionSeq + 1,
      }));
      return;
    }

    if (card.rank === 14) {
      setGame((prev) => ({
        ...prev,
        playerHand: nextPlayerHand,
        aiHand: nextAiHand,
        stock: nextStock,
        discard: nextDiscard,
        orderedSuit: null,
        mustCoverEight: false,
        hasDrawnThisTurn: false,
        lastDrawnCardId: null,
        consecutiveEmptyPasses: 0,
        turn: actor,
        banner: `Туз — пропуск хода соперника! ${actor === 'player' ? 'Ходите снова.' : 'Соперник продолжает атаку.'}`,
        effectBadge: 'Туз: пропуск хода',
        actionSeq: prev.actionSeq + 1,
      }));
      return;
    }

    if (card.rank === 8) {
      setGame((prev) => ({
        ...prev,
        playerHand: nextPlayerHand,
        aiHand: nextAiHand,
        stock: nextStock,
        discard: nextDiscard,
        orderedSuit: null,
        mustCoverEight: true,
        hasDrawnThisTurn: false,
        lastDrawnCardId: null,
        consecutiveEmptyPasses: 0,
        turn: actor,
        banner:
          actor === 'player'
            ? 'Восьмёрка — ход продолжается! Покройте восьмёрку мастью, другой 8, Дамой или добирайте.'
            : 'Восьмёрка — ход соперника продолжается!',
        effectBadge: 'Восьмёрка: повтор хода',
        actionSeq: prev.actionSeq + 1,
      }));
      return;
    }

    // Обычная карта (9, 10, Валет, непиковый Король)
    const nextTurn = actor === 'player' ? 'ai' : 'player';
    setGame((prev) => ({
      ...prev,
      playerHand: nextPlayerHand,
      aiHand: nextAiHand,
      stock: nextStock,
      discard: nextDiscard,
      orderedSuit: null,
      mustCoverEight: false,
      hasDrawnThisTurn: false,
      lastDrawnCardId: null,
      consecutiveEmptyPasses: 0,
      turn: nextTurn,
      banner: `${actorLabel} ${getCardFullNameRu(card)}. ${nextTurn === 'player' ? 'Ваш ход.' : 'Ход соперника...'}`,
      effectBadge: null,
      actionSeq: prev.actionSeq + 1,
    }));
  };

  const handlePlayerOrderSuit = (suit: Suit) => {
    if (!game.awaitingQueenSuit || game.phase !== 'playing') return;
    foley.tap();
    setGame((prev) => ({
      ...prev,
      orderedSuit: suit,
      awaitingQueenSuit: false,
      turn: 'ai',
      banner: `Вы заказали масть: ${SUIT_NAMES_RU[suit].nom}. Ход соперника...`,
      effectBadge: `Заказаны ${SUIT_NAMES_RU[suit].nom}`,
      actionSeq: prev.actionSeq + 1,
    }));
  };

  const handlePlayerDraw = () => {
    if (game.phase !== 'playing' || game.turn !== 'player' || game.awaitingQueenSuit) return;
    if (game.hasDrawnThisTurn && !game.mustCoverEight) return;

    const drawRes = draw101Cards(game.stock, game.discard, 1);
    if (drawRes.reshuffled) foley.shuffle();
    if (drawRes.drawn.length === 0) {
      foley.tap();
      setGame((prev) => ({
        ...prev,
        stock: drawRes.nextStock,
        discard: drawRes.nextDiscard,
        hasDrawnThisTurn: true,
        banner: 'В колоде больше нет карт для добора — сыграйте карту или объявите «Пас».',
        actionSeq: prev.actionSeq + 1,
      }));
      return;
    }

    foley.cardSlide();
    const drawnCard = drawRes.drawn[0];
    const nextHand = [...game.playerHand, drawnCard];
    const topDiscard = drawRes.nextDiscard[drawRes.nextDiscard.length - 1];
    const anyPlayable = nextHand.some((c) => canPlay101Card(c, topDiscard, game.orderedSuit));

    setGame((prev) => ({
      ...prev,
      stock: drawRes.nextStock,
      discard: drawRes.nextDiscard,
      playerHand: nextHand,
      hasDrawnThisTurn: !prev.mustCoverEight,
      lastDrawnCardId: drawnCard.id,
      banner: prev.mustCoverEight
        ? canPlay101Card(drawnCard, topDiscard, prev.orderedSuit)
          ? `Вы добрали ${getCardFullNameRu(drawnCard)} — можно закрыть восьмёрку!`
          : `Вы добрали ${getCardFullNameRu(drawnCard)} — продолжайте добор, чтобы закрыть восьмёрку.`
        : anyPlayable
          ? `Вы взяли ${getCardFullNameRu(drawnCard)} — сыграйте подходящую карту или нажмите «Пас».`
          : `Вы взяли ${getCardFullNameRu(drawnCard)} — подходящего хода нет, нажмите «Пас».`,
      actionSeq: prev.actionSeq + 1,
    }));
  };

  const handlePlayerPass = () => {
    if (game.phase !== 'playing' || game.turn !== 'player' || game.awaitingQueenSuit) return;
    const deckExhausted = game.stock.length === 0 && game.discard.length <= 1;
    if (!game.hasDrawnThisTurn && !(game.mustCoverEight && deckExhausted) && !deckExhausted) return;

    foley.tap();
    const nextEmptyPasses = deckExhausted ? game.consecutiveEmptyPasses + 1 : 0;
    if (nextEmptyPasses >= 2) {
      const pPts = score101StrandedHand(game.playerHand, false).total;
      const aPts = score101StrandedHand(game.aiHand, false).total;
      const win: 'player' | 'ai' | 'tie' = pPts < aPts ? 'player' : aPts < pPts ? 'ai' : 'tie';
      finish101Round(
        win,
        game.playerHand,
        game.aiHand,
        game.stock,
        game.discard,
        false,
        game.wager,
        game.wagerMode,
        'Колода полностью разобрана, ходов нет.'
      );
      return;
    }

    setGame((prev) => ({
      ...prev,
      turn: 'ai',
      mustCoverEight: false,
      hasDrawnThisTurn: false,
      lastDrawnCardId: null,
      consecutiveEmptyPasses: nextEmptyPasses,
      banner: 'Вы объявили «Пас». Ход переходит сопернику...',
      actionSeq: prev.actionSeq + 1,
    }));
  };

  // Пошаговый интеллект соперника ИИ
  useEffect(() => {
    if (game.phase !== 'playing' || game.turn !== 'ai' || game.awaitingQueenSuit) return;

    const timer = window.setTimeout(() => {
      const topDiscard = game.discard[game.discard.length - 1];
      const chosen = chooseAi101CardToPlay(
        game.aiHand,
        topDiscard,
        game.orderedSuit,
        game.playerHand.length
      );

      if (chosen) {
        applyPlayed101Card('ai', chosen);
        return;
      }

      const deckExhausted = game.stock.length === 0 && game.discard.length <= 1;

      if (!game.hasDrawnThisTurn || (game.mustCoverEight && !deckExhausted)) {
        const drawRes = draw101Cards(game.stock, game.discard, 1);
        if (drawRes.reshuffled) foley.shuffle();

        if (drawRes.drawn.length > 0) {
          foley.cardSlide();
          const drawnCard = drawRes.drawn[0];
          const nextAiHand = [...game.aiHand, drawnCard];
          const drawnPlayable = canPlay101Card(
            drawnCard,
            drawRes.nextDiscard[drawRes.nextDiscard.length - 1],
            game.orderedSuit
          );

          if (!game.mustCoverEight && !drawnPlayable) {
            // Соперник взял карту, она не подошла — сразу передаём ход игроку
            setGame((prev) => ({
              ...prev,
              stock: drawRes.nextStock,
              discard: drawRes.nextDiscard,
              aiHand: nextAiHand,
              turn: 'player',
              hasDrawnThisTurn: false,
              mustCoverEight: false,
              consecutiveEmptyPasses: 0,
              banner: 'Соперник добрал карту из колоды и объявил «Пас». Ваш ход!',
              actionSeq: prev.actionSeq + 1,
            }));
          } else {
            // Карта подошла или нужно добирать дальше на 8 — следующий такт сыграет или доберёт
            setGame((prev) => ({
              ...prev,
              stock: drawRes.nextStock,
              discard: drawRes.nextDiscard,
              aiHand: nextAiHand,
              hasDrawnThisTurn: !prev.mustCoverEight,
              banner: prev.mustCoverEight
                ? 'Соперник добирает карту на восьмёрку...'
                : 'Соперник взял карту из колоды и оценивает ход...',
              actionSeq: prev.actionSeq + 1,
            }));
          }
          return;
        }
      }

      // Колода пуста и у ИИ нет хода — Пас
      const nextEmptyPasses = game.consecutiveEmptyPasses + 1;
      if (nextEmptyPasses >= 2) {
        const pPts = score101StrandedHand(game.playerHand, false).total;
        const aPts = score101StrandedHand(game.aiHand, false).total;
        const win: 'player' | 'ai' | 'tie' = pPts < aPts ? 'player' : aPts < pPts ? 'ai' : 'tie';
        finish101Round(
          win,
          game.playerHand,
          game.aiHand,
          game.stock,
          game.discard,
          false,
          game.wager,
          game.wagerMode,
          'Колода полностью разобрана, ходов нет.'
        );
        return;
      }

      setGame((prev) => ({
        ...prev,
        turn: 'player',
        mustCoverEight: false,
        hasDrawnThisTurn: false,
        consecutiveEmptyPasses: nextEmptyPasses,
        banner: 'У соперника нет хода, колода пуста — «Пас». Ваш ход!',
        actionSeq: prev.actionSeq + 1,
      }));
    }, 700);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.phase, game.turn, game.awaitingQueenSuit, game.actionSeq]);

  const topDiscard = game.discard[game.discard.length - 1] ?? null;
  const activeSuit: Suit | null = topDiscard ? game.orderedSuit ?? topDiscard.suit : null;
  const deckExhausted = game.stock.length === 0 && game.discard.length <= 1;
  const canPlayerDraw =
    game.phase === 'playing' &&
    game.turn === 'player' &&
    !game.awaitingQueenSuit &&
    !deckExhausted &&
    (!game.hasDrawnThisTurn || game.mustCoverEight);
  const canPlayerPass =
    game.phase === 'playing' &&
    game.turn === 'player' &&
    !game.awaitingQueenSuit &&
    ((game.hasDrawnThisTurn && !game.mustCoverEight) || deckExhausted);

  const playerOverlap =
    game.playerHand.length <= 6 ? -6 : game.playerHand.length <= 10 ? -20 : -32;
  const aiOverlap = game.aiHand.length <= 7 ? -18 : -28;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', width: '100%' }}>
      <TableStakeBar
        stake={stake}
        onChangeStake={setStake}
        locked={isLocked}
        potLabel={isLocked ? 'Банк на кону' : 'Ставка партии'}
        potAmount={isLocked ? game.wager * 2 : stake}
        onOpenWallet={onOpenWallet}
        chips={chipOptions}
      />

      {/* Salon Felt Arena */}
      <div
        style={{
          ...SALON_GLASS,
          position: 'relative',
          padding: '1.25rem 1.35rem 1.4rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem',
          minHeight: 'var(--arena-min-height)',
          justifyContent: 'space-between',
          overflow: 'hidden',
        }}
      >
        <div
          aria-hidden="true"
          style={{
            pointerEvents: 'none',
            position: 'absolute',
            inset: 14,
            borderRadius: 16,
            border: '1px solid rgba(200, 159, 83, 0.2)',
          }}
        />
        {/* Top Bar: Opponent Hand & Rules Toggle */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.75rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <span style={SALON_PILL}>
              <IconShield size={15} color="#D8B162" />
              <span>Соперник Салона</span>
              {game.phase !== 'idle' && (
                <strong className="tabular" style={{ color: '#F3D592' }}>
                  • {game.aiHand.length} карт
                </strong>
              )}
            </span>
            {game.phase === 'playing' && (
              <span
                style={{
                  ...SALON_PILL,
                  background:
                    game.turn === 'player'
                      ? 'rgba(76, 217, 139, 0.16)'
                      : 'rgba(216, 177, 98, 0.16)',
                  borderColor:
                    game.turn === 'player'
                      ? 'rgba(76, 217, 139, 0.45)'
                      : 'rgba(216, 177, 98, 0.42)',
                  color: game.turn === 'player' ? '#9BF0BE' : '#F5DFA8',
                }}
              >
                {game.turn === 'player' ? 'Ваш ход' : 'Думает соперник...'}
              </span>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <button
              type="button"
              onClick={() => {
                foley.tap();
                setShowRules((v) => !v);
              }}
              style={{ ...SUBTLE_ACTION_BTN, padding: '0.36rem 0.8rem', fontSize: '0.77rem' }}
            >
              <IconBook size={14} color="#D8B162" />
              <span>Памятка 101</span>
            </button>
            {game.phase !== 'idle' && (
              <button
                type="button"
                onClick={startNewDeal}
                disabled={isLocked}
                style={{
                  ...SUBTLE_ACTION_BTN,
                  padding: '0.36rem 0.8rem',
                  fontSize: '0.77rem',
                  opacity: isLocked ? 0.45 : 1,
                  cursor: isLocked ? 'not-allowed' : 'pointer',
                }}
              >
                <IconRefresh size={14} />
                <span>Новая сдача</span>
              </button>
            )}
          </div>
        </div>

        {/* Collapsible Rules Drawer */}
        <AnimatePresence>
          {showRules && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              style={{
                padding: '0.85rem 1rem',
                borderRadius: 16,
                background: 'rgba(8, 16, 13, 0.78)',
                border: '1px solid rgba(216, 177, 98, 0.35)',
                color: 'rgba(250, 246, 238, 0.88)',
                fontSize: '0.79rem',
                lineHeight: 1.5,
                display: 'grid',
                gap: '0.35rem',
              }}
            >
              <div style={{ fontWeight: 700, color: '#F5DFA8', marginBottom: 2 }}>
                Правила и особые карты «Сто одно» (36 карт)
              </div>
              <div>• Кладите карту в активную масть или в ранг верхней карты сброса. Любая Дама ложится на любую карту и заказывает новую масть.</div>
              <div>• Особые карты: <strong>6</strong> (+1 карта и пропуск), <strong>7</strong> (+2 и пропуск), <strong>Король Пик</strong> (+4 и пропуск!), <strong>8</strong> (ход продолжается — покройте или добирайте), <strong>Туз</strong> (пропуск хода соперника).</div>
              <div>• Очки оставшихся карт: Туз = 11, Король = 4, Дама = 3 (или 20, если осталась последней!), Валет = 2, 10..6 — по номиналу.</div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Opponent Cards Row */}
        {game.phase !== 'idle' && (
          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              minHeight: 84,
              padding: '0.2rem 0.5rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {game.aiHand.map((card, idx) => (
                <PlayingCard
                  key={card.id}
                  card={card}
                  faceUp={game.phase === 'finished'}
                  backId={econ.equippedBack}
                  locale={econ.indexLocale}
                  fourColor={econ.fourColorDeck}
                  size="sm"
                  style={{ marginLeft: idx === 0 ? 0 : aiOverlap }}
                />
              ))}
            </div>
          </div>
        )}

        {/* Center Baize: Stock, Discard, Ordered Suit Badge & Status Banner */}
        {game.phase === 'idle' ? (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              gap: '1rem',
              padding: '2.2rem 1rem',
              margin: 'auto 0',
            }}
          >
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.38rem 0.9rem',
                borderRadius: 999,
                background: 'rgba(216, 177, 98, 0.14)',
                border: '1px solid rgba(216, 177, 98, 0.4)',
                color: '#F5DFA8',
                fontSize: '0.78rem',
                fontWeight: 700,
              }}
            >
              <SuitPip suit="clubs" size={15} colorOverride="#F5DFA8" />
              <span>Колода 36 карт • Русский Чешский Дурак</span>
            </div>

            <div style={{ maxWidth: 520 }}>
              <h2
                style={{
                  margin: '0 0 0.45rem',
                  fontSize: '1.45rem',
                  fontWeight: 700,
                  color: '#FAF6EE',
                  letterSpacing: '-0.02em',
                }}
              >
                {spec?.title ?? 'Сто одно (101)'}
              </h2>
              <p
                style={{
                  margin: 0,
                  fontSize: '0.88rem',
                  color: 'rgba(250, 246, 238, 0.75)',
                  lineHeight: 1.5,
                }}
              >
                Сбрасывайте карты в масть или достоинство, атакуйте Шестёрками, Семёрками и Королём Пик, перехватывайте инициативу Тузом и заказывайте масть любой Дамой.
              </p>
            </div>

            <button type="button" onClick={startNewDeal} style={GOLD_ACTION_BTN}>
              <IconDeck size={17} color="#17181A" />
              <span>Сдать карты — {formatMoney(stake, econ.accountMode)}</span>
            </button>
          </div>
        ) : (
          <div
            style={{
              position: 'relative',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '0.9rem',
              padding: '0.6rem 0',
            }}
          >
            {/* Status & Special Card Effect Banner */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '0.45rem',
                textAlign: 'center',
              }}
            >
              {game.effectBadge && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.38rem',
                    padding: '0.24rem 0.78rem',
                    borderRadius: 999,
                    background: 'rgba(216, 177, 98, 0.2)',
                    border: '1px solid rgba(216, 177, 98, 0.55)',
                    color: '#F5DFA8',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    letterSpacing: '0.02em',
                  }}
                >
                  {game.orderedSuit && (
                    <SuitPip suit={game.orderedSuit} size={14} fourColor={econ.fourColorDeck} />
                  )}
                  <span>{game.effectBadge}</span>
                </span>
              )}
              <div
                style={{
                  fontSize: '0.88rem',
                  fontWeight: 600,
                  color: '#FAF6EE',
                  maxWidth: 600,
                  lineHeight: 1.4,
                }}
              >
                {game.banner}
              </div>
            </div>

            {/* Center Piles: Closed Draw Stock & Open Discard + Active Suit Indicator */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '1.6rem',
                flexWrap: 'wrap',
              }}
            >
              {/* Draw Stock */}
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.4rem' }}>
                {game.stock.length > 0 ? (
                  <div style={{ position: 'relative' }}>
                    {game.stock.length > 2 && (
                      <div
                        style={{
                          position: 'absolute',
                          top: 4,
                          left: 4,
                          width: 94,
                          height: 132,
                          borderRadius: 11,
                          background: 'rgba(0,0,0,0.28)',
                          border: '1px solid rgba(255,255,255,0.14)',
                        }}
                      />
                    )}
                    <PlayingCard
                      card={game.stock[game.stock.length - 1]}
                      faceUp={false}
                      backId={econ.equippedBack}
                      size="md"
                      playable={canPlayerDraw}
                      onClick={canPlayerDraw ? handlePlayerDraw : undefined}
                      badge={`${game.stock.length}`}
                    />
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={!canPlayerDraw}
                    onClick={canPlayerDraw ? handlePlayerDraw : undefined}
                    style={{
                      width: 94,
                      height: 132,
                      borderRadius: 11,
                      border: '1.5px dashed rgba(255, 250, 240, 0.24)',
                      background: 'rgba(255, 250, 240, 0.04)',
                      color: 'rgba(250, 246, 238, 0.6)',
                      fontSize: '0.74rem',
                      fontWeight: 600,
                      cursor: canPlayerDraw ? 'pointer' : 'default',
                      padding: '0.4rem',
                      textAlign: 'center',
                    }}
                  >
                    {game.discard.length > 1 ? 'Перетасовать сброс' : 'Колода пуста'}
                  </button>
                )}
                <span className="type-caption" style={{ color: 'rgba(250,246,238,0.68)', fontSize: '0.74rem' }}>
                  Прикуп ({game.stock.length})
                </span>
              </div>

              {/* Open Discard Pile */}
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.4rem' }}>
                {topDiscard && (
                  <div style={{ position: 'relative', isolation: 'isolate' }}>
                    {game.discard.length > 1 && (
                      <div
                        style={{
                          position: 'absolute',
                          top: -3,
                          left: -5,
                          transform: 'rotate(-4deg)',
                          zIndex: 1,
                        }}
                      >
                        <PlayingCard
                          card={game.discard[game.discard.length - 2]}
                          faceUp
                          dealFrom="none"
                          backId={econ.equippedBack}
                          locale={econ.indexLocale}
                          fourColor={econ.fourColorDeck}
                          size="md"
                        />
                      </div>
                    )}
                    <div style={{ position: 'relative', zIndex: 5 }}>
                      <PlayingCard
                        key={topDiscard.id}
                        card={topDiscard}
                        faceUp
                        layoutScope="sto101"
                        backId={econ.equippedBack}
                        locale={econ.indexLocale}
                        fourColor={econ.fourColorDeck}
                        size="md"
                        highlighted={game.orderedSuit !== null}
                      />
                    </div>
                  </div>
                )}
                <span className="type-caption" style={{ color: 'rgba(250,246,238,0.68)', fontSize: '0.74rem' }}>
                  Открытый кон ({game.discard.length})
                </span>
              </div>

              {/* Active / Queen-Ordered Suit Crest */}
              {activeSuit && (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.35rem',
                    padding: '0.75rem 1rem',
                    borderRadius: 16,
                    background:
                      game.orderedSuit !== null
                        ? 'rgba(216, 177, 98, 0.18)'
                        : 'rgba(255, 250, 240, 0.06)',
                    border:
                      game.orderedSuit !== null
                        ? '1.5px solid rgba(245, 223, 168, 0.68)'
                        : '1px solid rgba(255, 250, 240, 0.14)',
                    minWidth: 118,
                  }}
                >
                  <div
                    style={{
                      width: 42,
                      height: 42,
                      borderRadius: 999,
                      background: '#FAF6EE',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: '0 4px 12px rgba(0,0,0,0.22)',
                    }}
                  >
                    <SuitPip suit={activeSuit} size={24} fourColor={econ.fourColorDeck} ornate />
                  </div>
                  <div style={{ fontSize: '0.7rem', color: 'rgba(250,246,238,0.68)', fontWeight: 600 }}>
                    {game.orderedSuit !== null ? 'Заказана Дамой' : 'Активная масть'}
                  </div>
                  <div style={{ fontSize: '0.84rem', fontWeight: 700, color: '#F5DFA8' }}>
                    {SUIT_NAMES_RU[activeSuit].nom}
                  </div>
                </div>
              )}
            </div>

            {/* Action Buttons Row: Draw / Pass */}
            {game.phase === 'playing' && game.turn === 'player' && !game.awaitingQueenSuit && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap', justifyContent: 'center' }}>
                {canPlayerDraw && (
                  <button type="button" onClick={handlePlayerDraw} style={SUBTLE_ACTION_BTN}>
                    <IconDeck size={16} color="#F3D592" />
                    <span>{game.mustCoverEight ? 'Добрать на восьмёрку' : 'Взять карту'}</span>
                  </button>
                )}
                {canPlayerPass && (
                  <button type="button" onClick={handlePlayerPass} style={GOLD_ACTION_BTN}>
                    <IconCheck size={16} color="#17181A" />
                    <span>Пас — передать ход</span>
                  </button>
                )}
              </div>
            )}

            {/* Apple Translucent Queen Suit-Order Popover right over the center table */}
            <AnimatePresence>
              {game.awaitingQueenSuit && (
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    zIndex: 60,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    pointerEvents: 'none',
                  }}
                >
                  <motion.div
                    initial={{ opacity: 0, scale: 0.92, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.94, y: 8 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                    style={{
                      pointerEvents: 'auto',
                      padding: '0.95rem 1.25rem',
                      borderRadius: 18,
                      background: 'rgba(14, 31, 24, 0.9)',
                      border: '1px solid rgba(200, 159, 83, 0.42)',
                      backdropFilter: 'blur(20px)',
                      WebkitBackdropFilter: 'blur(20px)',
                      boxShadow: '0 24px 56px rgba(0, 0, 0, 0.6)',
                      textAlign: 'center',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '0.6rem',
                    }}
                  >
                    <div
                      style={{
                        fontSize: '0.77rem',
                        fontWeight: 500,
                        color: '#A1AEA6',
                      }}
                    >
                      Заказать масть
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.65rem',
                      }}
                    >
                      {SUITS.map((suit) => (
                        <button
                          key={suit}
                          type="button"
                          aria-label={`Заказать ${SUIT_NAMES_RU[suit].nom}`}
                          title={SUIT_NAMES_RU[suit].nom}
                          onClick={() => handlePlayerOrderSuit(suit)}
                          style={{
                            width: 44,
                            height: 44,
                            borderRadius: 999,
                            border: '1.5px solid #27332D',
                            background: '#FAF6EE',
                            color: getSuitHex(suit, econ.fourColorDeck),
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            boxShadow: '0 6px 14px rgba(0,0,0,0.28)',
                            transition: 'transform 120ms ease, border-color 120ms ease',
                          }}
                        >
                          <SuitPip suit={suit} size={22} fourColor={econ.fourColorDeck} ornate />
                        </button>
                      ))}
                    </div>
                  </motion.div>
                </div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* Round Verdict Panel on Finish */}
        <AnimatePresence>
          {game.phase === 'finished' && game.outcome && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              style={{
                padding: '1rem 1.15rem',
                borderRadius: 18,
                background:
                  game.outcome.winner === 'player'
                    ? 'linear-gradient(135deg, rgba(24, 62, 43, 0.88), rgba(14, 35, 25, 0.92))'
                    : 'rgba(18, 22, 24, 0.86)',
                border:
                  game.outcome.winner === 'player'
                    ? '1px solid rgba(216, 177, 98, 0.65)'
                    : '1px solid rgba(255, 250, 240, 0.18)',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.7rem',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '0.75rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                  <IconTrophy
                    size={24}
                    color={game.outcome.winner === 'player' ? '#F3D592' : 'rgba(250,246,238,0.6)'}
                  />
                  <div>
                    <div style={{ fontSize: '1.02rem', fontWeight: 700, color: '#FAF6EE' }}>
                      {game.outcome.headline}
                    </div>
                    <div style={{ fontSize: '0.81rem', color: 'rgba(250,246,238,0.75)' }}>
                      {game.outcome.detail}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                  {game.outcome.payout > 0 && (
                    <span
                      className="tabular"
                      style={{
                        padding: '0.38rem 0.85rem',
                        borderRadius: 999,
                        background: 'rgba(216, 177, 98, 0.22)',
                        border: '1px solid rgba(216, 177, 98, 0.55)',
                        color: '#F5DFA8',
                        fontWeight: 700,
                        fontSize: '0.88rem',
                      }}
                    >
                      +{formatMoney(game.outcome.payout, game.wagerMode)}
                    </span>
                  )}
                  <button type="button" onClick={startNewDeal} style={GOLD_ACTION_BTN}>
                    <IconRefresh size={16} color="#17181A" />
                    <span>Сыграть ещё</span>
                  </button>
                </div>
              </div>

              {/* Stranded Cards Point Count Breakdown */}
              {game.outcome.strandedBreakdown.length > 0 && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    flexWrap: 'wrap',
                    paddingTop: '0.45rem',
                    borderTop: '1px solid rgba(255, 250, 240, 0.12)',
                    fontSize: '0.77rem',
                    color: 'rgba(250, 246, 238, 0.8)',
                  }}
                >
                  <span>
                    Остаток карт ({game.outcome.strandedOwner === 'ai' ? 'у соперника' : 'у вас'} —{' '}
                    <strong className="tabular" style={{ color: '#F5DFA8' }}>
                      {game.outcome.strandedPoints} очк.
                    </strong>
                    ):
                  </span>
                  {game.outcome.strandedBreakdown.map(({ card, pts }) => (
                    <span
                      key={card.id}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.25rem',
                        padding: '0.16rem 0.52rem',
                        borderRadius: 999,
                        background: 'rgba(255, 250, 240, 0.1)',
                        color: '#FAF6EE',
                        fontWeight: 600,
                      }}
                    >
                      <span>{formatRankIndex(card.rank, econ.indexLocale)}</span>
                      <SuitPip suit={card.suit} size={12} fourColor={econ.fourColorDeck} />
                      <span className="tabular" style={{ color: '#F3D592' }}>
                        ={pts}
                      </span>
                    </span>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Bottom Player Hand */}
        {game.phase !== 'idle' && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.55rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap', justifyContent: 'center' }}>
              <span className="type-caption" style={{ color: 'rgba(250,246,238,0.76)', fontSize: '0.78rem' }}>
                Ваша рука ({game.playerHand.length}) • Потяните или нажмите подсвеченную карту для хода
              </span>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexWrap: 'wrap',
                padding: '0.55rem 0.5rem 0.15rem',
                minHeight: 146,
              }}
            >
              {game.playerHand.map((card, idx) => {
                const legal =
                  game.phase === 'playing' &&
                  game.turn === 'player' &&
                  !game.awaitingQueenSuit &&
                  topDiscard !== null &&
                  canPlay101Card(card, topDiscard, game.orderedSuit);
                const isJustDrawn = card.id === game.lastDrawnCardId;

                return (
                  <PlayingCard
                    key={card.id}
                    card={card}
                    faceUp
                    layoutScope="sto101"
                    dealIndex={idx}
                    backId={econ.equippedBack}
                    locale={econ.indexLocale}
                    fourColor={econ.fourColorDeck}
                    size="md"
                    playable={legal}
                    highlighted={isJustDrawn && legal}
                    dimmed={game.phase === 'playing' && game.turn === 'player' && !game.awaitingQueenSuit && !legal}
                    flickToPlay={legal}
                    onClick={legal ? () => applyPlayed101Card('player', card) : undefined}
                    badge={
                      card.rank === 12
                        ? 'ДАМА'
                        : card.suit === 'spades' && card.rank === 13
                          ? '+4'
                          : isJustDrawn
                            ? 'НОВАЯ'
                            : undefined
                    }
                    style={{ marginLeft: idx === 0 ? 0 : playerOverlap }}
                  />
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

/* ==========================================================================
   2. ДЖИН РАММИ (Gin Rummy) — Exact Recursive Optimal Meld Partition Solver
   ========================================================================== */

/**
 * В Джин Рамми Туз (rank === 14 в core/cards.ts) ВСЕГДА младший:
 * индекс последовательности = 1 (образует стриты Т-2-3, Т-2-3-4),
 * очки балласта (Deadwood) = 1. Картинки (В=11, Д=12, К=13) = 10 очков.
 */
export function ginSequenceIndex(rank: Rank): number {
  if (rank === 14) return 1; // Туз = 1 (младший)
  return rank; // 2..13
}

export function ginDeadwoodPoints(rank: Rank): number {
  if (rank === 14) return 1;  // Туз = 1 очко
  if (rank >= 11) return 10; // Валет (11), Дама (12), Король (13) = 10 очков
  return rank; // 2..10 по номиналу
}

export interface GinMeld {
  type: 'set' | 'run';
  cards: Card[];
  pointsSaved: number;
}

export interface GinHandAnalysis {
  melds: GinMeld[];
  deadwoodCards: Card[];
  deadwoodPoints: number;
  cardMeldMap: Record<string, { type: 'set' | 'run'; meldIndex: number }>;
  groupedCards: Card[];
}

interface CandidateMeldBitmask {
  type: 'set' | 'run';
  mask: number;
  indices: number[];
  pointsSaved: number;
}

export function analyzeGinHand(cards: Card[]): GinHandAnalysis {
  const n = cards.length;
  const candidates: CandidateMeldBitmask[] = [];

  // 1. Все допустимые Сеты (3 или 4 карты одного достоинства)
  const bySeq = new Map<number, number[]>();
  for (let i = 0; i < n; i++) {
    const seq = ginSequenceIndex(cards[i].rank);
    const group = bySeq.get(seq) ?? [];
    group.push(i);
    bySeq.set(seq, group);
  }

  bySeq.forEach((idxs) => {
    if (idxs.length >= 3) {
      // Все тройки (важно: четвёрку иногда выгоднее разделить на сет из 3 + стрит с 4-й картой!)
      for (let a = 0; a < idxs.length - 2; a++) {
        for (let b = a + 1; b < idxs.length - 1; b++) {
          for (let c = b + 1; c < idxs.length; c++) {
            const triple = [idxs[a], idxs[b], idxs[c]];
            const mask = (1 << triple[0]) | (1 << triple[1]) | (1 << triple[2]);
            const pts = triple.reduce((s, idx) => s + ginDeadwoodPoints(cards[idx].rank), 0);
            candidates.push({ type: 'set', mask, indices: triple, pointsSaved: pts });
          }
        }
      }
    }
    if (idxs.length === 4) {
      const mask = (1 << idxs[0]) | (1 << idxs[1]) | (1 << idxs[2]) | (1 << idxs[3]);
      const pts = idxs.reduce((s, idx) => s + ginDeadwoodPoints(cards[idx].rank), 0);
      candidates.push({ type: 'set', mask, indices: [...idxs], pointsSaved: pts });
    }
  });

  // 2. Все допустимые Стриты / Секвенции (3+ карт подряд одной масти, где Туз = 1: Т-2-3..10-В-Д-К)
  for (const suit of SUITS) {
    const suitIndices: number[] = [];
    for (let i = 0; i < n; i++) {
      if (cards[i].suit === suit) suitIndices.push(i);
    }
    suitIndices.sort((a, b) => ginSequenceIndex(cards[a].rank) - ginSequenceIndex(cards[b].rank));

    // Находим все непрерывные подотрезки длины >= 3
    for (let start = 0; start < suitIndices.length; start++) {
      let mask = 1 << suitIndices[start];
      let pts = ginDeadwoodPoints(cards[suitIndices[start]].rank);
      const runIdxs = [suitIndices[start]];

      for (let end = start + 1; end < suitIndices.length; end++) {
        const prevSeq = ginSequenceIndex(cards[suitIndices[end - 1]].rank);
        const curSeq = ginSequenceIndex(cards[suitIndices[end]].rank);
        if (curSeq !== prevSeq + 1) break;

        runIdxs.push(suitIndices[end]);
        mask |= 1 << suitIndices[end];
        pts += ginDeadwoodPoints(cards[suitIndices[end]].rank);

        if (runIdxs.length >= 3) {
          candidates.push({
            type: 'run',
            mask,
            indices: [...runIdxs],
            pointsSaved: pts,
          });
        }
      }
    }
  }

  // 3. Точный рекурсивный поиск непересекающегося набора комбинаций, максимизирующего pointsSaved
  let bestSaved = -1;
  let bestMeldedCount = -1;
  let bestPicked: CandidateMeldBitmask[] = [];
  const currentPicked: CandidateMeldBitmask[] = [];

  function search(startIdx: number, usedMask: number, savedPoints: number, meldedCount: number) {
    if (
      savedPoints > bestSaved ||
      (savedPoints === bestSaved && meldedCount > bestMeldedCount)
    ) {
      bestSaved = savedPoints;
      bestMeldedCount = meldedCount;
      bestPicked = [...currentPicked];
    }

    for (let i = startIdx; i < candidates.length; i++) {
      const cand = candidates[i];
      if ((cand.mask & usedMask) === 0) {
        currentPicked.push(cand);
        search(
          i + 1,
          usedMask | cand.mask,
          savedPoints + cand.pointsSaved,
          meldedCount + cand.indices.length
        );
        currentPicked.pop();
      }
    }
  }

  search(0, 0, 0, 0);

  let usedFinalMask = 0;
  const cardMeldMap: Record<string, { type: 'set' | 'run'; meldIndex: number }> = {};

  const melds: GinMeld[] = bestPicked.map((picked, meldIndex) => {
    usedFinalMask |= picked.mask;
    const meldCards = picked.indices
      .map((idx) => cards[idx])
      .sort((a, b) => {
        const diff = ginSequenceIndex(a.rank) - ginSequenceIndex(b.rank);
        if (diff !== 0) return diff;
        return SUITS.indexOf(a.suit) - SUITS.indexOf(b.suit);
      });
    for (const c of meldCards) {
      cardMeldMap[c.id] = { type: picked.type, meldIndex };
    }
    return {
      type: picked.type,
      cards: meldCards,
      pointsSaved: picked.pointsSaved,
    };
  });

  const deadwoodCards: Card[] = [];
  for (let i = 0; i < n; i++) {
    if ((usedFinalMask & (1 << i)) === 0) {
      deadwoodCards.push(cards[i]);
    }
  }
  deadwoodCards.sort((a, b) => {
    const diff = ginSequenceIndex(a.rank) - ginSequenceIndex(b.rank);
    if (diff !== 0) return diff;
    return SUITS.indexOf(a.suit) - SUITS.indexOf(b.suit);
  });

  const deadwoodPoints = deadwoodCards.reduce((sum, c) => sum + ginDeadwoodPoints(c.rank), 0);
  const groupedCards = [...melds.flatMap((m) => m.cards), ...deadwoodCards];

  return {
    melds,
    deadwoodCards,
    deadwoodPoints,
    cardMeldMap,
    groupedCards,
  };
}

interface BestDiscardOption {
  discardCard: Card;
  remainingHand: Card[];
  analysis: GinHandAnalysis;
}

function findBestGinDiscard(hand11: Card[], forbiddenCardId: string | null): BestDiscardOption {
  let best: BestDiscardOption | null = null;

  for (const candidate of hand11) {
    if (candidate.id === forbiddenCardId) continue;
    const remaining = hand11.filter((c) => c.id !== candidate.id);
    const analysis = analyzeGinHand(remaining);

    if (
      !best ||
      analysis.deadwoodPoints < best.analysis.deadwoodPoints ||
      (analysis.deadwoodPoints === best.analysis.deadwoodPoints &&
        ginDeadwoodPoints(candidate.rank) > ginDeadwoodPoints(best.discardCard.rank))
    ) {
      best = { discardCard: candidate, remainingHand: remaining, analysis };
    }
  }

  // Fallback (не достигается при 11 картах)
  if (!best) {
    const fallbackCard = hand11[hand11.length - 1];
    const remaining = hand11.slice(0, -1);
    return { discardCard: fallbackCard, remainingHand: remaining, analysis: analyzeGinHand(remaining) };
  }

  return best;
}

type GinSortMode = 'melds' | 'rank' | 'suit';

interface GinShowdownResult {
  knocker: 'player' | 'ai' | null;
  winner: 'player' | 'ai' | 'tie';
  verdictTag: string;
  headline: string;
  detail: string;
  bonusPoints: number;
  scoreDiff: number;
  payout: number;
  playerAnalysis: GinHandAnalysis;
  aiAnalysis: GinHandAnalysis;
}

interface GinGameState {
  phase: 'idle' | 'playing' | 'showdown';
  turn: 'player' | 'ai';
  step: 'draw' | 'discard';
  wager: number;
  wagerMode: AccountMode;
  stock: Card[];
  discard: Card[];
  playerHand: Card[];
  aiHand: Card[];
  pickedFromDiscardId: string | null;
  knockArmed: boolean;
  banner: string;
  actionSeq: number;
  showdown: GinShowdownResult | null;
}

const INITIAL_GIN_STATE: GinGameState = {
  phase: 'idle',
  turn: 'player',
  step: 'draw',
  wager: 100,
  wagerMode: 'virtual',
  stock: [],
  discard: [],
  playerHand: [],
  aiHand: [],
  pickedFromDiscardId: null,
  knockArmed: false,
  banner: 'Выберите ставку партии и нажмите «Сдать 10 карт» для начала дуэли в Джин Рамми.',
  actionSeq: 0,
  showdown: null,
};

/* ==========================================================================
   2. ДЖИН РАММИ (Gin Rummy) — Interactive Salon Table Component
   ========================================================================== */

const GinRummyTable: React.FC<{ onOpenWallet: () => void }> = ({ onOpenWallet }) => {
  const { state: econ, canAfford, placeWager, settlePayout } = useEconomy();
  const chipOptions = useMemo(() => getStakeChipsForMode(econ.accountMode), [econ.accountMode]);
  const [stake, setStake] = useState<number>(() => chipOptions[1] ?? chipOptions[0]);
  const [sortMode, setSortMode] = useState<GinSortMode>('melds');
  const [showRules, setShowRules] = useState(false);
  const [game, setGame] = useState<GinGameState>(INITIAL_GIN_STATE);

  const spec = useMemo(() => GAMES_CATALOG.find((g) => g.id === 'gin-rummy'), []);
  const isLocked = game.phase === 'playing';

  useEffect(() => {
    if (!isLocked && !chipOptions.includes(stake)) {
      setStake(chipOptions[1] ?? chipOptions[0]);
    }
  }, [chipOptions, isLocked, stake]);

  const startNewGinDeal = () => {
    if (!canAfford(stake, econ.accountMode)) {
      foley.tap();
      onOpenWallet();
      return;
    }
    const ok = placeWager(stake, 'Джин Рамми', econ.accountMode);
    if (!ok) {
      onOpenWallet();
      return;
    }

    foley.shuffle();
    const deck = shuffleCards(createDeck('52'));
    const playerHand = deck.slice(0, 10);
    const aiHand = deck.slice(10, 20);
    const upcard = deck[20];
    const stock = deck.slice(21);

    setGame({
      phase: 'playing',
      turn: 'player',
      step: 'draw',
      wager: stake,
      wagerMode: econ.accountMode,
      stock,
      discard: [upcard],
      playerHand,
      aiHand,
      pickedFromDiscardId: null,
      knockArmed: false,
      banner: `Фаза добора: возьмите 11-ю карту из закрытой колоды или открытый сброс (${getCardFullNameRu(upcard)}).`,
      actionSeq: 1,
      showdown: null,
    });
  };

  // Текущий анализ руки игрока (10 или 11 карт)
  const playerAnalysis = useMemo(() => analyzeGinHand(game.playerHand), [game.playerHand]);

  // Предрасчёт всех возможных сбросов в фазе 11 карт (для Стука <= 10 и Чистого Джина === 0)
  const discardOptionsMap = useMemo(() => {
    const map = new Map<string, GinHandAnalysis>();
    if (game.phase !== 'playing' || game.turn !== 'player' || game.step !== 'discard') {
      return map;
    }
    for (const c of game.playerHand) {
      if (c.id === game.pickedFromDiscardId) continue;
      const rem = game.playerHand.filter((x) => x.id !== c.id);
      map.set(c.id, analyzeGinHand(rem));
    }
    return map;
  }, [game.phase, game.turn, game.step, game.playerHand, game.pickedFromDiscardId]);

  const bestPlayerKnockOption = useMemo(() => {
    if (game.phase !== 'playing' || game.turn !== 'player' || game.step !== 'discard') return null;
    const best = findBestGinDiscard(game.playerHand, game.pickedFromDiscardId);
    return best.analysis.deadwoodPoints <= 10 ? best : null;
  }, [game.phase, game.turn, game.step, game.playerHand, game.pickedFromDiscardId]);

  const displayedPlayerHand = useMemo(() => {
    if (sortMode === 'melds') return playerAnalysis.groupedCards;
    if (sortMode === 'rank') {
      return [...game.playerHand].sort((a, b) => {
        const diff = ginSequenceIndex(a.rank) - ginSequenceIndex(b.rank);
        return diff !== 0 ? diff : SUITS.indexOf(a.suit) - SUITS.indexOf(b.suit);
      });
    }
    return [...game.playerHand].sort((a, b) => {
      const sDiff = SUITS.indexOf(a.suit) - SUITS.indexOf(b.suit);
      return sDiff !== 0 ? sDiff : ginSequenceIndex(a.rank) - ginSequenceIndex(b.rank);
    });
  }, [game.playerHand, playerAnalysis.groupedCards, sortMode]);

  const resolveGinShowdown = (
    knocker: 'player' | 'ai' | null,
    finalPlayerHand10: Card[],
    finalAiHand10: Card[],
    finalStock: Card[],
    finalDiscard: Card[],
    wager: number,
    wagerMode: AccountMode
  ) => {
    const pEval = analyzeGinHand(finalPlayerHand10);
    const aEval = analyzeGinHand(finalAiHand10);

    // Ничья по исчерпанию колоды (осталось <= 2 карт без стука)
    if (knocker === null) {
      settlePayout(wager, wager, 'Джин Рамми', 'Ничья — колода дошла до стены (2 карты)', wagerMode);
      setGame((prev) => ({
        ...prev,
        phase: 'showdown',
        playerHand: finalPlayerHand10,
        aiHand: finalAiHand10,
        stock: finalStock,
        discard: finalDiscard,
        knockArmed: false,
        banner: 'В закрытой колоде осталось 2 карты без Стука — по правилам Джин Рамми объявляется ничья.',
        showdown: {
          knocker: null,
          winner: 'tie',
          verdictTag: 'Стена колоды',
          headline: 'Розыгрыш без Стука — Возврат ставки',
          detail: `Ваш балласт: ${pEval.deadwoodPoints} очк. • Балласт соперника: ${aEval.deadwoodPoints} очк.`,
          bonusPoints: 0,
          scoreDiff: 0,
          payout: wager,
          playerAnalysis: pEval,
          aiAnalysis: aEval,
        },
      }));
      return;
    }

    const knockerEval = knocker === 'player' ? pEval : aEval;
    const defenderEval = knocker === 'player' ? aEval : pEval;
    const isGin = knockerEval.deadwoodPoints === 0;
    const isUndercut = !isGin && defenderEval.deadwoodPoints <= knockerEval.deadwoodPoints;

    let winner: 'player' | 'ai';
    let verdictTag: string;
    let bonusPoints = 0;
    let scoreDiff = 0;

    if (isGin) {
      winner = knocker;
      verdictTag = 'Чистый ДЖИН (+25)';
      bonusPoints = 25;
      scoreDiff = 25 + defenderEval.deadwoodPoints;
    } else if (isUndercut) {
      winner = knocker === 'player' ? 'ai' : 'player';
      verdictTag = 'Подрез (Undercut +25)';
      bonusPoints = 25;
      scoreDiff = 25 + (knockerEval.deadwoodPoints - defenderEval.deadwoodPoints);
    } else {
      winner = knocker;
      verdictTag = 'Точный Стук';
      bonusPoints = 0;
      scoreDiff = defenderEval.deadwoodPoints - knockerEval.deadwoodPoints;
    }

    const roundMoney = (val: number) =>
      wagerMode === 'real_usd' ? Math.round(val * 100) / 100 : Math.round(val);

    let payout = 0;
    if (winner === 'player') {
      const mult = isGin ? 2.5 : isUndercut ? 2.25 : 2;
      payout = roundMoney(wager * mult);
      settlePayout(payout, wager, 'Джин Рамми', `${verdictTag} (+${scoreDiff} очк.)`, wagerMode);
    } else {
      settlePayout(0, wager, 'Джин Рамми', `Поражение — ${verdictTag} (${scoreDiff} очк.)`, wagerMode);
    }

    const headline =
      winner === 'player'
        ? isGin
          ? 'Чистый ДЖИН! Безупречная рука (0 балласта)'
          : isUndercut
            ? 'Подрез! Вы переиграли Стук соперника'
            : 'Ваш Стук сыграл — Победа в раздаче!'
        : isGin
          ? 'Соперник собрал Чистый ДЖИН!'
          : isUndercut
            ? 'Подрез! У соперника балласт оказался не выше вашего'
            : 'Стук соперника принёс ему победу';

    const detail = `Балласт: Вы ${pEval.deadwoodPoints} очк. — Соперник ${aEval.deadwoodPoints} очк. • Счёт комбинаций: +${scoreDiff} очк.${bonusPoints > 0 ? ` (включая бонус +${bonusPoints})` : ''}.`;

    setGame((prev) => ({
      ...prev,
      phase: 'showdown',
      playerHand: finalPlayerHand10,
      aiHand: finalAiHand10,
      stock: finalStock,
      discard: finalDiscard,
      knockArmed: false,
      banner: `${headline} (${detail})`,
      showdown: {
        knocker,
        winner,
        verdictTag,
        headline,
        detail,
        bonusPoints,
        scoreDiff,
        payout,
        playerAnalysis: pEval,
        aiAnalysis: aEval,
      },
    }));
  };

  // Фаза 1 игрока: взять 11-ю карту из закрытой колоды или открытого сброса
  const handlePlayerDrawStock = () => {
    if (game.phase !== 'playing' || game.turn !== 'player' || game.step !== 'draw') return;
    if (game.stock.length === 0) return;

    foley.cardSlide();
    const nextStock = [...game.stock];
    const drawn = nextStock.pop()!;
    const nextHand = [...game.playerHand, drawn];
    const bestAfter = findBestGinDiscard(nextHand, null);

    setGame((prev) => ({
      ...prev,
      stock: nextStock,
      playerHand: nextHand,
      step: 'discard',
      pickedFromDiscardId: null,
      knockArmed: false,
      banner:
        bestAfter.analysis.deadwoodPoints === 0
          ? `Вы взяли ${getCardFullNameRu(drawn)} — доступен Чистый ДЖИН!`
          : bestAfter.analysis.deadwoodPoints <= 10
            ? `Вы взяли ${getCardFullNameRu(drawn)} — сбросьте карту или объявите «Стук» (балласт ${bestAfter.analysis.deadwoodPoints} очк.)!`
            : `Вы взяли ${getCardFullNameRu(drawn)}. Фаза сброса: выберите или смахните лишнюю 11-ю карту.`,
      actionSeq: prev.actionSeq + 1,
    }));
  };

  const handlePlayerTakeDiscard = () => {
    if (game.phase !== 'playing' || game.turn !== 'player' || game.step !== 'draw') return;
    if (game.discard.length === 0) return;

    foley.cardSnap();
    const nextDiscard = [...game.discard];
    const taken = nextDiscard.pop()!;
    const nextHand = [...game.playerHand, taken];
    const bestAfter = findBestGinDiscard(nextHand, taken.id);

    setGame((prev) => ({
      ...prev,
      discard: nextDiscard,
      playerHand: nextHand,
      step: 'discard',
      pickedFromDiscardId: taken.id,
      knockArmed: false,
      banner:
        bestAfter.analysis.deadwoodPoints === 0
          ? `Вы забрали ${getCardFullNameRu(taken)} — доступен Чистый ДЖИН!`
          : bestAfter.analysis.deadwoodPoints <= 10
            ? `Вы забрали ${getCardFullNameRu(taken)} — можно объявить «Стук» (${bestAfter.analysis.deadwoodPoints} очк.) или сбросить другую карту.`
            : `Вы забрали ${getCardFullNameRu(taken)}. Сбросьте любую другую карту с руки.`,
      actionSeq: prev.actionSeq + 1,
    }));
  };

  // Фаза 2 игрока: обычный сброс либо Стук / Чистый ДЖИН
  const handlePlayerDiscardCard = (card: Card, forceKnock = false) => {
    if (game.phase !== 'playing' || game.turn !== 'player' || game.step !== 'discard') return;

    if (card.id === game.pickedFromDiscardId) {
      foley.tap();
      setGame((prev) => ({
        ...prev,
        banner: 'По правилам Джин Рамми нельзя сразу сбрасывать карту, только что взятую из открытого сброса.',
      }));
      return;
    }

    const remaining10 = game.playerHand.filter((c) => c.id !== card.id);
    const nextDiscard = [...game.discard, card];
    const remEval = analyzeGinHand(remaining10);

    // Если игрок активировал режим Стука (или нажал кнопку Стук/Джин), либо при сбросе получился Чистый ДЖИН (0 балласта)
    const shouldKnock =
      remEval.deadwoodPoints === 0 ||
      (forceKnock && remEval.deadwoodPoints <= 10) ||
      (game.knockArmed && remEval.deadwoodPoints <= 10);

    if (shouldKnock) {
      foley.cardSnap();
      resolveGinShowdown(
        'player',
        remaining10,
        game.aiHand,
        game.stock,
        nextDiscard,
        game.wager,
        game.wagerMode
      );
      return;
    }

    foley.cardSnap();

    // Проверка стены (осталось <= 2 карт в колоде без стука)
    if (game.stock.length <= 2) {
      resolveGinShowdown(
        null,
        remaining10,
        game.aiHand,
        game.stock,
        nextDiscard,
        game.wager,
        game.wagerMode
      );
      return;
    }

    setGame((prev) => ({
      ...prev,
      playerHand: remaining10,
      discard: nextDiscard,
      turn: 'ai',
      step: 'draw',
      pickedFromDiscardId: null,
      knockArmed: false,
      banner: `Вы сбросили ${getCardFullNameRu(card)}. Ход соперника...`,
      actionSeq: prev.actionSeq + 1,
    }));
  };

  // Интеллект соперника Джин Рамми (оценка сброса, оптимальный добор, сброс макс. балласта, Стук при <= 7)
  useEffect(() => {
    if (game.phase !== 'playing' || game.turn !== 'ai') return;

    const timer = window.setTimeout(() => {
      const currentEval = analyzeGinHand(game.aiHand);
      const topDiscard = game.discard[game.discard.length - 1] ?? null;

      let tookFromDiscard = false;
      let nextStock = [...game.stock];
      let nextDiscard = [...game.discard];
      let aiHand11: Card[] = [];
      let forbiddenId: string | null = null;

      if (topDiscard) {
        const simBest = findBestGinDiscard([...game.aiHand, topDiscard], topDiscard.id);
        const reduction = currentEval.deadwoodPoints - simBest.analysis.deadwoodPoints;
        if (reduction >= 3 || simBest.analysis.deadwoodPoints <= 7) {
          tookFromDiscard = true;
          nextDiscard.pop();
          aiHand11 = [...game.aiHand, topDiscard];
          forbiddenId = topDiscard.id;
        }
      }

      if (!tookFromDiscard) {
        if (nextStock.length === 0) {
          resolveGinShowdown(
            null,
            game.playerHand,
            game.aiHand,
            nextStock,
            nextDiscard,
            game.wager,
            game.wagerMode
          );
          return;
        }
        const drawn = nextStock.pop()!;
        aiHand11 = [...game.aiHand, drawn];
      }

      foley.cardSlide();

      // ИИ выбирает карту для сброса, минимизируя балласт (при равенстве — сбрасывает старшую несвязанную карту)
      const bestChoice = findBestGinDiscard(aiHand11, forbiddenId);
      const finalAi10 = bestChoice.remainingHand;
      const finalDiscard = [...nextDiscard, bestChoice.discardCard];

      // Соперник стучит при балласте <= 7 или объявляет Чистый ДЖИН при 0
      if (bestChoice.analysis.deadwoodPoints <= 7) {
        foley.cardSnap();
        resolveGinShowdown(
          'ai',
          game.playerHand,
          finalAi10,
          nextStock,
          finalDiscard,
          game.wager,
          game.wagerMode
        );
        return;
      }

      if (nextStock.length <= 2) {
        resolveGinShowdown(
          null,
          game.playerHand,
          finalAi10,
          nextStock,
          finalDiscard,
          game.wager,
          game.wagerMode
        );
        return;
      }

      setTimeout(() => foley.cardSnap(), 160);
      const actionNote = tookFromDiscard
        ? `забрал ${getCardFullNameRu(topDiscard!)} из сброса`
        : 'взял карту из закрытой колоды';

      setGame((prev) => ({
        ...prev,
        stock: nextStock,
        discard: finalDiscard,
        aiHand: finalAi10,
        turn: 'player',
        step: 'draw',
        pickedFromDiscardId: null,
        knockArmed: false,
        banner: `Соперник ${actionNote} и сбросил ${getCardFullNameRu(bestChoice.discardCard)}. Ваш ход — фаза добора!`,
        actionSeq: prev.actionSeq + 1,
      }));
    }, 780);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.phase, game.turn, game.actionSeq]);

  const topDiscard = game.discard[game.discard.length - 1] ?? null;
  const canDrawPhase = game.phase === 'playing' && game.turn === 'player' && game.step === 'draw';
  const canDiscardPhase =
    game.phase === 'playing' && game.turn === 'player' && game.step === 'discard';

  // Для отображения карточек ИИ при вскрытии группируем их комбинации
  const aiDisplayCards =
    game.phase === 'showdown' && game.showdown
      ? game.showdown.aiAnalysis.groupedCards
      : game.aiHand;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', width: '100%' }}>
      <TableStakeBar
        stake={stake}
        onChangeStake={setStake}
        locked={isLocked}
        potLabel={isLocked ? 'Банк раздачи' : 'Ставка партии'}
        potAmount={isLocked ? game.wager * 2 : stake}
        onOpenWallet={onOpenWallet}
        chips={chipOptions}
      />

      {/* Salon Felt Arena */}
      <div
        style={{
          ...SALON_GLASS,
          position: 'relative',
          padding: '1.25rem 1.35rem 1.4rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem',
          minHeight: 'var(--arena-min-height)',
          justifyContent: 'space-between',
          overflow: 'hidden',
        }}
      >
        <div
          aria-hidden="true"
          style={{
            pointerEvents: 'none',
            position: 'absolute',
            inset: 14,
            borderRadius: 16,
            border: '1px solid rgba(200, 159, 83, 0.2)',
          }}
        />
        {/* Top Header: Opponent Info, Phase Pill & Rules */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.75rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
            <span style={SALON_PILL}>
              <IconShield size={15} color="#D8B162" />
              <span>Соперник Джин-Салона</span>
              {game.phase === 'showdown' && game.showdown && (
                <strong className="tabular" style={{ color: '#F3D592' }}>
                  • Балласт: {game.showdown.aiAnalysis.deadwoodPoints} очк.
                </strong>
              )}
            </span>

            {game.phase === 'playing' && (
              <span
                style={{
                  ...SALON_PILL,
                  background:
                    game.turn === 'player'
                      ? 'rgba(76, 217, 139, 0.16)'
                      : 'rgba(216, 177, 98, 0.16)',
                  borderColor:
                    game.turn === 'player'
                      ? 'rgba(76, 217, 139, 0.45)'
                      : 'rgba(216, 177, 98, 0.42)',
                  color: game.turn === 'player' ? '#9BF0BE' : '#F5DFA8',
                }}
              >
                {game.turn === 'ai'
                  ? 'Ход соперника...'
                  : game.step === 'draw'
                    ? 'Шаг 1: Фаза добора (возьмите карту)'
                    : 'Шаг 2: Фаза сброса или Стука'}
              </span>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <button
              type="button"
              onClick={() => {
                foley.tap();
                setShowRules((v) => !v);
              }}
              style={{ ...SUBTLE_ACTION_BTN, padding: '0.36rem 0.8rem', fontSize: '0.77rem' }}
            >
              <IconBook size={14} color="#D8B162" />
              <span>Памятка Джин Рамми</span>
            </button>
            {game.phase !== 'idle' && (
              <button
                type="button"
                onClick={startNewGinDeal}
                disabled={isLocked}
                style={{
                  ...SUBTLE_ACTION_BTN,
                  padding: '0.36rem 0.8rem',
                  fontSize: '0.77rem',
                  opacity: isLocked ? 0.45 : 1,
                  cursor: isLocked ? 'not-allowed' : 'pointer',
                }}
              >
                <IconRefresh size={14} />
                <span>Новая сдача</span>
              </button>
            )}
          </div>
        </div>

        {/* Collapsible Rules Drawer */}
        <AnimatePresence>
          {showRules && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              style={{
                padding: '0.85rem 1rem',
                borderRadius: 16,
                background: 'rgba(8, 16, 13, 0.8)',
                border: '1px solid rgba(216, 177, 98, 0.35)',
                color: 'rgba(250, 246, 238, 0.88)',
                fontSize: '0.79rem',
                lineHeight: 1.5,
                display: 'grid',
                gap: '0.35rem',
              }}
            >
              <div style={{ fontWeight: 700, color: '#F5DFA8', marginBottom: 2 }}>
                Правила и подсчёт балласта в «Джин Рамми» (52 карты)
              </div>
              <div>• Собирайте непересекающиеся <strong>СЕТЫ</strong> (3–4 карты одного достоинства) и <strong>СТРИТЫ</strong> (3+ карт подряд одной масти).</div>
              <div>• <strong>Туз всегда младший (1 очко)</strong>: образует стриты <strong>Т-2-3</strong>, <strong>Т-2-3-4</strong>. Карты 2..10 дают номинал, а Валет, Дама и Король — по 10 очков балласта.</div>
              <div>• При балласте после сброса <strong>10 или меньше</strong> доступен <strong>«Стук (Knock)»</strong>. При <strong>0 очков</strong> — <strong>«Чистый ДЖИН!»</strong> (+25 очков и повышенная выплата ×2.5). Если у защищающегося балласт не больше стучащего — <strong>«Подрез (Undercut)»</strong> (+25 очков!).</div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Opponent Hand (Face-down during play, revealed with melds & deadwood on Showdown) */}
        {game.phase !== 'idle' && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.35rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap' }}>
              {aiDisplayCards.map((card, idx) => {
                const revealed = game.phase === 'showdown';
                const meldInfo = revealed && game.showdown ? game.showdown.aiAnalysis.cardMeldMap[card.id] : undefined;
                const prevCard = idx > 0 ? aiDisplayCards[idx - 1] : null;
                const prevMeld =
                  revealed && game.showdown && prevCard
                    ? game.showdown.aiAnalysis.cardMeldMap[prevCard.id]
                    : undefined;
                const isNewAiGroup =
                  revealed && idx > 0 && ((meldInfo?.meldIndex ?? -1) !== (prevMeld?.meldIndex ?? -1));

                return (
                  <PlayingCard
                    key={card.id}
                    card={card}
                    faceUp={revealed}
                    backId={econ.equippedBack}
                    locale={econ.indexLocale}
                    fourColor={econ.fourColorDeck}
                    size="sm"
                    highlighted={Boolean(meldInfo)}
                    badge={
                      meldInfo
                        ? meldInfo.type === 'set'
                          ? 'СЕТ'
                          : 'СТРИТ'
                        : undefined
                    }
                    style={{ marginLeft: idx === 0 ? 0 : revealed ? (isNewAiGroup ? 12 : -10) : -20 }}
                  />
                );
              })}
            </div>
          </div>
        )}

        {/* Center Stage: Idle Welcome OR Stock + Open Discard + Knock Controls */}
        {game.phase === 'idle' ? (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              gap: '1rem',
              padding: '2.1rem 1rem',
              margin: 'auto 0',
            }}
          >
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.38rem 0.9rem',
                borderRadius: 999,
                background: 'rgba(216, 177, 98, 0.14)',
                border: '1px solid rgba(216, 177, 98, 0.4)',
                color: '#F5DFA8',
                fontSize: '0.78rem',
                fontWeight: 700,
              }}
            >
              <SuitPip suit="hearts" size={15} colorOverride="#F5DFA8" />
              <span>Колода 52 карты • Дуэль на 10 карт • Авто-просчёт комбинаций</span>
            </div>

            <div style={{ maxWidth: 540 }}>
              <h2
                style={{
                  margin: '0 0 0.45rem',
                  fontSize: '1.45rem',
                  fontWeight: 700,
                  color: '#FAF6EE',
                  letterSpacing: '-0.02em',
                }}
              >
                {spec?.title ?? 'Джин Рамми (Gin Rummy)'}
              </h2>
              <p
                style={{
                  margin: 0,
                  fontSize: '0.88rem',
                  color: 'rgba(250, 246, 238, 0.75)',
                  lineHeight: 1.5,
                }}
              >
                Интеллектуальная классика нью-йоркских и лондонских клубов: соединяйте карты в сеты и одномастные стриты (Туз — младший в Т-2-3), снижайте балласт до 10 очков для Стука или закрывайте Чистый Джин.
              </p>
            </div>

            <button type="button" onClick={startNewGinDeal} style={GOLD_ACTION_BTN}>
              <IconLayers size={17} color="#17181A" />
              <span>Сдать 10 карт — {formatMoney(stake, econ.accountMode)}</span>
            </button>
          </div>
        ) : (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '0.85rem',
              padding: '0.35rem 0',
            }}
          >
            {/* Table Status Banner */}
            <div
              style={{
                fontSize: '0.87rem',
                fontWeight: 600,
                color: '#FAF6EE',
                textAlign: 'center',
                maxWidth: 640,
                lineHeight: 1.4,
              }}
            >
              {game.banner}
            </div>

            {/* Center Stock & Discard Piles */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '1.8rem',
                flexWrap: 'wrap',
              }}
            >
              {/* Closed Stock Pile */}
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.4rem' }}>
                {game.stock.length > 0 ? (
                  <div style={{ position: 'relative' }}>
                    {game.stock.length > 3 && (
                      <div
                        style={{
                          position: 'absolute',
                          top: 4,
                          left: 4,
                          width: 94,
                          height: 132,
                          borderRadius: 11,
                          background: 'rgba(0,0,0,0.28)',
                          border: '1px solid rgba(255,255,255,0.14)',
                        }}
                      />
                    )}
                    <PlayingCard
                      card={game.stock[game.stock.length - 1]}
                      faceUp={false}
                      backId={econ.equippedBack}
                      size="md"
                      playable={canDrawPhase}
                      onClick={canDrawPhase ? handlePlayerDrawStock : undefined}
                      badge={`${game.stock.length}`}
                    />
                  </div>
                ) : (
                  <div
                    style={{
                      width: 94,
                      height: 132,
                      borderRadius: 11,
                      border: '1.5px dashed rgba(255,250,240,0.22)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'rgba(250,246,238,0.5)',
                      fontSize: '0.75rem',
                    }}
                  >
                    Пусто
                  </div>
                )}
                <span
                  className="type-caption"
                  style={{
                    color: game.stock.length <= 6 ? '#F5DFA8' : 'rgba(250,246,238,0.7)',
                    fontSize: '0.74rem',
                    fontWeight: canDrawPhase ? 700 : 500,
                  }}
                >
                  {canDrawPhase ? 'Взять из колоды' : `Колода (${game.stock.length})`}
                </span>
              </div>

              {/* Open Discard Pile */}
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.4rem' }}>
                {topDiscard ? (
                  <div style={{ position: 'relative', isolation: 'isolate' }}>
                    {game.discard.length > 1 && (
                      <div
                        style={{
                          position: 'absolute',
                          top: -3,
                          left: -5,
                          transform: 'rotate(-3.5deg)',
                          zIndex: 1,
                        }}
                      >
                        <PlayingCard
                          card={game.discard[game.discard.length - 2]}
                          faceUp
                          dealFrom="none"
                          backId={econ.equippedBack}
                          locale={econ.indexLocale}
                          fourColor={econ.fourColorDeck}
                          size="md"
                        />
                      </div>
                    )}
                    <div style={{ position: 'relative', zIndex: 5 }}>
                      <PlayingCard
                        key={topDiscard.id}
                        card={topDiscard}
                        faceUp
                        layoutScope="gin"
                        backId={econ.equippedBack}
                        locale={econ.indexLocale}
                        fourColor={econ.fourColorDeck}
                        size="md"
                        playable={canDrawPhase}
                        onClick={canDrawPhase ? handlePlayerTakeDiscard : undefined}
                        badge={canDrawPhase ? 'ВЗЯТЬ' : undefined}
                      />
                    </div>
                  </div>
                ) : (
                  <div
                    style={{
                      width: 94,
                      height: 132,
                      borderRadius: 11,
                      border: '1.5px dashed rgba(255,250,240,0.22)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'rgba(250,246,238,0.5)',
                      fontSize: '0.75rem',
                    }}
                  >
                    Сброс пуст
                  </div>
                )}
                <span
                  className="type-caption"
                  style={{
                    color: 'rgba(250,246,238,0.7)',
                    fontSize: '0.74rem',
                    fontWeight: canDrawPhase && topDiscard ? 700 : 500,
                  }}
                >
                  {canDrawPhase && topDiscard ? 'Забрать сброс' : `Открытый сброс (${game.discard.length})`}
                </span>
              </div>
            </div>

            {/* Prominent Knock / Pure GIN Action Bar when Deadwood <= 10 */}
            {canDiscardPhase && bestPlayerKnockOption && (
              <motion.div
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.65rem',
                  flexWrap: 'wrap',
                  justifyContent: 'center',
                  padding: '0.5rem 0.8rem',
                  borderRadius: 999,
                  background: 'rgba(216, 177, 98, 0.16)',
                  border: '1px solid rgba(245, 223, 168, 0.5)',
                }}
              >
                <button
                  type="button"
                  onClick={() => handlePlayerDiscardCard(bestPlayerKnockOption.discardCard, true)}
                  style={GOLD_ACTION_BTN}
                >
                  <IconCrown size={17} color="#16171A" />
                  {bestPlayerKnockOption.analysis.deadwoodPoints === 0 ? (
                    <span>
                      Чистый ДЖИН! (сбросить {formatRankIndex(bestPlayerKnockOption.discardCard.rank, econ.indexLocale)}{' '}
                      {SUIT_NAMES_RU[bestPlayerKnockOption.discardCard.suit].gen})
                    </span>
                  ) : (
                    <span className="tabular">
                      Стук (Балласт: {bestPlayerKnockOption.analysis.deadwoodPoints}) — сбросить{' '}
                      {formatRankIndex(bestPlayerKnockOption.discardCard.rank, econ.indexLocale)}{' '}
                      {SUIT_NAMES_RU[bestPlayerKnockOption.discardCard.suit].gen}
                    </span>
                  )}
                </button>

                {bestPlayerKnockOption.analysis.deadwoodPoints > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      foley.tap();
                      setGame((prev) => ({ ...prev, knockArmed: !prev.knockArmed }));
                    }}
                    style={{
                      ...SUBTLE_ACTION_BTN,
                      borderColor: game.knockArmed ? '#9BF0BE' : 'rgba(255,250,240,0.25)',
                      background: game.knockArmed ? 'rgba(76, 217, 139, 0.22)' : 'rgba(255,250,240,0.08)',
                      color: game.knockArmed ? '#9BF0BE' : '#FAF6EE',
                    }}
                  >
                    <IconCheck size={15} />
                    <span>{game.knockArmed ? 'Стук при выборе карты: ВКЛ' : 'Выбрать карту для Стука вручную'}</span>
                  </button>
                )}
              </motion.div>
            )}
          </div>
        )}

        {/* Showdown Verdict Banner */}
        <AnimatePresence>
          {game.phase === 'showdown' && game.showdown && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              style={{
                padding: '1rem 1.15rem',
                borderRadius: 18,
                background:
                  game.showdown.winner === 'player'
                    ? 'linear-gradient(135deg, rgba(24, 62, 43, 0.88), rgba(14, 35, 25, 0.92))'
                    : 'rgba(18, 22, 24, 0.86)',
                border:
                  game.showdown.winner === 'player'
                    ? '1px solid rgba(216, 177, 98, 0.65)'
                    : '1px solid rgba(255, 250, 240, 0.18)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.8rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
                <IconTrophy
                  size={25}
                  color={game.showdown.winner === 'player' ? '#F3D592' : 'rgba(250,246,238,0.6)'}
                />
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <span
                      style={{
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        padding: '0.14rem 0.55rem',
                        borderRadius: 999,
                        background: 'rgba(216, 177, 98, 0.22)',
                        color: '#F5DFA8',
                        border: '1px solid rgba(216, 177, 98, 0.45)',
                      }}
                    >
                      {game.showdown.verdictTag}
                    </span>
                    <span style={{ fontSize: '1.02rem', fontWeight: 700, color: '#FAF6EE' }}>
                      {game.showdown.headline}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.81rem', color: 'rgba(250,246,238,0.78)', marginTop: 3 }}>
                    {game.showdown.detail}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                {game.showdown.payout > 0 && (
                  <span
                    className="tabular"
                    style={{
                      padding: '0.38rem 0.85rem',
                      borderRadius: 999,
                      background: 'rgba(216, 177, 98, 0.22)',
                      border: '1px solid rgba(216, 177, 98, 0.55)',
                      color: '#F5DFA8',
                      fontWeight: 700,
                      fontSize: '0.88rem',
                    }}
                  >
                    +{formatMoney(game.showdown.payout, game.wagerMode)}
                  </span>
                )}
                <button type="button" onClick={startNewGinDeal} style={GOLD_ACTION_BTN}>
                  <IconRefresh size={16} color="#17181A" />
                  <span>Сыграть ещё</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Bottom Player Hand + Live Deadwood Meter + Grouping Sort Switcher */}
        {game.phase !== 'idle' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.6rem',
              }}
            >
              {/* Live Deadwood & Meld Summary */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <span
                  style={{
                    ...SALON_PILL,
                    background:
                      playerAnalysis.deadwoodPoints <= 10
                        ? 'rgba(76, 217, 139, 0.18)'
                        : 'rgba(255, 250, 240, 0.09)',
                    borderColor:
                      playerAnalysis.deadwoodPoints <= 10
                        ? 'rgba(76, 217, 139, 0.5)'
                        : 'rgba(255, 250, 240, 0.18)',
                  }}
                >
                  <span>Балласт (Deadwood):</span>
                  <strong
                    className="tabular"
                    style={{
                      color: playerAnalysis.deadwoodPoints <= 10 ? '#9BF0BE' : '#F3D592',
                      fontSize: '0.9rem',
                    }}
                  >
                    {playerAnalysis.deadwoodPoints} очков
                  </strong>
                </span>

                <span style={{ ...SALON_PILL, fontSize: '0.75rem', color: 'rgba(250,246,238,0.82)' }}>
                  Комбинаций: <strong className="tabular">{playerAnalysis.melds.length}</strong>
                </span>

                {canDiscardPhase && bestPlayerKnockOption && (
                  <span
                    style={{
                      ...SALON_PILL,
                      background: 'rgba(216, 177, 98, 0.2)',
                      borderColor: 'rgba(245, 223, 168, 0.55)',
                      color: '#F5DFA8',
                      fontSize: '0.75rem',
                    }}
                  >
                    После лучшего сброса: {bestPlayerKnockOption.analysis.deadwoodPoints} очк.
                  </span>
                )}
              </div>

              {/* Hand Sorting Switcher */}
              <div className="apple-segmented" style={{ background: 'rgba(255,255,255,0.08)' }}>
                {(
                  [
                    { id: 'melds' as GinSortMode, label: 'Комбинации' },
                    { id: 'rank' as GinSortMode, label: 'По рангу (Т..К)' },
                    { id: 'suit' as GinSortMode, label: 'По масти' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className="apple-segment"
                    data-active={sortMode === opt.id}
                    onClick={() => {
                      foley.tap();
                      setSortMode(opt.id);
                    }}
                    style={{ fontSize: '0.73rem', padding: '0.24rem 0.6rem' }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Player's 10 or 11 Cards Grouped into Stitch Meld Columns ("СЕТ", "СТРИТ", "Свободные карты") */}
            {sortMode === 'melds' ? (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-end',
                  justifyContent: 'center',
                  flexWrap: 'wrap',
                  gap: '1.75rem',
                  padding: '0.45rem 0.4rem 0.15rem',
                  minHeight: 168,
                }}
              >
                {(() => {
                  const groups: { key: string; label: string; isMeld: boolean; cards: Card[] }[] = [];
                  for (const card of displayedPlayerHand) {
                    const meldInfo = playerAnalysis.cardMeldMap[card.id];
                    const gKey = meldInfo ? `meld-${meldInfo.meldIndex}` : 'deadwood';
                    const existing = groups[groups.length - 1];
                    if (existing && existing.key === gKey) {
                      existing.cards.push(card);
                    } else {
                      groups.push({
                        key: gKey,
                        label: meldInfo
                          ? meldInfo.type === 'set'
                            ? 'СЕТ'
                            : 'СТРИТ'
                          : `Свободные карты • Балласт: ${playerAnalysis.deadwoodPoints}`,
                        isMeld: Boolean(meldInfo),
                        cards: [card],
                      });
                    }
                  }
                  let runningIdx = 0;
                  return groups.map((group) => (
                    <div
                      key={group.key}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '0.48rem',
                      }}
                    >
                      <span
                        className="tabular"
                        style={{
                          padding: '0.2rem 0.72rem',
                          borderRadius: 999,
                          background: 'rgba(14, 31, 24, 0.88)',
                          border: group.isMeld
                            ? '1px solid rgba(200, 159, 83, 0.48)'
                            : '1px solid #27332D',
                          color: group.isMeld ? '#C89F53' : '#A1AEA6',
                          fontSize: '0.73rem',
                          fontWeight: 600,
                          letterSpacing: group.isMeld ? '0.05em' : '0.01em',
                        }}
                      >
                        {group.label}
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center' }}>
                        {group.cards.map((card, cIdx) => {
                          const globalIdx = runningIdx++;
                          const isForbiddenDiscard = canDiscardPhase && card.id === game.pickedFromDiscardId;
                          const postDiscardEval = discardOptionsMap.get(card.id);
                          const qualifiesForKnock =
                            canDiscardPhase && Boolean(postDiscardEval && postDiscardEval.deadwoodPoints <= 10);
                          const canClickToDiscard =
                            canDiscardPhase && !isForbiddenDiscard && (!game.knockArmed || qualifiesForKnock);

                          let badge: string | undefined;
                          if (isForbiddenDiscard) {
                            badge = 'ИЗ СБРОСА';
                          } else if (game.knockArmed && qualifiesForKnock && postDiscardEval) {
                            badge =
                              postDiscardEval.deadwoodPoints === 0
                                ? 'ДЖИН!'
                                : `СТУК ${postDiscardEval.deadwoodPoints}`;
                          }

                          return (
                            <PlayingCard
                              key={card.id}
                              card={card}
                              faceUp
                              layoutScope="gin"
                              dealIndex={globalIdx}
                              backId={econ.equippedBack}
                              locale={econ.indexLocale}
                              fourColor={econ.fourColorDeck}
                              size="md"
                              highlighted={group.isMeld}
                              playable={canClickToDiscard && (!group.isMeld || game.knockArmed)}
                              dimmed={isForbiddenDiscard || (game.knockArmed && !qualifiesForKnock)}
                              flickToPlay={canClickToDiscard}
                              onClick={canClickToDiscard ? () => handlePlayerDiscardCard(card) : undefined}
                              badge={badge}
                              style={{
                                marginLeft: cIdx === 0 ? 0 : -18,
                                zIndex: cIdx + 1,
                              }}
                            />
                          );
                        })}
                      </div>
                    </div>
                  ));
                })()}
              </div>
            ) : (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexWrap: 'wrap',
                  padding: '0.55rem 0.4rem 0.15rem',
                  minHeight: 148,
                }}
              >
                {displayedPlayerHand.map((card, idx) => {
                  const meldInfo = playerAnalysis.cardMeldMap[card.id];
                  const isForbiddenDiscard = canDiscardPhase && card.id === game.pickedFromDiscardId;
                  const postDiscardEval = discardOptionsMap.get(card.id);
                  const qualifiesForKnock =
                    canDiscardPhase && Boolean(postDiscardEval && postDiscardEval.deadwoodPoints <= 10);
                  const canClickToDiscard =
                    canDiscardPhase && !isForbiddenDiscard && (!game.knockArmed || qualifiesForKnock);

                  let badge: string | undefined;
                  if (meldInfo) {
                    badge = meldInfo.type === 'set' ? 'СЕТ' : 'СТРИТ';
                  } else if (isForbiddenDiscard) {
                    badge = 'ИЗ СБРОСА';
                  } else if (game.knockArmed && qualifiesForKnock && postDiscardEval) {
                    badge = postDiscardEval.deadwoodPoints === 0 ? 'ДЖИН!' : `СТУК ${postDiscardEval.deadwoodPoints}`;
                  }

                  return (
                    <PlayingCard
                      key={card.id}
                      card={card}
                      faceUp
                      layoutScope="gin"
                      dealIndex={idx}
                      backId={econ.equippedBack}
                      locale={econ.indexLocale}
                      fourColor={econ.fourColorDeck}
                      size="md"
                      highlighted={Boolean(meldInfo)}
                      playable={canClickToDiscard && (!meldInfo || game.knockArmed)}
                      dimmed={isForbiddenDiscard || (game.knockArmed && !qualifiesForKnock)}
                      flickToPlay={canClickToDiscard}
                      onClick={canClickToDiscard ? () => handlePlayerDiscardCard(card) : undefined}
                      badge={badge}
                      style={{
                        marginLeft: idx === 0 ? 0 : -14,
                        zIndex: idx + 1,
                      }}
                    />
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

/* ==========================================================================
   Main Exported Dispatcher for Shedding & Rummy Games
   ========================================================================== */

export const SheddingAndRummyGames: React.FC<GameTableProps> = ({ gameId, onOpenWallet }) => {
  if (gameId === 'gin-rummy') {
    return <GinRummyTable key="gin-rummy" onOpenWallet={onOpenWallet} />;
  }
  return <StoOdnoTable key="sto-odno-101" onOpenWallet={onOpenWallet} />;
};

export default SheddingAndRummyGames;

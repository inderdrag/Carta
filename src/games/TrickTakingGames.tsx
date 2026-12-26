import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Card,
  Rank,
  SUIT_NAMES_RU,
  Suit,
  createDeck,
  formatRankIndex,
  getCardFullNameRu,
  shuffleCards,
} from '../core/cards';
import { formatMoney, useEconomy } from '../core/economy';
import { foley } from '../core/audio';
import { GameTableProps } from '../core/gameCatalog';
import { PlayingCard } from '../components/cards/PlayingCard';
import { OpponentAvatar } from '../components/table/TableRealism';
import { TableStakeBar } from '../components/wallet/TableStakeBar';
import {
  IconCheck,
  IconCrown,
  IconDeck,
  IconLayers,
  IconMoon,
  IconRefresh,
  IconShield,
  IconTrophy,
  SuitPip,
} from '../components/icons/Icons';

/* ==========================================================================
   Shared Constants & Helpers for Trick-Taking Salon
   ========================================================================== */

const SUIT_SORT_ORDER: Record<Suit, number> = {
  spades: 0,
  hearts: 1,
  clubs: 2,
  diamonds: 3,
};

/**
 * Authentic Russian 1000 rank hierarchy: 9 < В(11) < Д(12) < К(13) < 10 < Т(14)
 */
const THOUSAND_RANK_ORDER: readonly Rank[] = [9, 11, 12, 13, 10, 14];

const THOUSAND_RANK_STRENGTH: Record<number, number> = {
  9: 0,
  11: 1,
  12: 2,
  13: 3,
  10: 4,
  14: 5,
};

const THOUSAND_CARD_POINTS: Record<number, number> = {
  14: 11,
  10: 10,
  13: 4,
  12: 3,
  11: 2,
  9: 0,
};

const MARRIAGE_POINTS: Record<Suit, number> = {
  hearts: 100,
  diamonds: 80,
  clubs: 60,
  spades: 40,
};

interface PlayedTrickCard {
  seat: number;
  card: Card;
}

function sortHandStandard(cards: readonly Card[]): Card[] {
  return [...cards].sort((a, b) => {
    if (SUIT_SORT_ORDER[a.suit] !== SUIT_SORT_ORDER[b.suit]) {
      return SUIT_SORT_ORDER[a.suit] - SUIT_SORT_ORDER[b.suit];
    }
    return a.rank - b.rank;
  });
}

function sortHandThousand(cards: readonly Card[]): Card[] {
  return [...cards].sort((a, b) => {
    if (SUIT_SORT_ORDER[a.suit] !== SUIT_SORT_ORDER[b.suit]) {
      return SUIT_SORT_ORDER[a.suit] - SUIT_SORT_ORDER[b.suit];
    }
    return (THOUSAND_RANK_STRENGTH[a.rank] ?? 0) - (THOUSAND_RANK_STRENGTH[b.rank] ?? 0);
  });
}

/* ==========================================================================
   Shared Sub-UI: Brass Parlor Frame, Opponent Mini Card Stack & Seat Plaque
   ========================================================================== */

const ParlorBrassFrame: React.FC = () => (
  <div
    aria-hidden="true"
    style={{
      pointerEvents: 'none',
      position: 'absolute',
      inset: 14,
      borderRadius: 16,
      border: '1px solid rgba(200, 159, 83, 0.24)',
      zIndex: 0,
    }}
  >
    <svg
      style={{ position: 'absolute', top: -1, left: -1, width: 24, height: 24, color: 'rgba(200, 159, 83, 0.72)' }}
      viewBox="0 0 24 24"
      fill="none"
    >
      <path d="M1 16V4a3 3 0 0 1 3-3h12" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="5" cy="5" r="1.5" fill="currentColor" />
    </svg>
    <svg
      style={{ position: 'absolute', top: -1, right: -1, width: 24, height: 24, color: 'rgba(200, 159, 83, 0.72)' }}
      viewBox="0 0 24 24"
      fill="none"
    >
      <path d="M23 16V4a3 3 0 0 0-3-3H8" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="19" cy="5" r="1.5" fill="currentColor" />
    </svg>
    <svg
      style={{ position: 'absolute', bottom: -1, left: -1, width: 24, height: 24, color: 'rgba(200, 159, 83, 0.72)' }}
      viewBox="0 0 24 24"
      fill="none"
    >
      <path d="M1 8v12a3 3 0 0 0 3 3h12" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="5" cy="19" r="1.5" fill="currentColor" />
    </svg>
    <svg
      style={{ position: 'absolute', bottom: -1, right: -1, width: 24, height: 24, color: 'rgba(200, 159, 83, 0.72)' }}
      viewBox="0 0 24 24"
      fill="none"
    >
      <path d="M23 8v12a3 3 0 0 1-3 3H8" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="19" cy="19" r="1.5" fill="currentColor" />
    </svg>
  </div>
);

const MiniCardFan: React.FC<{
  count: number;
  maxVisible?: number;
  backId: ReturnType<typeof useEconomy>['state']['equippedBack'];
}> = ({ count, maxVisible = 7, backId }) => {
  const visible = Math.min(count, maxVisible);
  const dummyCard: Card = { id: 'back-dummy', suit: 'spades', rank: 14, faceUp: false };

  if (count === 0) {
    return (
      <div
        style={{
          height: 46,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '0.73rem',
          color: 'rgba(250, 246, 238, 0.44)',
        }}
      >
        Пусто
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', paddingLeft: visible > 1 ? 14 : 0 }}>
      {Array.from({ length: visible }).map((_, idx) => (
        <div
          key={idx}
          style={{
            marginLeft: idx === 0 ? 0 : -38,
            transform: `rotate(${(idx - (visible - 1) / 2) * 3.2}deg) scale(0.62)`,
            transformOrigin: 'center center',
            height: 50,
            display: 'flex',
            alignItems: 'center',
          }}
        >
          <PlayingCard card={{ ...dummyCard, id: `fan-${idx}` }} faceUp={false} backId={backId} size="xs" />
        </div>
      ))}
    </div>
  );
};

/* ==========================================================================
   1. РУССКАЯ ТЫСЯЧА (1000 С МАРЬЯЖАМИ) — `thousand-1000`
   ========================================================================== */

const THOUSAND_PLAYERS = ['Вы', 'Граф Орлов', 'Княгиня Вера'] as const;

type ThousandPhase = 'bidding' | 'talon_reveal' | 'discard' | 'playing' | 'hand_over';

interface MarriageDeclaration {
  seat: number;
  suit: Suit;
  points: number;
}

interface ThousandHandSummary {
  bidder: number;
  bid: number;
  bidSuccess: boolean;
  cardPoints: [number, number, number];
  marriagePoints: [number, number, number];
  deltas: [number, number, number];
  newMatchScores: [number, number, number];
  matchWinner: number | null;
  payout: number;
  wager: number;
}

function estimateAiMaxBid1000(hand: readonly Card[]): 90 | 100 | 110 | 120 {
  let pts = 0;
  for (const c of hand) {
    if (c.rank === 14) pts += 11;
    else if (c.rank === 10) {
      const hasAce = hand.some((x) => x.suit === c.suit && x.rank === 14);
      const suitLen = hand.filter((x) => x.suit === c.suit).length;
      pts += hasAce || suitLen >= 2 ? 10 : 5;
    } else if (c.rank === 13) {
      pts += 3;
    }
  }

  let marriageBonus = 0;
  for (const suit of ['hearts', 'diamonds', 'clubs', 'spades'] as Suit[]) {
    const hasK = hand.some((c) => c.suit === suit && c.rank === 13);
    const hasQ = hand.some((c) => c.suit === suit && c.rank === 12);
    if (hasK && hasQ) {
      marriageBonus += MARRIAGE_POINTS[suit];
    } else if (hasK || hasQ) {
      marriageBonus += 8;
    }
  }

  const expected = pts + marriageBonus + 16; // expected talon value
  if (expected >= 134) return 120;
  if (expected >= 114) return 110;
  if (expected >= 96) return 100;
  return 90;
}

function getLegalCards1000(hand: readonly Card[], trick: readonly PlayedTrickCard[], trumpSuit: Suit | null): Card[] {
  if (trick.length === 0) return [...hand];
  const ledSuit = trick[0].card.suit;
  const sameSuit = hand.filter((c) => c.suit === ledSuit);
  if (sameSuit.length > 0) return sameSuit;

  if (trumpSuit !== null) {
    const trumps = hand.filter((c) => c.suit === trumpSuit);
    if (trumps.length > 0) return trumps;
  }
  return [...hand];
}

function evaluateTrickWinner1000(trick: readonly PlayedTrickCard[], trumpSuit: Suit | null): number {
  const ledSuit = trick[0].card.suit;
  let best = trick[0];

  for (let i = 1; i < trick.length; i++) {
    const candidate = trick[i];
    const candIsTrump = trumpSuit !== null && candidate.card.suit === trumpSuit;
    const bestIsTrump = trumpSuit !== null && best.card.suit === trumpSuit;

    if (candIsTrump && !bestIsTrump) {
      best = candidate;
    } else if (candIsTrump && bestIsTrump) {
      if (THOUSAND_RANK_STRENGTH[candidate.card.rank] > THOUSAND_RANK_STRENGTH[best.card.rank]) {
        best = candidate;
      }
    } else if (!bestIsTrump && candidate.card.suit === ledSuit) {
      if (THOUSAND_RANK_STRENGTH[candidate.card.rank] > THOUSAND_RANK_STRENGTH[best.card.rank]) {
        best = candidate;
      }
    }
  }
  return best.seat;
}

function chooseAiDiscard1000(hand10: readonly Card[]): { kept: Card[]; discarded: Card[] } {
  const marriageSuits = new Set<Suit>();
  for (const s of ['hearts', 'diamonds', 'clubs', 'spades'] as Suit[]) {
    if (hand10.some((c) => c.suit === s && c.rank === 13) && hand10.some((c) => c.suit === s && c.rank === 12)) {
      marriageSuits.add(s);
    }
  }

  const scored = hand10.map((card) => {
    let keepScore = THOUSAND_RANK_STRENGTH[card.rank] * 10;
    if (card.rank === 14) keepScore += 45;
    if (card.rank === 10) {
      const hasProtection = hand10.some((c) => c.suit === card.suit && c.id !== card.id);
      keepScore += hasProtection ? 34 : 12;
    }
    if ((card.rank === 13 || card.rank === 12) && marriageSuits.has(card.suit)) {
      keepScore += 70 + MARRIAGE_POINTS[card.suit] * 0.4;
    }
    return { card, keepScore };
  });

  scored.sort((a, b) => a.keepScore - b.keepScore);
  const discarded = scored.slice(0, 3).map((x) => x.card);
  const kept = sortHandThousand(scored.slice(3).map((x) => x.card));
  return { kept, discarded };
}

function chooseAiCard1000(
  hand: readonly Card[],
  trick: readonly PlayedTrickCard[],
  trumpSuit: Suit | null,
  declaredMarriages: readonly Suit[]
): Card {
  const legal = getLegalCards1000(hand, trick, trumpSuit);
  if (legal.length === 1) return legal[0];

  // Leading a trick
  if (trick.length === 0) {
    // Priority 1: Declare highest-value available Marriage!
    const marriageSuits: Suit[] = ['hearts', 'diamonds', 'clubs', 'spades'];
    for (const s of marriageSuits) {
      if (declaredMarriages.includes(s)) continue;
      const king = legal.find((c) => c.suit === s && c.rank === 13);
      const queen = legal.find((c) => c.suit === s && c.rank === 12);
      if (king && queen) {
        const hasAce = legal.some((c) => c.suit === s && c.rank === 14);
        return hasAce ? king : queen;
      }
    }

    // Priority 2: Lead Aces to cash safe tricks & draw cards
    const aces = legal.filter((c) => c.rank === 14);
    if (aces.length > 0) {
      const trumpAce = trumpSuit ? aces.find((c) => c.suit === trumpSuit) : undefined;
      return trumpAce ?? aces[0];
    }

    // Priority 3: Lead lowest non-marriage card
    const sortedAsc = [...legal].sort(
      (a, b) => THOUSAND_RANK_STRENGTH[a.rank] - THOUSAND_RANK_STRENGTH[b.rank]
    );
    return sortedAsc[0];
  }

  // Following in a trick: check if we can win it profitably
  const winningOptions = legal.filter((candidate) => {
    const simulated = [...trick, { seat: 99, card: candidate }];
    return evaluateTrickWinner1000(simulated, trumpSuit) === 99;
  });

  if (winningOptions.length > 0) {
    // Win with strongest if last to play or cashing 10/Ace, otherwise cheapest winner
    const sortedWinners = [...winningOptions].sort(
      (a, b) => THOUSAND_RANK_STRENGTH[a.rank] - THOUSAND_RANK_STRENGTH[b.rank]
    );
    if (trick.length === 2) {
      const tenWinner = sortedWinners.find((c) => c.rank === 10);
      if (tenWinner) return tenWinner;
    }
    return sortedWinners[0];
  }

  // Cannot win: slough lowest point value card (protecting K/Q pairs if possible)
  const sortedSlough = [...legal].sort(
    (a, b) => THOUSAND_CARD_POINTS[a.rank] - THOUSAND_CARD_POINTS[b.rank]
  );
  return sortedSlough[0];
}

interface InitialDeal1000 {
  hands: [Card[], Card[], Card[]];
  talon: Card[];
  aiMaxBids: [number, 90 | 100 | 110 | 120, 90 | 100 | 110 | 120];
}

function dealThousandHand(): InitialDeal1000 {
  const deck = shuffleCards(createDeck('24'));
  const h0 = sortHandThousand(deck.slice(0, 7));
  const h1 = sortHandThousand(deck.slice(7, 14));
  const h2 = sortHandThousand(deck.slice(14, 21));
  const talon = deck.slice(21, 24);
  return {
    hands: [h0, h1, h2],
    talon,
    aiMaxBids: [120, estimateAiMaxBid1000(h1), estimateAiMaxBid1000(h2)],
  };
}

const Thousand1000Table: React.FC<{ onOpenWallet: () => void }> = ({ onOpenWallet }) => {
  const { state: econ, canAfford, placeWager, settlePayout } = useEconomy();

  const [stake, setStake] = useState<number>(100);
  const [activeWager, setActiveWager] = useState<number>(0);
  const [wagerLocked, setWagerLocked] = useState<boolean>(false);

  const [matchScores, setMatchScores] = useState<[number, number, number]>([0, 0, 0]);
  const [handNumber, setHandNumber] = useState<number>(1);

  const [deal, setDeal] = useState<InitialDeal1000>(() => dealThousandHand());
  const [hands, setHands] = useState<[Card[], Card[], Card[]]>(() => deal.hands);
  const [talon, setTalon] = useState<Card[]>(() => deal.talon);
  const [talonIds, setTalonIds] = useState<string[]>([]);

  const [phase, setPhase] = useState<ThousandPhase>('bidding');
  const [highBid, setHighBid] = useState<number>(0);
  const [highBidder, setHighBidder] = useState<number | null>(null);
  const [bidBadges, setBidBadges] = useState<[string, string, string]>(['', '', '']);
  const [biddingBusy, setBiddingBusy] = useState<boolean>(false);

  const [selectedDiscardIds, setSelectedDiscardIds] = useState<string[]>([]);
  const [trumpSuit, setTrumpSuit] = useState<Suit | null>(null);
  const [declaredMarriages, setDeclaredMarriages] = useState<Suit[]>([]);
  const [marriageScores, setMarriageScores] = useState<[number, number, number]>([0, 0, 0]);
  const [marriageBanner, setMarriageBanner] = useState<MarriageDeclaration | null>(null);

  const [capturedCards, setCapturedCards] = useState<[Card[], Card[], Card[]]>([[], [], []]);
  const [tricksCount, setTricksCount] = useState<[number, number, number]>([0, 0, 0]);
  const [trick, setTrick] = useState<PlayedTrickCard[]>([]);
  const [currentTurn, setCurrentTurn] = useState<number>(0);
  const [trickWinner, setTrickWinner] = useState<number | null>(null);
  const [statusNote, setStatusNote] = useState<string>(
    'Торги за прикуп (3 карты): заявите контракт 100, 110, 120 или объявите Пас.'
  );
  const [summary, setSummary] = useState<ThousandHandSummary | null>(null);

  const wagerCommittedRef = useRef<boolean>(false);
  const handSettledRef = useRef<boolean>(false);
  const auctionTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (auctionTimerRef.current !== null) {
        window.clearTimeout(auctionTimerRef.current);
      }
    };
  }, []);

  const commitWagerIfNeeded = useCallback((): number => {
    if (wagerCommittedRef.current) return activeWager;
    wagerCommittedRef.current = true;
    setWagerLocked(true);
    if (stake > 0 && canAfford(stake)) {
      const ok = placeWager(stake, 'Русская Тысяча');
      const committed = ok ? stake : 0;
      setActiveWager(committed);
      return committed;
    }
    setActiveWager(0);
    return 0;
  }, [activeWager, canAfford, placeWager, stake]);

  const startNewHand = useCallback(
    (resetMatch = false) => {
      if (auctionTimerRef.current !== null) {
        window.clearTimeout(auctionTimerRef.current);
        auctionTimerRef.current = null;
      }
      foley.shuffle();
      const nextDeal = dealThousandHand();
      setDeal(nextDeal);
      setHands(nextDeal.hands);
      setTalon(nextDeal.talon);
      setTalonIds([]);
      setPhase('bidding');
      setHighBid(0);
      setHighBidder(null);
      setBidBadges(['', '', '']);
      setBiddingBusy(false);
      setSelectedDiscardIds([]);
      setTrumpSuit(null);
      setDeclaredMarriages([]);
      setMarriageScores([0, 0, 0]);
      setMarriageBanner(null);
      setCapturedCards([[], [], []]);
      setTricksCount([0, 0, 0]);
      setTrick([]);
      setCurrentTurn(0);
      setTrickWinner(null);
      setSummary(null);
      wagerCommittedRef.current = false;
      handSettledRef.current = false;
      setActiveWager(0);
      setWagerLocked(false);

      if (resetMatch) {
        setMatchScores([0, 0, 0]);
        setHandNumber(1);
      } else {
        setHandNumber((n) => n + 1);
      }
      setStatusNote('Торги за прикуп (3 карты): заявите контракт 100, 110, 120 или объявите Пас.');
    },
    []
  );

  const finalizeAuction = useCallback((winner: number, contract: number) => {
    setHighBidder(winner);
    setHighBid(contract);
    setBiddingBusy(false);
    setPhase('talon_reveal');
    foley.cardSlide();
    setStatusNote(
      winner === 0
        ? `Вы выиграли торги с заказом ${contract}! Прикуп открыт.`
        : `${THOUSAND_PLAYERS[winner]} забирает прикуп с заказом ${contract}.`
    );
  }, []);

  const handlePlayerBid = (choice: 100 | 110 | 120 | 'pass') => {
    if (phase !== 'bidding' || biddingBusy) return;
    commitWagerIfNeeded();

    const [, max1, max2] = deal.aiMaxBids;

    if (choice === 'pass') {
      foley.tap();
      setBiddingBusy(true);
      if (highBidder !== null && highBidder !== 0) {
        setBidBadges((prev) => ['Пас', prev[1], prev[2]]);
        auctionTimerRef.current = window.setTimeout(() => {
          finalizeAuction(highBidder, highBid);
        }, 340);
        return;
      }

      // Player passed immediately: AI 1 & AI 2 contest minimum 100 contract
      const ai1Score = max1;
      const ai2Score = max2;
      let winner = 1;
      let finalContract = 100;
      let badge1 = '100';
      let badge2 = 'Пас';

      if (ai2Score > ai1Score) {
        winner = 2;
        finalContract = ai1Score >= 100 && ai2Score >= 110 ? 110 : 100;
        badge1 = ai1Score >= 100 && finalContract === 110 ? '100 → Пас' : 'Пас';
        badge2 = String(finalContract);
      } else if (ai1Score >= 110 && ai2Score >= 100) {
        winner = 1;
        finalContract = 110;
        badge1 = '110';
        badge2 = '100 → Пас';
      }

      setBidBadges(['Пас', badge1, badge2]);
      auctionTimerRef.current = window.setTimeout(() => {
        finalizeAuction(winner, finalContract);
      }, 420);
      return;
    }

    // Player placed a numeric bid (100, 110, or 120)
    if (choice <= highBid) return;
    foley.chipClink();
    setHighBid(choice);
    setHighBidder(0);
    setBiddingBusy(true);
    setBidBadges((prev) => [String(choice), prev[1], prev[2]]);

    if (choice === 120) {
      auctionTimerRef.current = window.setTimeout(() => {
        setBidBadges([String(choice), 'Пас', 'Пас']);
        finalizeAuction(0, 120);
      }, 340);
      return;
    }

    const nextStep: 110 | 120 = choice === 100 ? 110 : 120;
    const ai1CanRaise = max1 >= nextStep;
    const ai2CanRaise = max2 >= nextStep;

    auctionTimerRef.current = window.setTimeout(() => {
      if (ai1CanRaise || ai2CanRaise) {
        const raiser = ai1CanRaise && (!ai2CanRaise || max1 >= max2) ? 1 : 2;
        foley.tap();
        setHighBid(nextStep);
        setHighBidder(raiser);
        setBidBadges([
          String(choice),
          raiser === 1 ? String(nextStep) : 'Пас',
          raiser === 2 ? String(nextStep) : 'Пас',
        ]);
        setBiddingBusy(false);
        setStatusNote(
          `${THOUSAND_PLAYERS[raiser]} повышает торги до ${nextStep}. Ваш ответ: ${
            nextStep < 120 ? '120 или Пас' : 'Пас'
          }.`
        );
      } else {
        setBidBadges([String(choice), 'Пас', 'Пас']);
        finalizeAuction(0, choice);
      }
    }, 360);
  };

  // Talon reveal timer -> transition to player discard or AI discard + play
  useEffect(() => {
    if (phase !== 'talon_reveal' || highBidder === null) return;

    const delay = highBidder === 0 ? 1150 : 1450;
    const timer = window.setTimeout(() => {
      if (highBidder === 0) {
        const ids = talon.map((c) => c.id);
        setTalonIds(ids);
        setHands((prev) => [sortHandThousand([...prev[0], ...talon]), prev[1], prev[2]]);
        setPhase('discard');
        setStatusNote('Выберите 3 карты для сноса в свои взятки (их очки пойдут вам в зачёт).');
      } else {
        const combined = [...hands[highBidder], ...talon];
        const { kept, discarded } = chooseAiDiscard1000(combined);
        setHands((prev) => {
          const next: [Card[], Card[], Card[]] = [prev[0], prev[1], prev[2]];
          next[highBidder] = kept;
          return next;
        });
        setCapturedCards((prev) => {
          const next: [Card[], Card[], Card[]] = [prev[0], prev[1], prev[2]];
          next[highBidder] = [...prev[highBidder], ...discarded];
          return next;
        });
        setPhase('playing');
        setCurrentTurn(highBidder);
        setStatusNote(
          `${THOUSAND_PLAYERS[highBidder]} ${highBidder === 2 ? 'снесла' : 'снёс'} 3 карты и открывает первый ход.`
        );
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [phase, highBidder, talon, hands]);

  const toggleDiscardCard = (cardId: string) => {
    if (phase !== 'discard') return;
    foley.tap();
    setSelectedDiscardIds((prev) => {
      if (prev.includes(cardId)) return prev.filter((id) => id !== cardId);
      if (prev.length >= 3) return [...prev.slice(1), cardId];
      return [...prev, cardId];
    });
  };

  const confirmPlayerDiscard = () => {
    if (phase !== 'discard' || selectedDiscardIds.length !== 3) return;
    foley.cardSlide();
    const discarded = hands[0].filter((c) => selectedDiscardIds.includes(c.id));
    const remaining = sortHandThousand(hands[0].filter((c) => !selectedDiscardIds.includes(c.id)));
    setHands((prev) => [remaining, prev[1], prev[2]]);
    setCapturedCards((prev) => [[...prev[0], ...discarded], prev[1], prev[2]]);
    setSelectedDiscardIds([]);
    setTalonIds([]);
    setPhase('playing');
    setCurrentTurn(0);
    setStatusNote('Прикуп снесён. Ваш первый ход — ход Королём или Дамой при наличии пары объявит Марьяж!');
  };

  const playCard1000 = useCallback(
    (seat: number, card: Card) => {
      foley.cardSnap();
      const seatHand = hands[seat];
      const nextSeatHand = seatHand.filter((c) => c.id !== card.id);
      let activeTrump = trumpSuit;

      // Check Marriage declaration when leading a trick with King (13) or Queen (12)
      if (trick.length === 0 && (card.rank === 13 || card.rank === 12)) {
        const partnerRank: Rank = card.rank === 13 ? 12 : 13;
        const holdsPartner = nextSeatHand.some((c) => c.suit === card.suit && c.rank === partnerRank);
        if (holdsPartner && !declaredMarriages.includes(card.suit)) {
          const pts = MARRIAGE_POINTS[card.suit];
          activeTrump = card.suit;
          setTrumpSuit(card.suit);
          setDeclaredMarriages((prev) => [...prev, card.suit]);
          setMarriageScores((prev) => {
            const next: [number, number, number] = [prev[0], prev[1], prev[2]];
            next[seat] += pts;
            return next;
          });
          setMarriageBanner({ seat, suit: card.suit, points: pts });
          foley.winChime();
        }
      }

      setHands((prev) => {
        const next: [Card[], Card[], Card[]] = [prev[0], prev[1], prev[2]];
        next[seat] = nextSeatHand;
        return next;
      });

      const nextTrick = [...trick, { seat, card }];
      setTrick(nextTrick);

      if (nextTrick.length === 3) {
        const winner = evaluateTrickWinner1000(nextTrick, activeTrump);
        setTrickWinner(winner);
        setStatusNote(
          winner === 0
            ? 'Вы забираете взятку!'
            : `${THOUSAND_PLAYERS[winner]} забирает взятку.`
        );
      } else {
        const nextTurn = (seat + 1) % 3;
        setCurrentTurn(nextTurn);
        if (nextTurn === 0) {
          setStatusNote('Ваш ход: поддержите масть или бейте козырем при отсутствии масти.');
        } else {
          setStatusNote(`Ходит ${THOUSAND_PLAYERS[nextTurn]}...`);
        }
      }
    },
    [declaredMarriages, hands, trick, trumpSuit]
  );

  // Auto-hide marriage celebration banner after 3.2s
  useEffect(() => {
    if (!marriageBanner) return;
    const t = window.setTimeout(() => setMarriageBanner(null), 3200);
    return () => window.clearTimeout(t);
  }, [marriageBanner]);

  // Sequential AI plays (260ms pacing)
  useEffect(() => {
    if (phase !== 'playing' || trick.length >= 3 || currentTurn === 0) return;
    const timer = window.setTimeout(() => {
      const seat = currentTurn;
      const aiHand = hands[seat];
      if (aiHand.length === 0) return;
      const chosen = chooseAiCard1000(aiHand, trick, trumpSuit, declaredMarriages);
      playCard1000(seat, chosen);
    }, 260);
    return () => window.clearTimeout(timer);
  }, [phase, trick, currentTurn, hands, trumpSuit, declaredMarriages, playCard1000]);

  // Resolve completed 3-card trick after 860ms display on felt
  useEffect(() => {
    if (phase !== 'playing' || trick.length < 3 || trickWinner === null) return;
    const timer = window.setTimeout(() => {
      foley.cardSlide();
      const wonCards = trick.map((t) => t.card);
      const nextCaptured: [Card[], Card[], Card[]] = [
        [...capturedCards[0]],
        [...capturedCards[1]],
        [...capturedCards[2]],
      ];
      nextCaptured[trickWinner].push(...wonCards);

      const nextTricksCount: [number, number, number] = [
        tricksCount[0],
        tricksCount[1],
        tricksCount[2],
      ];
      nextTricksCount[trickWinner] += 1;

      setCapturedCards(nextCaptured);
      setTricksCount(nextTricksCount);
      setTrick([]);
      setTrickWinner(null);

      // Check if all 7 tricks have been played
      const remainingCards = hands[0].length + hands[1].length + hands[2].length;
      if (remainingCards === 0) {
        const bidder = highBidder ?? 0;
        const contract = highBid || 100;

        const cardPts: [number, number, number] = [0, 1, 2].map((s) =>
          nextCaptured[s].reduce((acc, c) => acc + (THOUSAND_CARD_POINTS[c.rank] ?? 0), 0)
        ) as [number, number, number];

        const effectiveMarriages: [number, number, number] = [
          marriageScores[0],
          marriageScores[1],
          marriageScores[2],
        ];

        const rawTotals: [number, number, number] = [
          cardPts[0] + effectiveMarriages[0],
          cardPts[1] + effectiveMarriages[1],
          cardPts[2] + effectiveMarriages[2],
        ];

        const bidSuccess = rawTotals[bidder] >= contract;
        const deltas: [number, number, number] = [0, 0, 0];

        for (let s = 0; s < 3; s++) {
          if (s === bidder) {
            deltas[s] = bidSuccess ? contract : -contract;
          } else {
            deltas[s] = Math.round(rawTotals[s] / 5) * 5;
          }
        }

        const newMatchScores: [number, number, number] = [
          matchScores[0] + deltas[0],
          matchScores[1] + deltas[1],
          matchScores[2] + deltas[2],
        ];

        let matchWinner: number | null = null;
        const over1000 = [0, 1, 2].filter((s) => newMatchScores[s] >= 1000);
        if (over1000.length > 0) {
          matchWinner = over1000.reduce((best, s) =>
            newMatchScores[s] > newMatchScores[best] ? s : best
          );
        }

        let payout = 0;
        let outcomeLabel = 'Раздача завершена';
        if (activeWager > 0) {
          if (bidder === 0) {
            if (bidSuccess) {
              const mult = contract >= 120 ? 3.0 : contract >= 110 ? 2.5 : 2.2;
              payout = Math.round(activeWager * mult);
              outcomeLabel = `Контракт ${contract} выполнен`;
            } else {
              payout = 0;
              outcomeLabel = `Недобор на заказе ${contract}`;
            }
          } else {
            if (!bidSuccess) {
              payout = Math.round(activeWager * 2.0);
              outcomeLabel = `Подсад соперника (${contract})`;
            } else if (deltas[0] >= contract) {
              payout = Math.round(activeWager * 1.6);
              outcomeLabel = 'Высокий набор на защите';
            } else {
              payout = 0;
              outcomeLabel = `${THOUSAND_PLAYERS[bidder]} выполнил ${contract}`;
            }
          }
          if (matchWinner === 0) {
            payout += activeWager;
            outcomeLabel = 'Победа в партии 1000!';
          }
        }

        if (!handSettledRef.current) {
          handSettledRef.current = true;
          if (activeWager > 0) {
            settlePayout(payout, activeWager, 'Русская Тысяча', outcomeLabel);
          }
        }

        setMatchScores(newMatchScores);
        setWagerLocked(false);
        setPhase('hand_over');
        setSummary({
          bidder,
          bid: contract,
          bidSuccess,
          cardPoints: cardPts,
          marriagePoints: effectiveMarriages,
          deltas,
          newMatchScores,
          matchWinner,
          payout,
          wager: activeWager,
        });
        setStatusNote(
          matchWinner !== null
            ? `${THOUSAND_PLAYERS[matchWinner]} достигает 1000 очков и выигрывает партию!`
            : bidSuccess
              ? `${THOUSAND_PLAYERS[bidder]} выполняет заказ ${contract}!`
              : `${THOUSAND_PLAYERS[bidder]} не добирает до заказа ${contract} (−${contract}).`
        );
      } else {
        setCurrentTurn(trickWinner);
        setStatusNote(
          trickWinner === 0
            ? 'Ваш выход со взятки — выбирайте карту.'
            : `${THOUSAND_PLAYERS[trickWinner]} заходит в следующую взятку...`
        );
      }
    }, 860);

    return () => window.clearTimeout(timer);
  }, [
    phase,
    trick,
    trickWinner,
    capturedCards,
    tricksCount,
    hands,
    highBidder,
    highBid,
    marriageScores,
    matchScores,
    activeWager,
    settlePayout,
  ]);

  const legalPlayerIds = useMemo(() => {
    if (phase !== 'playing' || currentTurn !== 0 || trick.length >= 3) return new Set<string>();
    return new Set(getLegalCards1000(hands[0], trick, trumpSuit).map((c) => c.id));
  }, [phase, currentTurn, trick, hands, trumpSuit]);

  const handlePlayerCardClick = (card: Card) => {
    if (phase === 'discard') {
      toggleDiscardCard(card.id);
      return;
    }
    if (phase !== 'playing' || currentTurn !== 0 || trick.length >= 3) return;
    if (!legalPlayerIds.has(card.id)) {
      foley.tap();
      const ledSuit = trick[0]?.card.suit;
      const hasLed = ledSuit && hands[0].some((c) => c.suit === ledSuit);
      if (hasLed && ledSuit) {
        setStatusNote(`Обязательно ходить в масть: ${SUIT_NAMES_RU[ledSuit].nom}.`);
      } else if (trumpSuit && hands[0].some((c) => c.suit === trumpSuit)) {
        setStatusNote(`Нет масти хода — обязательно бить козырем (${SUIT_NAMES_RU[trumpSuit].nom})!`);
      }
      return;
    }
    playCard1000(0, card);
  };

  const livePlayerCardPts = useMemo(
    () => capturedCards[0].reduce((sum, c) => sum + (THOUSAND_CARD_POINTS[c.rank] ?? 0), 0),
    [capturedCards]
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
      <TableStakeBar
        stake={stake}
        onChangeStake={setStake}
        locked={wagerLocked}
        potLabel={wagerLocked ? 'Банк раздачи (×3)' : 'Ставка на кон'}
        potAmount={wagerLocked ? activeWager * 3 : stake}
        onOpenWallet={onOpenWallet}
      />

      <div
        className="felt-arena"
        style={{
          position: 'relative',
          borderRadius: 22,
          padding: '1.35rem 1.45rem 1.45rem',
          minHeight: 610,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: '0.95rem',
          backgroundColor: '#103224',
          backgroundImage:
            'radial-gradient(ellipse 72% 64% at 50% 48%, rgba(250, 246, 238, 0.055) 0%, rgba(16, 50, 36, 0.24) 58%, rgba(7, 20, 14, 0.5) 100%)',
          border: '1px solid #27332D',
          boxShadow: '0 32px 64px -16px rgba(4, 10, 7, 0.8), inset 0 1px 0 rgba(200, 159, 83, 0.25)',
          overflow: 'hidden',
        }}
      >
        <ParlorBrassFrame />
        {/* Top Salon HUD: Match Race to 1000, Active Trump & Controls */}
        <div
          style={{
            position: 'relative',
            zIndex: 2,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.6rem',
            padding: '0.5rem 0.9rem',
            borderRadius: 999,
            background: 'rgba(14, 31, 24, 0.88)',
            border: '1px solid #27332D',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: '0.78rem',
                fontWeight: 700,
                color: '#F3D592',
                letterSpacing: '0.03em',
              }}
            >
              <IconCrown size={15} color="#D8B162" />
              <span>КОН №{handNumber} • ГОНКА ДО 1000</span>
            </span>

            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '0.22rem 0.65rem',
                borderRadius: 999,
                background: trumpSuit ? 'rgba(216, 177, 98, 0.2)' : 'rgba(255,255,255,0.07)',
                border: trumpSuit ? '1px solid rgba(216, 177, 98, 0.5)' : '1px solid rgba(255,255,255,0.1)',
                fontSize: '0.76rem',
                color: '#FAF6EE',
              }}
            >
              {trumpSuit ? (
                <>
                  <span>Козырь:</span>
                  <SuitPip suit={trumpSuit} size={15} fourColor={econ.fourColorDeck} />
                  <strong>{SUIT_NAMES_RU[trumpSuit].nom}</strong>
                </>
              ) : (
                <span style={{ color: 'rgba(250,246,238,0.72)' }}>Без козыря (до Марьяжа)</span>
              )}
            </span>

            {highBidder !== null && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '0.22rem 0.62rem',
                  borderRadius: 999,
                  background: 'rgba(255,255,255,0.08)',
                  fontSize: '0.75rem',
                  color: '#EAE3D2',
                }}
              >
                <span>Заказ:</span>
                <strong className="tabular" style={{ color: '#F3D592' }}>
                  {THOUSAND_PLAYERS[highBidder]} — {highBid}
                </strong>
              </span>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <span style={{ fontSize: '0.72rem', color: 'rgba(250,246,238,0.64)', marginRight: 4 }}>
              Старшинство: 9 · В · Д · К · 10 · Т
            </span>
            <button
              type="button"
              className="apple-btn"
              onClick={() => startNewHand(false)}
              style={{
                padding: '0.32rem 0.7rem',
                fontSize: '0.76rem',
                background: 'rgba(255,255,255,0.09)',
                color: '#FAF6EE',
              }}
            >
              <IconRefresh size={14} />
              <span>Пересдать</span>
            </button>
          </div>
        </div>

        {/* Opponents Row: Граф Орлов (Seat 1) & Княгиня Вера (Seat 2) */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: '0.85rem',
          }}
        >
          {([1, 2] as const).map((seat) => {
            const isTurn = phase === 'playing' && currentTurn === seat && trick.length < 3;
            const isContract = highBidder === seat;
            return (
              <div
                key={seat}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.65rem',
                  padding: '0.52rem 0.95rem',
                  borderRadius: 999,
                  background: isTurn ? 'rgba(200, 159, 83, 0.18)' : 'rgba(14, 31, 24, 0.86)',
                  border: isTurn
                    ? '1.5px solid rgba(200, 159, 83, 0.78)'
                    : '1px solid #27332D',
                  boxShadow: '0 10px 24px rgba(4, 10, 7, 0.35)',
                  transition: 'all 180ms ease',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0 }}>
                  <OpponentAvatar
                    name={THOUSAND_PLAYERS[seat]}
                    size={42}
                    active={isTurn}
                    thinking={isTurn}
                    reaction={marriageBanner?.seat === seat ? `Марьяж +${marriageBanner.points}!` : null}
                  />
                  <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: '0.88rem', color: '#FAF6EE' }}>
                      {THOUSAND_PLAYERS[seat]}
                    </strong>
                    {isContract && (
                      <span
                        style={{
                          fontSize: '0.68rem',
                          fontWeight: 700,
                          padding: '1px 7px',
                          borderRadius: 999,
                          background: 'rgba(216, 177, 98, 0.25)',
                          color: '#F3D592',
                          border: '1px solid rgba(216, 177, 98, 0.5)',
                        }}
                      >
                        Заказ {highBid}
                      </span>
                    )}
                    {bidBadges[seat] && phase === 'bidding' && (
                      <span
                        style={{
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          padding: '1px 8px',
                          borderRadius: 999,
                          background: 'rgba(255,255,255,0.12)',
                          color: '#FAF6EE',
                        }}
                      >
                        «{bidBadges[seat]}»
                      </span>
                    )}
                  </div>
                  <div
                    className="tabular"
                    style={{
                      fontSize: '0.76rem',
                      color: 'rgba(250, 246, 238, 0.74)',
                      marginTop: 3,
                      display: 'flex',
                      gap: '0.65rem',
                      flexWrap: 'wrap',
                    }}
                  >
                    <span>
                      Партия: <strong style={{ color: '#F3D592' }}>{matchScores[seat]}</strong> / 1000
                    </span>
                    <span>Взяток: {tricksCount[seat]}</span>
                    {marriageScores[seat] > 0 && (
                      <span style={{ color: '#F5DFA8' }}>Марьяж +{marriageScores[seat]}</span>
                    )}
                  </div>
                  </div>
                </div>

                <MiniCardFan count={hands[seat].length} backId={econ.equippedBack} />
              </div>
            );
          })}
        </div>

        {/* Center Felt Stage: Bidding Talon / Talon Reveal / Trick Triangle / Summary */}
        <div
          style={{
            position: 'relative',
            flex: 1,
            minHeight: 225,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '0.5rem',
          }}
        >
          {/* Marriage Celebration Banner */}
          <AnimatePresence>
            {marriageBanner && (
              <motion.div
                initial={{ opacity: 0, y: -16, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.96 }}
                style={{
                  position: 'absolute',
                  top: 4,
                  zIndex: 40,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '0.55rem 1.15rem',
                  borderRadius: 999,
                  background: 'linear-gradient(135deg, rgba(24, 18, 10, 0.94), rgba(52, 36, 14, 0.94))',
                  border: '1.5px solid #E6C987',
                  boxShadow: '0 12px 30px rgba(0,0,0,0.45)',
                  color: '#FAF6EE',
                }}
              >
                <IconCrown size={18} color="#F3D592" />
                <SuitPip suit={marriageBanner.suit} size={18} fourColor={econ.fourColorDeck} />
                <span style={{ fontSize: '0.86rem', fontWeight: 700 }}>
                  Марьяж! {THOUSAND_PLAYERS[marriageBanner.seat]} объявляет{' '}
                  {SUIT_NAMES_RU[marriageBanner.suit].nom} (+{marriageBanner.points}) — назначен козырь!
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Phase 1 & 2: Bidding or Talon Reveal */}
          {(phase === 'bidding' || phase === 'talon_reveal') && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '0.9rem',
                padding: '1rem 1.35rem',
                borderRadius: 22,
                background: 'rgba(8, 22, 16, 0.56)',
                border: '1px solid rgba(216, 177, 98, 0.3)',
                backdropFilter: 'blur(10px)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <IconDeck size={16} color="#D8B162" />
                <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#F3D592', letterSpacing: '0.04em' }}>
                  {phase === 'talon_reveal' ? 'ОТКРЫТИЕ ПРИКУПА' : 'ПРИКУП НА КОНУ (3 КАРТЫ)'}
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                {talon.map((card) => (
                  <PlayingCard
                    key={card.id}
                    card={card}
                    faceUp={phase === 'talon_reveal'}
                    backId={econ.equippedBack}
                    locale={econ.indexLocale}
                    fourColor={econ.fourColorDeck}
                    size="sm"
                    highlighted={phase === 'talon_reveal'}
                  />
                ))}
              </div>

              {phase === 'bidding' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', justifyContent: 'center' }}>
                  {([100, 110, 120] as const).map((bidVal) => {
                    const disabled = biddingBusy || bidVal <= highBid;
                    return (
                      <button
                        key={bidVal}
                        type="button"
                        disabled={disabled}
                        className="apple-btn"
                        onClick={() => handlePlayerBid(bidVal)}
                        style={{
                          padding: '0.48rem 1rem',
                          fontSize: '0.86rem',
                          fontWeight: 700,
                          opacity: disabled ? 0.38 : 1,
                          background: disabled
                            ? 'rgba(255,255,255,0.06)'
                            : 'linear-gradient(180deg, #E6C67C 0%, #C89F4C 100%)',
                          color: disabled ? '#FAF6EE' : '#18140C',
                          border: '1px solid rgba(255, 240, 200, 0.4)',
                        }}
                      >
                        Заказать {bidVal}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    disabled={biddingBusy}
                    className="apple-btn"
                    onClick={() => handlePlayerBid('pass')}
                    style={{
                      padding: '0.48rem 1.05rem',
                      fontSize: '0.85rem',
                      background: 'rgba(255,255,255,0.11)',
                      color: '#FAF6EE',
                      border: '1px solid rgba(255,255,255,0.18)',
                    }}
                  >
                    Пас
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Phase 3: Discard 3 Cards */}
          {phase === 'discard' && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '0.65rem',
                padding: '0.95rem 1.3rem',
                borderRadius: 20,
                background: 'rgba(8, 22, 16, 0.6)',
                border: '1px solid rgba(216, 177, 98, 0.38)',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#F3D592' }}>
                Снос прикупа в свои взятки ({selectedDiscardIds.length} / 3)
              </div>
              <div style={{ fontSize: '0.78rem', color: 'rgba(250,246,238,0.78)', maxWidth: 420 }}>
                Отметьте 3 карты в вашей руке ниже. Их очки добавятся к вашим взяткам в конце раздачи.
              </div>
              <button
                type="button"
                disabled={selectedDiscardIds.length !== 3}
                className="apple-btn"
                onClick={confirmPlayerDiscard}
                style={{
                  padding: '0.5rem 1.2rem',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  opacity: selectedDiscardIds.length === 3 ? 1 : 0.42,
                  background: 'linear-gradient(180deg, #E6C67C 0%, #C89F4C 100%)',
                  color: '#18140C',
                }}
              >
                <IconCheck size={15} />
                <span>Снести 3 карты и начать кон</span>
              </button>
            </div>
          )}

          {/* Phase 4: Active 3-Seat Trick Triangle */}
          {phase === 'playing' && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 106px)',
                gridTemplateRows: '115px 115px',
                alignItems: 'center',
                justifyItems: 'center',
                gap: '0.35rem',
              }}
            >
              {[
                { seat: 1, col: 1, row: 1, label: 'Граф Орлов' },
                { seat: 2, col: 3, row: 1, label: 'Княгиня Вера' },
                { seat: 0, col: 2, row: 2, label: 'Вы' },
              ].map((slot) => {
                const played = trick.find((t) => t.seat === slot.seat);
                const isWinner = trickWinner === slot.seat;
                return (
                  <div
                    key={slot.seat}
                    style={{
                      gridColumn: slot.col,
                      gridRow: slot.row,
                      width: 82,
                      height: 112,
                      borderRadius: 12,
                      border: played
                        ? 'none'
                        : '1px dashed rgba(255, 250, 240, 0.16)',
                      background: played ? 'transparent' : 'rgba(0, 0, 0, 0.12)',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {played ? (
                      <PlayingCard
                        card={played.card}
                        faceUp
                        layoutScope="thousand"
                        locale={econ.indexLocale}
                        fourColor={econ.fourColorDeck}
                        size="sm"
                        highlighted={isWinner}
                        badge={isWinner ? 'ВЗЯТКА' : undefined}
                      />
                    ) : (
                      <span style={{ fontSize: '0.68rem', color: 'rgba(250,246,238,0.38)', textAlign: 'center' }}>
                        {slot.label}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Phase 5: End-of-Hand Salon Ledger */}
          {phase === 'hand_over' && summary && (
            <div
              style={{
                width: '100%',
                maxWidth: 540,
                padding: '1.05rem 1.25rem',
                borderRadius: 22,
                background: 'rgba(9, 22, 16, 0.84)',
                border: '1px solid rgba(216, 177, 98, 0.45)',
                backdropFilter: 'blur(16px)',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.75rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <IconTrophy size={18} color="#F3D592" />
                  <strong style={{ fontSize: '0.96rem', color: '#FAF6EE' }}>
                    {summary.matchWinner !== null
                      ? `Победитель партии 1000: ${THOUSAND_PLAYERS[summary.matchWinner]}!`
                      : `Итоги кона №${handNumber}`}
                  </strong>
                </div>
                {summary.wager > 0 && (
                  <span
                    className="tabular"
                    style={{
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      padding: '0.2rem 0.65rem',
                      borderRadius: 999,
                      background: summary.payout > 0 ? 'rgba(46, 160, 98, 0.25)' : 'rgba(255,255,255,0.08)',
                      color: summary.payout > 0 ? '#9AF0BE' : 'rgba(250,246,238,0.75)',
                      border: '1px solid rgba(255,255,255,0.14)',
                    }}
                  >
                    {summary.payout > 0
                      ? `Выплата: +${formatMoney(summary.payout, econ.accountMode)}`
                      : 'Ставка в банке стола'}
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {[0, 1, 2].map((s) => {
                  const isBidder = summary.bidder === s;
                  const delta = summary.deltas[s];
                  return (
                    <div
                      key={s}
                      className="tabular"
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '1.3fr 1fr auto auto',
                        alignItems: 'center',
                        gap: '0.6rem',
                        padding: '0.42rem 0.68rem',
                        borderRadius: 12,
                        background: s === 0 ? 'rgba(216, 177, 98, 0.13)' : 'rgba(255,255,255,0.04)',
                        fontSize: '0.8rem',
                        color: '#FAF6EE',
                      }}
                    >
                      <span style={{ fontWeight: 700 }}>
                        {THOUSAND_PLAYERS[s]} {isBidder ? `(Заказ ${summary.bid})` : ''}
                      </span>
                      <span style={{ color: 'rgba(250,246,238,0.72)', fontSize: '0.75rem' }}>
                        Карты {summary.cardPoints[s]} + Марьяж {summary.marriagePoints[s]}
                      </span>
                      <strong style={{ color: delta >= 0 ? '#9AF0BE' : '#F4989C' }}>
                        {delta >= 0 ? `+${delta}` : delta}
                      </strong>
                      <strong style={{ color: '#F3D592' }}>{summary.newMatchScores[s]} / 1000</strong>
                    </div>
                  );
                })}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.55rem' }}>
                {summary.matchWinner !== null ? (
                  <button
                    type="button"
                    className="apple-btn"
                    onClick={() => startNewHand(true)}
                    style={{
                      padding: '0.48rem 1.15rem',
                      fontSize: '0.84rem',
                      fontWeight: 700,
                      background: 'linear-gradient(180deg, #E6C67C 0%, #C89F4C 100%)',
                      color: '#18140C',
                    }}
                  >
                    Новая партия до 1000
                  </button>
                ) : (
                  <button
                    type="button"
                    className="apple-btn"
                    onClick={() => startNewHand(false)}
                    style={{
                      padding: '0.48rem 1.15rem',
                      fontSize: '0.84rem',
                      fontWeight: 700,
                      background: 'linear-gradient(180deg, #E6C67C 0%, #C89F4C 100%)',
                      color: '#18140C',
                    }}
                  >
                    Следующая раздача
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Player Zone: Status Bar + Score Plaque + Interactive Hand */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.6rem',
              padding: '0.48rem 0.85rem',
              borderRadius: 14,
              background: 'rgba(8, 20, 15, 0.52)',
              border: '1px solid rgba(255, 250, 240, 0.12)',
            }}
          >
            <span style={{ fontSize: '0.81rem', color: '#FAF6EE' }}>{statusNote}</span>
            <div
              className="tabular"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                fontSize: '0.78rem',
                color: 'rgba(250,246,238,0.82)',
              }}
            >
              <span>
                Вы: <strong style={{ color: '#F3D592' }}>{matchScores[0]}</strong> / 1000
              </span>
              <span>Взятки кона: {livePlayerCardPts} очк.</span>
              {marriageScores[0] > 0 && (
                <span style={{ color: '#F5DFA8' }}>Марьяжи: +{marriageScores[0]}</span>
              )}
            </div>
          </div>

          {/* Player Hand */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              paddingTop: 14,
              paddingBottom: 4,
              minHeight: 148,
              overflowX: 'auto',
            }}
          >
            {hands[0].map((card, idx) => {
              const isDiscardSel = phase === 'discard' && selectedDiscardIds.includes(card.id);
              const isFromTalon = phase === 'discard' && talonIds.includes(card.id);
              const isPlayTurn = phase === 'playing' && currentTurn === 0 && trick.length < 3;
              const isLegal = isPlayTurn && legalPlayerIds.has(card.id);

              return (
                <div
                  key={card.id}
                  style={{
                    marginLeft: idx === 0 ? 0 : hands[0].length > 8 ? -24 : -14,
                    zIndex: idx + 1,
                  }}
                >
                  <PlayingCard
                    card={card}
                    faceUp
                    layoutScope="thousand"
                    dealIndex={idx}
                    locale={econ.indexLocale}
                    fourColor={econ.fourColorDeck}
                    size="md"
                    selected={isDiscardSel}
                    highlighted={isFromTalon && !isDiscardSel}
                    playable={isLegal || phase === 'discard'}
                    flickToPlay={isLegal}
                    dimmed={isPlayTurn && !isLegal}
                    badge={isDiscardSel ? 'В СНОС' : isFromTalon ? 'ПРИКУП' : undefined}
                    onClick={() => handlePlayerCardClick(card)}
                  />
                </div>
              );
            })}
          </div>

          {/* Marriage Values Reference Footer */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.9rem',
              flexWrap: 'wrap',
              fontSize: '0.73rem',
              color: 'rgba(250, 246, 238, 0.65)',
            }}
          >
            <span>Марьяжи (К + Д):</span>
            {(['hearts', 'diamonds', 'clubs', 'spades'] as Suit[]).map((s) => (
              <span key={s} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <SuitPip suit={s} size={13} fourColor={econ.fourColorDeck} />
                <span className="tabular">
                  {SUIT_NAMES_RU[s].nom} = <strong style={{ color: '#F3D592' }}>{MARRIAGE_POINTS[s]}</strong>
                </span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ==========================================================================
   2. ЧЕРВИ (ПИКОВАЯ ДАМА) — `hearts`
   ========================================================================== */

const COMPASS_SEATS = [
  { name: 'Вы', compass: 'Юг' },
  { name: 'Софи', compass: 'Запад' },
  { name: 'Марк', compass: 'Север' },
  { name: 'Леон', compass: 'Восток' },
] as const;

type HeartsPhase = 'passing' | 'playing' | 'hand_over';

interface HeartsHandSummary {
  rawPenalties: [number, number, number, number];
  finalPenalties: [number, number, number, number];
  moonShooter: number | null;
  totalPenalties: [number, number, number, number];
  winners: number[];
  payout: number;
  wager: number;
}

function isHeartsPenaltyCard(card: Card): boolean {
  return card.suit === 'hearts' || (card.suit === 'spades' && card.rank === 12);
}

function cardPenaltyPointsHearts(card: Card): number {
  if (card.suit === 'hearts') return 1;
  if (card.suit === 'spades' && card.rank === 12) return 13;
  return 0;
}

function getLegalCardsHearts(
  hand: readonly Card[],
  trick: readonly PlayedTrickCard[],
  trickNumber: number,
  heartsBroken: boolean
): Card[] {
  if (trick.length === 0) {
    if (trickNumber === 1) {
      const twoClubs = hand.find((c) => c.suit === 'clubs' && c.rank === 2);
      if (twoClubs) return [twoClubs];
    }
    if (!heartsBroken) {
      const nonHearts = hand.filter((c) => c.suit !== 'hearts');
      if (nonHearts.length > 0) return nonHearts;
    }
    return [...hand];
  }

  const ledSuit = trick[0].card.suit;
  const sameSuit = hand.filter((c) => c.suit === ledSuit);
  if (sameSuit.length > 0) return sameSuit;

  if (trickNumber === 1) {
    const safeCards = hand.filter((c) => !isHeartsPenaltyCard(c));
    if (safeCards.length > 0) return safeCards;
  }
  return [...hand];
}

function evaluateTrickWinnerStandard(trick: readonly PlayedTrickCard[], trumpSuit: Suit | null): number {
  const ledSuit = trick[0].card.suit;
  let best = trick[0];

  for (let i = 1; i < trick.length; i++) {
    const cand = trick[i];
    const candTrump = trumpSuit !== null && cand.card.suit === trumpSuit;
    const bestTrump = trumpSuit !== null && best.card.suit === trumpSuit;

    if (candTrump && !bestTrump) {
      best = cand;
    } else if (candTrump && bestTrump) {
      if (cand.card.rank > best.card.rank) best = cand;
    } else if (!bestTrump && cand.card.suit === ledSuit) {
      if (cand.card.rank > best.card.rank) best = cand;
    }
  }
  return best.seat;
}

function chooseAiPassHearts(hand: readonly Card[]): Card[] {
  const scored = hand.map((card) => {
    let danger = card.rank;
    if (card.suit === 'spades' && card.rank === 12) danger += 50;
    else if (card.suit === 'spades' && card.rank > 12) danger += 42;
    else if (card.suit === 'hearts' && card.rank >= 11) danger += 30;
    else if (card.suit === 'clubs' && card.rank === 2) danger -= 8;
    return { card, danger };
  });
  scored.sort((a, b) => b.danger - a.danger);
  return scored.slice(0, 3).map((x) => x.card);
}

function chooseAiCardHearts(
  hand: readonly Card[],
  trick: readonly PlayedTrickCard[],
  trickNumber: number,
  heartsBroken: boolean
): Card {
  const legal = getLegalCardsHearts(hand, trick, trickNumber, heartsBroken);
  if (legal.length === 1) return legal[0];

  // Leading
  if (trick.length === 0) {
    const safeLowSpades = legal.filter((c) => c.suit === 'spades' && c.rank < 12);
    const holdsHighSpade = hand.some((c) => c.suit === 'spades' && c.rank >= 12);
    if (!holdsHighSpade && safeLowSpades.length > 0) {
      return safeLowSpades[0];
    }
    const sortedAsc = [...legal].sort((a, b) => a.rank - b.rank);
    return sortedAsc[0];
  }

  const ledSuit = trick[0].card.suit;
  const followingSuit = legal[0].suit === ledSuit;

  if (followingSuit) {
    const highestLed = Math.max(
      ...trick.filter((t) => t.card.suit === ledSuit).map((t) => t.card.rank)
    );
    const trickPts = trick.reduce((s, t) => s + cardPenaltyPointsHearts(t.card), 0);

    // Avoid playing Queen of Spades on our own suit unless safe? Actually if ledSuit is spades and K/A already played, dump Q♠!
    if (ledSuit === 'spades' && highestLed > 12) {
      const qs = legal.find((c) => c.rank === 12);
      if (qs) return qs;
    }

    const underCards = legal
      .filter((c) => c.rank < highestLed && !(c.suit === 'spades' && c.rank === 12))
      .sort((a, b) => b.rank - a.rank);

    if (underCards.length > 0) {
      return underCards[0];
    }

    // Fourth seat with 0 penalty points in trick can safely shed highest non-Q♠ card
    if (trick.length === 3 && trickPts === 0) {
      const safeHigh = legal
        .filter((c) => !(c.suit === 'spades' && c.rank === 12))
        .sort((a, b) => b.rank - a.rank);
      if (safeHigh.length > 0) return safeHigh[0];
    }

    const nonQsAsc = legal
      .filter((c) => !(c.suit === 'spades' && c.rank === 12))
      .sort((a, b) => a.rank - b.rank);
    return nonQsAsc[0] ?? legal[0];
  }

  // Void in led suit: dump Queen of Spades first, then highest Heart, then A/K Spades, then highest card!
  const qs = legal.find((c) => c.suit === 'spades' && c.rank === 12);
  if (qs) return qs;

  const heartsDesc = legal.filter((c) => c.suit === 'hearts').sort((a, b) => b.rank - a.rank);
  if (heartsDesc.length > 0) return heartsDesc[0];

  const highSpades = legal.filter((c) => c.suit === 'spades' && c.rank > 12).sort((a, b) => b.rank - a.rank);
  if (highSpades.length > 0) return highSpades[0];

  return [...legal].sort((a, b) => b.rank - a.rank)[0];
}

function dealFourPlayerHands(): [Card[], Card[], Card[], Card[]] {
  const deck = shuffleCards(createDeck('52'));
  return [
    sortHandStandard(deck.slice(0, 13)),
    sortHandStandard(deck.slice(13, 26)),
    sortHandStandard(deck.slice(26, 39)),
    sortHandStandard(deck.slice(39, 52)),
  ];
}

const HeartsTable: React.FC<{ onOpenWallet: () => void }> = ({ onOpenWallet }) => {
  const { state: econ, canAfford, placeWager, settlePayout } = useEconomy();

  const [stake, setStake] = useState<number>(100);
  const [activeWager, setActiveWager] = useState<number>(0);
  const [wagerLocked, setWagerLocked] = useState<boolean>(false);

  const [handNumber, setHandNumber] = useState<number>(1);
  const [totalPenalties, setTotalPenalties] = useState<[number, number, number, number]>([0, 0, 0, 0]);

  const [hands, setHands] = useState<[Card[], Card[], Card[], Card[]]>(() => dealFourPlayerHands());
  const [phase, setPhase] = useState<HeartsPhase>('passing');
  const [selectedPassIds, setSelectedPassIds] = useState<string[]>([]);
  const [receivedIds, setReceivedIds] = useState<string[]>([]);

  const [trickNumber, setTrickNumber] = useState<number>(1);
  const [heartsBroken, setHeartsBroken] = useState<boolean>(false);
  const [trick, setTrick] = useState<PlayedTrickCard[]>([]);
  const [currentTurn, setCurrentTurn] = useState<number>(0);
  const [trickWinner, setTrickWinner] = useState<number | null>(null);
  const [captured, setCaptured] = useState<[Card[], Card[], Card[], Card[]]>([[], [], [], []]);
  const [statusNote, setStatusNote] = useState<string>(
    'Фаза обмена: выберите 3 карты для передачи налево — Западу (Софи).'
  );
  const [summary, setSummary] = useState<HeartsHandSummary | null>(null);

  const wagerCommittedRef = useRef<boolean>(false);
  const handSettledRef = useRef<boolean>(false);

  const startNewHand = useCallback((resetMatch = false) => {
    foley.shuffle();
    setHands(dealFourPlayerHands());
    setPhase('passing');
    setSelectedPassIds([]);
    setReceivedIds([]);
    setTrickNumber(1);
    setHeartsBroken(false);
    setTrick([]);
    setCurrentTurn(0);
    setTrickWinner(null);
    setCaptured([[], [], [], []]);
    setSummary(null);
    wagerCommittedRef.current = false;
    handSettledRef.current = false;
    setActiveWager(0);
    setWagerLocked(false);

    if (resetMatch) {
      setTotalPenalties([0, 0, 0, 0]);
      setHandNumber(1);
    } else {
      setHandNumber((n) => n + 1);
    }
    setStatusNote('Фаза обмена: выберите 3 карты для передачи налево — Западу (Софи).');
  }, []);

  const togglePassSelection = (cardId: string) => {
    if (phase !== 'passing') return;
    foley.tap();
    setSelectedPassIds((prev) => {
      if (prev.includes(cardId)) return prev.filter((id) => id !== cardId);
      if (prev.length >= 3) return [...prev.slice(1), cardId];
      return [...prev, cardId];
    });
  };

  const confirmPassLeft = () => {
    if (phase !== 'passing' || selectedPassIds.length !== 3) return;
    if (!wagerCommittedRef.current) {
      wagerCommittedRef.current = true;
      setWagerLocked(true);
      if (stake > 0 && canAfford(stake)) {
        const ok = placeWager(stake, 'Черви (Пиковая Дама)');
        setActiveWager(ok ? stake : 0);
      } else {
        setActiveWager(0);
      }
    }

    foley.cardSlide();
    const pass0 = hands[0].filter((c) => selectedPassIds.includes(c.id));
    const pass1 = chooseAiPassHearts(hands[1]);
    const pass2 = chooseAiPassHearts(hands[2]);
    const pass3 = chooseAiPassHearts(hands[3]);

    const rem0 = hands[0].filter((c) => !selectedPassIds.includes(c.id));
    const rem1 = hands[1].filter((c) => !pass1.some((p) => p.id === c.id));
    const rem2 = hands[2].filter((c) => !pass2.some((p) => p.id === c.id));
    const rem3 = hands[3].filter((c) => !pass3.some((p) => p.id === c.id));

    // Pass left: 0 -> 1, 1 -> 2, 2 -> 3, 3 -> 0
    const nextHands: [Card[], Card[], Card[], Card[]] = [
      sortHandStandard([...rem0, ...pass3]),
      sortHandStandard([...rem1, ...pass0]),
      sortHandStandard([...rem2, ...pass1]),
      sortHandStandard([...rem3, ...pass2]),
    ];

    const leader = nextHands.findIndex((h) => h.some((c) => c.suit === 'clubs' && c.rank === 2));
    const startLeader = leader >= 0 ? leader : 0;

    setHands(nextHands);
    setReceivedIds(pass3.map((c) => c.id));
    setSelectedPassIds([]);
    setPhase('playing');
    setTrickNumber(1);
    setCurrentTurn(startLeader);
    setStatusNote(
      startLeader === 0
        ? 'Леон передал вам 3 карты. У вас Двойка Треф — открывайте первую взятку!'
        : `Леон передал вам 3 карты. Первую взятку с Двойки Треф открывает ${COMPASS_SEATS[startLeader].name}.`
    );
  };

  const playCardHearts = useCallback(
    (seat: number, card: Card) => {
      foley.cardSnap();
      if (seat === 0 && receivedIds.length > 0) {
        setReceivedIds([]);
      }
      if (card.suit === 'hearts' && !heartsBroken) {
        setHeartsBroken(true);
      }

      setHands((prev) => {
        const next: [Card[], Card[], Card[], Card[]] = [prev[0], prev[1], prev[2], prev[3]];
        next[seat] = prev[seat].filter((c) => c.id !== card.id);
        return next;
      });

      const nextTrick = [...trick, { seat, card }];
      setTrick(nextTrick);

      if (nextTrick.length === 4) {
        const winner = evaluateTrickWinnerStandard(nextTrick, null);
        setTrickWinner(winner);
        const pts = nextTrick.reduce((s, t) => s + cardPenaltyPointsHearts(t.card), 0);
        setStatusNote(
          `${COMPASS_SEATS[winner].name} забирает взятку${pts > 0 ? ` (+${pts} шт.)` : ' (без штрафа)'}.`
        );
      } else {
        const nextSeat = (seat + 1) % 4;
        setCurrentTurn(nextSeat);
        if (nextSeat === 0) {
          setStatusNote(
            trickNumber === 1 && nextTrick.length === 0
              ? 'Ваш ход: выложите Двойку Треф.'
              : 'Ваш ход: выберите подсвеченную карту или смахните её к центру стола.'
          );
        }
      }
    },
    [heartsBroken, receivedIds.length, trick, trickNumber]
  );

  // Sequential AI plays (260ms pacing)
  useEffect(() => {
    if (phase !== 'playing' || trick.length >= 4 || currentTurn === 0) return;
    const timer = window.setTimeout(() => {
      const seat = currentTurn;
      const aiHand = hands[seat];
      if (aiHand.length === 0) return;
      const chosen = chooseAiCardHearts(aiHand, trick, trickNumber, heartsBroken);
      playCardHearts(seat, chosen);
    }, 260);
    return () => window.clearTimeout(timer);
  }, [phase, trick, currentTurn, hands, trickNumber, heartsBroken, playCardHearts]);

  // Sweep 4-card trick after 860ms
  useEffect(() => {
    if (phase !== 'playing' || trick.length < 4 || trickWinner === null) return;
    const timer = window.setTimeout(() => {
      foley.cardSlide();
      const wonCards = trick.map((t) => t.card);
      const nextCaptured: [Card[], Card[], Card[], Card[]] = [
        [...captured[0]],
        [...captured[1]],
        [...captured[2]],
        [...captured[3]],
      ];
      nextCaptured[trickWinner].push(...wonCards);
      setCaptured(nextCaptured);
      setTrick([]);
      setTrickWinner(null);

      if (trickNumber >= 13 || hands[0].length === 0) {
        const rawPenalties = [0, 1, 2, 3].map((s) =>
          nextCaptured[s].reduce((acc, c) => acc + cardPenaltyPointsHearts(c), 0)
        ) as [number, number, number, number];

        const moonIdx = rawPenalties.findIndex((p) => p === 26);
        const moonShooter = moonIdx >= 0 ? moonIdx : null;
        const finalPenalties: [number, number, number, number] =
          moonShooter !== null
            ? ([0, 1, 2, 3].map((s) => (s === moonShooter ? 0 : 26)) as [
                number,
                number,
                number,
                number,
              ])
            : rawPenalties;

        const nextTotals: [number, number, number, number] = [
          totalPenalties[0] + finalPenalties[0],
          totalPenalties[1] + finalPenalties[1],
          totalPenalties[2] + finalPenalties[2],
          totalPenalties[3] + finalPenalties[3],
        ];

        const minPen = Math.min(...finalPenalties);
        const winners = [0, 1, 2, 3].filter((s) => finalPenalties[s] === minPen);
        const playerWon = winners.includes(0);

        let payout = 0;
        if (activeWager > 0 && playerWon) {
          payout = Math.round((activeWager * 4) / winners.length);
        }

        if (!handSettledRef.current) {
          handSettledRef.current = true;
          if (activeWager > 0) {
            const label =
              moonShooter === 0
                ? 'Прострелил Луну (0 штрафа)!'
                : playerWon
                  ? `Минимум штрафа (${finalPenalties[0]} очк.)`
                  : `Штраф за кон: ${finalPenalties[0]} очк.`;
            settlePayout(payout, activeWager, 'Черви (Пиковая Дама)', label);
          }
        }

        setTotalPenalties(nextTotals);
        setWagerLocked(false);
        setPhase('hand_over');
        setSummary({
          rawPenalties,
          finalPenalties,
          moonShooter,
          totalPenalties: nextTotals,
          winners,
          payout,
          wager: activeWager,
        });
        setStatusNote(
          moonShooter !== null
            ? `«Прострелить Луну!» — ${COMPASS_SEATS[moonShooter].name} собирает все 26 очков (соперникам +26)!`
            : playerWon
              ? `Вы завершили кон с наименьшим штрафом (${finalPenalties[0]} очк.) и забираете банк!`
              : `Кон завершён. Наименьший штраф у: ${winners.map((w) => COMPASS_SEATS[w].name).join(', ')}.`
        );
      } else {
        setTrickNumber((n) => n + 1);
        setCurrentTurn(trickWinner);
        setStatusNote(
          trickWinner === 0
            ? 'Ваш заход в новую взятку.'
            : `${COMPASS_SEATS[trickWinner].name} заходит во взятку №${trickNumber + 1}...`
        );
      }
    }, 860);

    return () => window.clearTimeout(timer);
  }, [phase, trick, trickWinner, captured, trickNumber, hands, totalPenalties, activeWager, settlePayout]);

  const legalPlayerIds = useMemo(() => {
    if (phase !== 'playing' || currentTurn !== 0 || trick.length >= 4) return new Set<string>();
    return new Set(getLegalCardsHearts(hands[0], trick, trickNumber, heartsBroken).map((c) => c.id));
  }, [phase, currentTurn, trick, hands, trickNumber, heartsBroken]);

  const livePenalties = useMemo(
    () =>
      [0, 1, 2, 3].map((s) =>
        captured[s].reduce((sum, c) => sum + cardPenaltyPointsHearts(c), 0)
      ) as [number, number, number, number],
    [captured]
  );

  const handlePlayerCardClick = (card: Card) => {
    if (phase === 'passing') {
      togglePassSelection(card.id);
      return;
    }
    if (phase !== 'playing' || currentTurn !== 0 || trick.length >= 4) return;
    if (!legalPlayerIds.has(card.id)) {
      foley.tap();
      if (trick.length === 0 && trickNumber === 1) {
        setStatusNote('Первый ход раздачи обязательно делается с Двойки Треф!');
      } else if (trick.length === 0 && !heartsBroken && card.suit === 'hearts') {
        setStatusNote('Нельзя заходить с Червей, пока Черви не разбиты.');
      } else if (trick.length > 0 && hands[0].some((c) => c.suit === trick[0].card.suit)) {
        setStatusNote(`Обязательно ходить в масть захода: ${SUIT_NAMES_RU[trick[0].card.suit].nom}.`);
      } else if (trickNumber === 1 && isHeartsPenaltyCard(card)) {
        setStatusNote('В первой взятке нельзя сбрасывать Черви или Даму Пик!');
      }
      return;
    }
    playCardHearts(0, card);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
      <TableStakeBar
        stake={stake}
        onChangeStake={setStake}
        locked={wagerLocked}
        potLabel={wagerLocked ? 'Банк стола (×4)' : 'Ставка на кон'}
        potAmount={wagerLocked ? activeWager * 4 : stake}
        onOpenWallet={onOpenWallet}
      />

      <div
        className="felt-arena"
        style={{
          position: 'relative',
          borderRadius: 22,
          padding: '1.3rem 1.4rem 1.4rem',
          minHeight: 610,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: '0.8rem',
          backgroundColor: '#103224',
          backgroundImage:
            'radial-gradient(ellipse 72% 64% at 50% 48%, rgba(250, 246, 238, 0.055) 0%, rgba(16, 50, 36, 0.24) 58%, rgba(7, 20, 14, 0.5) 100%)',
          border: '1px solid #27332D',
          boxShadow: '0 32px 64px -16px rgba(4, 10, 7, 0.8), inset 0 1px 0 rgba(200, 159, 83, 0.25)',
          overflow: 'hidden',
        }}
      >
        <ParlorBrassFrame />
        {/* Top Salon HUD */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.6rem',
            padding: '0.52rem 0.85rem',
            borderRadius: 16,
            background: 'rgba(8, 20, 15, 0.48)',
            border: '1px solid rgba(255, 250, 240, 0.11)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.78rem', fontWeight: 700, color: '#F3D592' }}>
              <SuitPip suit="hearts" size={15} fourColor={econ.fourColorDeck} />
              <span>КОН №{handNumber} • ВЗЯТКА {Math.min(trickNumber, 13)} / 13</span>
            </span>

            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '0.2rem 0.65rem',
                borderRadius: 999,
                background: heartsBroken ? 'rgba(200, 35, 44, 0.26)' : 'rgba(255,255,255,0.08)',
                border: heartsBroken
                  ? '1px solid rgba(235, 95, 102, 0.55)'
                  : '1px solid rgba(255,255,255,0.13)',
                fontSize: '0.75rem',
                color: '#FAF6EE',
              }}
            >
              <SuitPip suit="hearts" size={13} fourColor={econ.fourColorDeck} />
              <span>{heartsBroken ? 'Черви разбиты' : 'Черви закрыты'}</span>
            </span>

            <span style={{ fontSize: '0.74rem', color: 'rgba(250,246,238,0.68)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <SuitPip suit="spades" size={13} colorOverride="#F3D592" />
              <span>Дама Пик = 13 шт. • Луна = 0 / +26</span>
            </span>
          </div>

          <button
            type="button"
            className="apple-btn"
            onClick={() => startNewHand(false)}
            style={{
              padding: '0.32rem 0.7rem',
              fontSize: '0.76rem',
              background: 'rgba(255,255,255,0.09)',
              color: '#FAF6EE',
            }}
          >
            <IconRefresh size={14} />
            <span>Пересдать</span>
          </button>
        </div>

        {/* North Seat: Марк (Север, seat 2) */}
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <CompassSeatPlaque
            name={COMPASS_SEATS[2].name}
            compass={COMPASS_SEATS[2].compass}
            cardsLeft={hands[2].length}
            active={phase === 'playing' && currentTurn === 2 && trick.length < 4}
            primaryStat={`Штраф кона: ${livePenalties[2]}`}
            secondaryStat={`Всего: ${totalPenalties[2]}`}
            backId={econ.equippedBack}
          />
        </div>

        {/* Middle Cross Row: West (Софи) — Center Cross Mat — East (Леон) */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(130px, 195px) 1fr minmax(130px, 195px)',
            alignItems: 'center',
            gap: '0.65rem',
            minHeight: 245,
          }}
        >
          {/* West Seat: Софи (Запад, seat 1) */}
          <CompassSeatPlaque
            name={COMPASS_SEATS[1].name}
            compass={COMPASS_SEATS[1].compass}
            cardsLeft={hands[1].length}
            active={phase === 'playing' && currentTurn === 1 && trick.length < 4}
            primaryStat={`Штраф кона: ${livePenalties[1]}`}
            secondaryStat={`Всего: ${totalPenalties[1]}`}
            backId={econ.equippedBack}
            compact
          />

          {/* Center Arena: Passing Prompt OR 4-Compass Cross Trick Mat OR Hand Summary */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {phase === 'passing' && (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '0.65rem',
                  padding: '1rem 1.25rem',
                  borderRadius: 20,
                  background: 'rgba(8, 22, 16, 0.62)',
                  border: '1px solid rgba(216, 177, 98, 0.36)',
                  textAlign: 'center',
                  maxWidth: 360,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, color: '#F3D592', fontWeight: 700, fontSize: '0.86rem' }}>
                  <IconLayers size={16} color="#D8B162" />
                  <span>Обмен 3 картами налево ({selectedPassIds.length} / 3)</span>
                </div>
                <p style={{ margin: 0, fontSize: '0.77rem', color: 'rgba(250,246,238,0.78)', lineHeight: 1.4 }}>
                  Передайте 3 опасные карты Западу (Софи). Одновременно Восток (Леон) передаст 3 карты вам.
                </p>
                <button
                  type="button"
                  disabled={selectedPassIds.length !== 3}
                  className="apple-btn"
                  onClick={confirmPassLeft}
                  style={{
                    padding: '0.48rem 1.15rem',
                    fontSize: '0.84rem',
                    fontWeight: 700,
                    opacity: selectedPassIds.length === 3 ? 1 : 0.42,
                    background: 'linear-gradient(180deg, #E6C67C 0%, #C89F4C 100%)',
                    color: '#18140C',
                  }}
                >
                  <IconCheck size={15} />
                  <span>Передать 3 карты Софи</span>
                </button>
              </div>
            )}

            {phase === 'playing' && (
              <CrossTrickMat
                trick={trick}
                trickWinner={trickWinner}
                locale={econ.indexLocale}
                fourColor={econ.fourColorDeck}
              />
            )}

            {phase === 'hand_over' && summary && (
              <div
                style={{
                  width: '100%',
                  maxWidth: 440,
                  padding: '0.95rem 1.15rem',
                  borderRadius: 20,
                  background: 'rgba(9, 22, 16, 0.88)',
                  border: '1px solid rgba(216, 177, 98, 0.45)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.65rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    {summary.moonShooter !== null ? (
                      <IconMoon size={17} color="#F3D592" />
                    ) : (
                      <IconTrophy size={17} color="#F3D592" />
                    )}
                    <strong style={{ fontSize: '0.9rem', color: '#FAF6EE' }}>
                      {summary.moonShooter !== null
                        ? `Прострелить Луну: ${COMPASS_SEATS[summary.moonShooter].name}!`
                        : `Итоги кона №${handNumber}`}
                    </strong>
                  </div>
                  {summary.wager > 0 && (
                    <span
                      className="tabular"
                      style={{
                        fontSize: '0.77rem',
                        fontWeight: 700,
                        padding: '0.18rem 0.6rem',
                        borderRadius: 999,
                        background: summary.payout > 0 ? 'rgba(46, 160, 98, 0.26)' : 'rgba(255,255,255,0.08)',
                        color: summary.payout > 0 ? '#9AF0BE' : 'rgba(250,246,238,0.75)',
                      }}
                    >
                      {summary.payout > 0
                        ? `+${formatMoney(summary.payout, econ.accountMode)}`
                        : 'Без выплаты'}
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {[0, 1, 2, 3].map((s) => {
                    const isWin = summary.winners.includes(s);
                    return (
                      <div
                        key={s}
                        className="tabular"
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '1.2fr auto auto',
                          alignItems: 'center',
                          gap: '0.6rem',
                          padding: '0.35rem 0.6rem',
                          borderRadius: 10,
                          background: isWin ? 'rgba(216, 177, 98, 0.16)' : 'rgba(255,255,255,0.04)',
                          fontSize: '0.78rem',
                          color: '#FAF6EE',
                        }}
                      >
                        <span style={{ fontWeight: s === 0 || isWin ? 700 : 500 }}>
                          {COMPASS_SEATS[s].name} ({COMPASS_SEATS[s].compass})
                        </span>
                        <span style={{ color: summary.finalPenalties[s] === 0 ? '#9AF0BE' : '#F4989C' }}>
                          +{summary.finalPenalties[s]} шт.
                        </span>
                        <strong style={{ color: '#F3D592' }}>Всего: {summary.totalPenalties[s]}</strong>
                      </div>
                    );
                  })}
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                  <button
                    type="button"
                    className="apple-btn"
                    onClick={() => startNewHand(true)}
                    style={{
                      padding: '0.4rem 0.8rem',
                      fontSize: '0.78rem',
                      background: 'rgba(255,255,255,0.08)',
                      color: '#FAF6EE',
                    }}
                  >
                    Сбросить счёт
                  </button>
                  <button
                    type="button"
                    className="apple-btn"
                    onClick={() => startNewHand(false)}
                    style={{
                      padding: '0.42rem 1rem',
                      fontSize: '0.81rem',
                      fontWeight: 700,
                      background: 'linear-gradient(180deg, #E6C67C 0%, #C89F4C 100%)',
                      color: '#18140C',
                    }}
                  >
                    Следующая раздача
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* East Seat: Леон (Восток, seat 3) */}
          <CompassSeatPlaque
            name={COMPASS_SEATS[3].name}
            compass={COMPASS_SEATS[3].compass}
            cardsLeft={hands[3].length}
            active={phase === 'playing' && currentTurn === 3 && trick.length < 4}
            primaryStat={`Штраф кона: ${livePenalties[3]}`}
            secondaryStat={`Всего: ${totalPenalties[3]}`}
            backId={econ.equippedBack}
            compact
          />
        </div>

        {/* South Seat (Вы, Юг): Status + 13-Card Interactive Hand */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.5rem',
              padding: '0.46rem 0.85rem',
              borderRadius: 14,
              background: 'rgba(8, 20, 15, 0.52)',
              border: '1px solid rgba(255, 250, 240, 0.12)',
            }}
          >
            <span style={{ fontSize: '0.8rem', color: '#FAF6EE' }}>{statusNote}</span>
            <div className="tabular" style={{ display: 'flex', gap: '0.75rem', fontSize: '0.77rem', color: '#EAE3D2' }}>
              <span>
                Вы (Юг) • Штраф кона:{' '}
                <strong style={{ color: livePenalties[0] === 0 ? '#9AF0BE' : '#F4989C' }}>
                  {livePenalties[0]}
                </strong>
              </span>
              <span>
                Общий штраф: <strong style={{ color: '#F3D592' }}>{totalPenalties[0]}</strong>
              </span>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              paddingTop: 16,
              paddingBottom: 4,
              minHeight: 150,
              overflowX: 'auto',
            }}
          >
            {hands[0].map((card, idx) => {
              const isSelected = phase === 'passing' && selectedPassIds.includes(card.id);
              const isReceived = phase === 'playing' && receivedIds.includes(card.id);
              const isPlayTurn = phase === 'playing' && currentTurn === 0 && trick.length < 4;
              const isLegal = isPlayTurn && legalPlayerIds.has(card.id);
              const overlap = hands[0].length >= 11 ? -34 : hands[0].length >= 8 ? -24 : -14;

              return (
                <div key={card.id} style={{ marginLeft: idx === 0 ? 0 : overlap, zIndex: idx + 1 }}>
                  <PlayingCard
                    card={card}
                    faceUp
                    layoutScope="compass-trick"
                    dealIndex={idx}
                    locale={econ.indexLocale}
                    fourColor={econ.fourColorDeck}
                    size="md"
                    selected={isSelected}
                    highlighted={isReceived}
                    playable={isLegal || phase === 'passing'}
                    flickToPlay={isLegal}
                    dimmed={isPlayTurn && !isLegal}
                    badge={isSelected ? 'НАЛЕВО' : isReceived ? 'ОТ ЛЕОНА' : undefined}
                    onClick={() => handlePlayerCardClick(card)}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ==========================================================================
   3. КОЗЫРНЫЕ ПИКИ (SPADES) — `spades`
   ========================================================================== */

type SpadesPhase = 'bidding' | 'playing' | 'hand_over';

interface SpadesHandSummary {
  bids: [number, number, number, number];
  tricks: [number, number, number, number];
  deltas: [number, number, number, number];
  totalScores: [number, number, number, number];
  contractMet: boolean;
  payout: number;
  wager: number;
}

function estimateAiSpadesBid(hand: readonly Card[]): number {
  const spades = hand.filter((c) => c.suit === 'spades');
  let expected = 0;

  // Non-spade Aces & Kings
  for (const suit of ['hearts', 'diamonds', 'clubs'] as Suit[]) {
    const suitCards = hand.filter((c) => c.suit === suit);
    const hasAce = suitCards.some((c) => c.rank === 14);
    const hasKing = suitCards.some((c) => c.rank === 13);
    if (hasAce && suitCards.length <= 6) expected += 0.95;
    if (hasKing && suitCards.length >= 2 && suitCards.length <= 5) expected += 0.6;
  }

  // Trump Spades strength
  for (const sp of spades) {
    if (sp.rank === 14) expected += 1.0;
    else if (sp.rank === 13) expected += spades.length >= 2 ? 0.9 : 0.5;
    else if (sp.rank === 12 && spades.length >= 3) expected += 0.72;
  }
  if (spades.length > 3) {
    expected += (spades.length - 3) * 0.78;
  }

  // Nil check: very weak hand with <=2 low spades and no Aces/Kings
  const highCards = hand.filter((c) => c.rank >= 13);
  if (highCards.length === 0 && spades.length <= 2 && spades.every((c) => c.rank <= 9)) {
    return 0;
  }

  const rounded = Math.round(expected);
  return Math.max(1, Math.min(8, rounded));
}

function getLegalCardsSpades(hand: readonly Card[], trick: readonly PlayedTrickCard[]): Card[] {
  if (trick.length === 0) return [...hand];
  const ledSuit = trick[0].card.suit;
  const sameSuit = hand.filter((c) => c.suit === ledSuit);
  return sameSuit.length > 0 ? sameSuit : [...hand];
}

function chooseAiCardSpades(
  hand: readonly Card[],
  trick: readonly PlayedTrickCard[],
  myBid: number,
  myTricks: number
): Card {
  const legal = getLegalCardsSpades(hand, trick);
  if (legal.length === 1) return legal[0];

  const wantToAvoidTricks = myBid === 0 || myTricks >= myBid;

  if (trick.length === 0) {
    if (wantToAvoidTricks) {
      const nonSpadesLow = legal.filter((c) => c.suit !== 'spades').sort((a, b) => a.rank - b.rank);
      if (nonSpadesLow.length > 0) return nonSpadesLow[0];
      return [...legal].sort((a, b) => a.rank - b.rank)[0];
    }

    // Need tricks: cash side Aces first, then high Spades, else low card
    const sideAces = legal.filter((c) => c.suit !== 'spades' && c.rank === 14);
    if (sideAces.length > 0) return sideAces[0];

    const topSpade = legal.find((c) => c.suit === 'spades' && c.rank === 14);
    if (topSpade) return topSpade;

    const nonSpades = legal.filter((c) => c.suit !== 'spades').sort((a, b) => b.rank - a.rank);
    return nonSpades[0] ?? legal[0];
  }

  // Following in trick
  const winningCards = legal.filter((cand) => {
    const sim = [...trick, { seat: 99, card: cand }];
    return evaluateTrickWinnerStandard(sim, 'spades') === 99;
  });

  if (wantToAvoidTricks) {
    const losingCards = legal.filter((cand) => !winningCards.some((w) => w.id === cand.id));
    if (losingCards.length > 0) {
      // Duck with highest safe losing non-spade card to shed danger!
      const nonSpadeLosers = losingCards.filter((c) => c.suit !== 'spades').sort((a, b) => b.rank - a.rank);
      return nonSpadeLosers[0] ?? [...losingCards].sort((a, b) => b.rank - a.rank)[0];
    }
    // Forced to win: win as cheaply as possible
    return [...winningCards].sort((a, b) => a.rank - b.rank)[0];
  }

  // Still need tricks to make contract!
  if (winningCards.length > 0) {
    // Prefer winning without spending a high spade if possible, or cheapest winner
    const nonSpadeWinners = winningCards.filter((c) => c.suit !== 'spades').sort((a, b) => a.rank - b.rank);
    if (nonSpadeWinners.length > 0) {
      return trick.length === 3 ? nonSpadeWinners[0] : nonSpadeWinners[nonSpadeWinners.length - 1];
    }
    const spadeWinners = winningCards.sort((a, b) => a.rank - b.rank);
    return spadeWinners[0];
  }

  // Cannot win trick: discard lowest non-spade card
  const nonSpadesAsc = legal.filter((c) => c.suit !== 'spades').sort((a, b) => a.rank - b.rank);
  return nonSpadesAsc[0] ?? [...legal].sort((a, b) => a.rank - b.rank)[0];
}

function scoreSpadesContract(bid: number, tricks: number): number {
  if (bid === 0) {
    return tricks === 0 ? 100 : -100;
  }
  if (tricks >= bid) {
    return bid * 10 + (tricks - bid);
  }
  return -bid * 10;
}

const SpadesTable: React.FC<{ onOpenWallet: () => void }> = ({ onOpenWallet }) => {
  const { state: econ, canAfford, placeWager, settlePayout } = useEconomy();

  const [stake, setStake] = useState<number>(100);
  const [activeWager, setActiveWager] = useState<number>(0);
  const [wagerLocked, setWagerLocked] = useState<boolean>(false);

  const [handNumber, setHandNumber] = useState<number>(1);
  const [totalScores, setTotalScores] = useState<[number, number, number, number]>([0, 0, 0, 0]);

  const [hands, setHands] = useState<[Card[], Card[], Card[], Card[]]>(() => dealFourPlayerHands());
  const [phase, setPhase] = useState<SpadesPhase>('bidding');
  const [bids, setBids] = useState<[number | null, number, number, number]>(() => [
    null,
    estimateAiSpadesBid(hands[1]),
    estimateAiSpadesBid(hands[2]),
    estimateAiSpadesBid(hands[3]),
  ]);

  const [trickNumber, setTrickNumber] = useState<number>(1);
  const [tricksWon, setTricksWon] = useState<[number, number, number, number]>([0, 0, 0, 0]);
  const [trick, setTrick] = useState<PlayedTrickCard[]>([]);
  const [currentTurn, setCurrentTurn] = useState<number>(0);
  const [trickWinner, setTrickWinner] = useState<number | null>(null);
  const [statusNote, setStatusNote] = useState<string>(
    'Оцените свои Тузы, Короли и Пики и закажите точный контракт: от 0 (Нил) до 8 взяток.'
  );
  const [summary, setSummary] = useState<SpadesHandSummary | null>(null);

  const wagerCommittedRef = useRef<boolean>(false);
  const handSettledRef = useRef<boolean>(false);

  const startNewHand = useCallback((resetMatch = false) => {
    foley.shuffle();
    const dealt = dealFourPlayerHands();
    setHands(dealt);
    setBids([
      null,
      estimateAiSpadesBid(dealt[1]),
      estimateAiSpadesBid(dealt[2]),
      estimateAiSpadesBid(dealt[3]),
    ]);
    setPhase('bidding');
    setTrickNumber(1);
    setTricksWon([0, 0, 0, 0]);
    setTrick([]);
    setCurrentTurn(0);
    setTrickWinner(null);
    setSummary(null);
    wagerCommittedRef.current = false;
    handSettledRef.current = false;
    setActiveWager(0);
    setWagerLocked(false);

    if (resetMatch) {
      setTotalScores([0, 0, 0, 0]);
      setHandNumber(1);
    } else {
      setHandNumber((n) => n + 1);
    }
    setStatusNote('Оцените свои Тузы, Короли и Пики и закажите точный контракт: от 0 (Нил) до 8 взяток.');
  }, []);

  const handleSelectContract = (contract: number) => {
    if (phase !== 'bidding') return;
    if (!wagerCommittedRef.current) {
      wagerCommittedRef.current = true;
      setWagerLocked(true);
      if (stake > 0 && canAfford(stake)) {
        const ok = placeWager(stake, 'Козырные Пики');
        setActiveWager(ok ? stake : 0);
      } else {
        setActiveWager(0);
      }
    }

    foley.chipClink();
    setBids((prev) => [contract, prev[1], prev[2], prev[3]]);
    setPhase('playing');
    const leader = (handNumber - 1) % 4;
    setCurrentTurn(leader);
    setStatusNote(
      leader === 0
        ? `Контракт ${contract === 0 ? 'Нил (0)' : contract} принят. Ваш первый заход!`
        : `Контракт ${contract === 0 ? 'Нил (0)' : contract} принят. Кон открывает ${COMPASS_SEATS[leader].name}.`
    );
  };

  const playCardSpades = useCallback(
    (seat: number, card: Card) => {
      foley.cardSnap();
      setHands((prev) => {
        const next: [Card[], Card[], Card[], Card[]] = [prev[0], prev[1], prev[2], prev[3]];
        next[seat] = prev[seat].filter((c) => c.id !== card.id);
        return next;
      });

      const nextTrick = [...trick, { seat, card }];
      setTrick(nextTrick);

      if (nextTrick.length === 4) {
        const winner = evaluateTrickWinnerStandard(nextTrick, 'spades');
        setTrickWinner(winner);
        const winningPlay = nextTrick.find((t) => t.seat === winner);
        setStatusNote(
          `${COMPASS_SEATS[winner].name} берёт взятку (${
            winningPlay ? getCardFullNameRu(winningPlay.card) : ''
          }).`
        );
      } else {
        const nextSeat = (seat + 1) % 4;
        setCurrentTurn(nextSeat);
        if (nextSeat === 0) {
          setStatusNote('Ваш ход: поддержите масть захода; любая Пика бьёт некозырные масти.');
        }
      }
    },
    [trick]
  );

  // Smooth sequential AI card plays (260ms pacing with foley.cardSnap())
  useEffect(() => {
    if (phase !== 'playing' || trick.length >= 4 || currentTurn === 0) return;
    const timer = window.setTimeout(() => {
      const seat = currentTurn as 1 | 2 | 3;
      const aiHand = hands[seat];
      if (aiHand.length === 0) return;
      const chosen = chooseAiCardSpades(aiHand, trick, bids[seat], tricksWon[seat]);
      playCardSpades(seat, chosen);
    }, 260);
    return () => window.clearTimeout(timer);
  }, [phase, trick, currentTurn, hands, bids, tricksWon, playCardSpades]);

  // Sweep 4-card trick after 860ms
  useEffect(() => {
    if (phase !== 'playing' || trick.length < 4 || trickWinner === null) return;
    const timer = window.setTimeout(() => {
      foley.cardSlide();
      const nextTricks: [number, number, number, number] = [
        tricksWon[0],
        tricksWon[1],
        tricksWon[2],
        tricksWon[3],
      ];
      nextTricks[trickWinner] += 1;
      setTricksWon(nextTricks);
      setTrick([]);
      setTrickWinner(null);

      if (trickNumber >= 13 || hands[0].length === 0) {
        const finalBids: [number, number, number, number] = [
          bids[0] ?? 1,
          bids[1],
          bids[2],
          bids[3],
        ];
        const deltas: [number, number, number, number] = [
          scoreSpadesContract(finalBids[0], nextTricks[0]),
          scoreSpadesContract(finalBids[1], nextTricks[1]),
          scoreSpadesContract(finalBids[2], nextTricks[2]),
          scoreSpadesContract(finalBids[3], nextTricks[3]),
        ];

        const nextTotals: [number, number, number, number] = [
          totalScores[0] + deltas[0],
          totalScores[1] + deltas[1],
          totalScores[2] + deltas[2],
          totalScores[3] + deltas[3],
        ];

        const playerBid = finalBids[0];
        const contractMet =
          playerBid === 0 ? nextTricks[0] === 0 : nextTricks[0] >= playerBid;

        let payout = 0;
        if (activeWager > 0 && contractMet) {
          const maxDelta = Math.max(...deltas);
          if (playerBid === 0) {
            payout = Math.round(activeWager * 3.4);
          } else if (deltas[0] === maxDelta) {
            payout = Math.round(activeWager * 2.6);
          } else {
            payout = Math.round(activeWager * 1.85);
          }
        }

        if (!handSettledRef.current) {
          handSettledRef.current = true;
          if (activeWager > 0) {
            const label = contractMet
              ? playerBid === 0
                ? 'Чистый Нил (+100)!'
                : `Контракт ${playerBid} выполнен (${nextTricks[0]} вз.)`
              : `Срыв контракта ${playerBid} (${nextTricks[0]} вз.)`;
            settlePayout(payout, activeWager, 'Козырные Пики', label);
          }
        }

        setTotalScores(nextTotals);
        setWagerLocked(false);
        setPhase('hand_over');
        setSummary({
          bids: finalBids,
          tricks: nextTricks,
          deltas,
          totalScores: nextTotals,
          contractMet,
          payout,
          wager: activeWager,
        });
        setStatusNote(
          contractMet
            ? `Вы выполнили заказ (${nextTricks[0]} из ${playerBid}) и получили +${deltas[0]} очков!`
            : `Контракт сорван: взято ${nextTricks[0]} при заказе ${playerBid} (${deltas[0]} очков).`
        );
      } else {
        setTrickNumber((n) => n + 1);
        setCurrentTurn(trickWinner);
        setStatusNote(
          trickWinner === 0
            ? `Взятка №${trickNumber + 1}: ваш выход!`
            : `${COMPASS_SEATS[trickWinner].name} заходит во взятку №${trickNumber + 1}...`
        );
      }
    }, 860);

    return () => window.clearTimeout(timer);
  }, [phase, trick, trickWinner, tricksWon, trickNumber, hands, bids, totalScores, activeWager, settlePayout]);

  const legalPlayerIds = useMemo(() => {
    if (phase !== 'playing' || currentTurn !== 0 || trick.length >= 4) return new Set<string>();
    return new Set(getLegalCardsSpades(hands[0], trick).map((c) => c.id));
  }, [phase, currentTurn, trick, hands]);

  const handlePlayerCardClick = (card: Card) => {
    if (phase !== 'playing' || currentTurn !== 0 || trick.length >= 4) return;
    if (!legalPlayerIds.has(card.id)) {
      foley.tap();
      if (trick.length > 0) {
        setStatusNote(`Обязательно ходить в масть захода: ${SUIT_NAMES_RU[trick[0].card.suit].nom}.`);
      }
      return;
    }
    playCardSpades(0, card);
  };

  const formatBidLabel = (bid: number | null, taken: number, inBidding: boolean): string => {
    if (bid === null) return 'Ожидание заказа';
    const bText = bid === 0 ? 'Нил (0)' : String(bid);
    return inBidding ? `Заказ: ${bText}` : `Взятки: ${taken} / ${bText}`;
  };

  const totalTableBids = (bids[0] ?? 0) + bids[1] + bids[2] + bids[3];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
      <TableStakeBar
        stake={stake}
        onChangeStake={setStake}
        locked={wagerLocked}
        potLabel={wagerLocked ? 'Контрактный банк (×4)' : 'Ставка на кон'}
        potAmount={wagerLocked ? activeWager * 4 : stake}
        onOpenWallet={onOpenWallet}
      />

      <div
        className="felt-arena"
        style={{
          position: 'relative',
          borderRadius: 22,
          padding: '1.3rem 1.4rem 1.4rem',
          minHeight: 610,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: '0.8rem',
          backgroundColor: '#103224',
          backgroundImage:
            'radial-gradient(ellipse 72% 64% at 50% 48%, rgba(250, 246, 238, 0.055) 0%, rgba(16, 50, 36, 0.24) 58%, rgba(7, 20, 14, 0.5) 100%)',
          border: '1px solid #27332D',
          boxShadow: '0 32px 64px -16px rgba(4, 10, 7, 0.8), inset 0 1px 0 rgba(200, 159, 83, 0.25)',
          overflow: 'hidden',
        }}
      >
        <ParlorBrassFrame />
        {/* Top Salon HUD */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.6rem',
            padding: '0.52rem 0.85rem',
            borderRadius: 16,
            background: 'rgba(8, 20, 15, 0.48)',
            border: '1px solid rgba(255, 250, 240, 0.11)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.78rem', fontWeight: 700, color: '#F3D592' }}>
              <IconShield size={15} color="#D8B162" />
              <span>КОН №{handNumber} • ВЗЯТКА {Math.min(trickNumber, 13)} / 13</span>
            </span>

            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '0.2rem 0.68rem',
                borderRadius: 999,
                background: 'rgba(216, 177, 98, 0.2)',
                border: '1px solid rgba(216, 177, 98, 0.48)',
                fontSize: '0.75rem',
                color: '#FAF6EE',
              }}
            >
              <SuitPip suit="spades" size={14} colorOverride="#F3D592" />
              <strong>Пики — постоянный козырь</strong>
            </span>

            <span className="tabular" style={{ fontSize: '0.75rem', color: 'rgba(250,246,238,0.72)' }}>
              Сумма заказов стола: <strong style={{ color: '#F3D592' }}>{totalTableBids}</strong> / 13
            </span>
          </div>

          <button
            type="button"
            className="apple-btn"
            onClick={() => startNewHand(false)}
            style={{
              padding: '0.32rem 0.7rem',
              fontSize: '0.76rem',
              background: 'rgba(255,255,255,0.09)',
              color: '#FAF6EE',
            }}
          >
            <IconRefresh size={14} />
            <span>Пересдать</span>
          </button>
        </div>

        {/* North Seat: Марк (Север, seat 2) */}
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <CompassSeatPlaque
            name={COMPASS_SEATS[2].name}
            compass={COMPASS_SEATS[2].compass}
            cardsLeft={hands[2].length}
            active={phase === 'playing' && currentTurn === 2 && trick.length < 4}
            primaryStat={formatBidLabel(bids[2], tricksWon[2], phase === 'bidding')}
            secondaryStat={`Счёт: ${totalScores[2]}`}
            backId={econ.equippedBack}
          />
        </div>

        {/* Middle Cross Row: West — Center Cross Mat / Bidding Bar — East */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(130px, 195px) 1fr minmax(130px, 195px)',
            alignItems: 'center',
            gap: '0.65rem',
            minHeight: 245,
          }}
        >
          {/* West Seat: Софи (Запад, seat 1) */}
          <CompassSeatPlaque
            name={COMPASS_SEATS[1].name}
            compass={COMPASS_SEATS[1].compass}
            cardsLeft={hands[1].length}
            active={phase === 'playing' && currentTurn === 1 && trick.length < 4}
            primaryStat={formatBidLabel(bids[1], tricksWon[1], phase === 'bidding')}
            secondaryStat={`Счёт: ${totalScores[1]}`}
            backId={econ.equippedBack}
            compact
          />

          {/* Center Stage */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {phase === 'bidding' && (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '0.75rem',
                  padding: '1rem 1.25rem',
                  borderRadius: 22,
                  background: 'rgba(8, 22, 16, 0.66)',
                  border: '1px solid rgba(216, 177, 98, 0.38)',
                  textAlign: 'center',
                  maxWidth: 450,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, color: '#F3D592', fontWeight: 700, fontSize: '0.88rem' }}>
                  <SuitPip suit="spades" size={16} colorOverride="#F3D592" />
                  <span>Закажите контракт на взятки</span>
                </div>
                <p style={{ margin: 0, fontSize: '0.76rem', color: 'rgba(250,246,238,0.76)', lineHeight: 1.4 }}>
                  Соперники уже заявили: Софи — <strong>{bids[1]}</strong>, Марк — <strong>{bids[2]}</strong>, Леон — <strong>{bids[3]}</strong>.
                  Нил (0 взяток) даёт +100 / −100, заказ N даёт 10×N (+1 за лишнюю).
                </p>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', justifyContent: 'center' }}>
                  <button
                    type="button"
                    className="apple-btn"
                    onClick={() => handleSelectContract(0)}
                    style={{
                      padding: '0.42rem 0.85rem',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      background: 'rgba(216, 177, 98, 0.18)',
                      color: '#F3D592',
                      border: '1px solid rgba(216, 177, 98, 0.5)',
                    }}
                  >
                    <IconMoon size={13} color="#F3D592" />
                    <span>0 (Нил)</span>
                  </button>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((b) => (
                    <button
                      key={b}
                      type="button"
                      className="apple-btn tabular"
                      onClick={() => handleSelectContract(b)}
                      style={{
                        minWidth: 38,
                        padding: '0.42rem 0.68rem',
                        fontSize: '0.83rem',
                        fontWeight: 700,
                        background: 'linear-gradient(180deg, #E6C67C 0%, #C89F4C 100%)',
                        color: '#18140C',
                      }}
                    >
                      {b}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {phase === 'playing' && (
              <CrossTrickMat
                trick={trick}
                trickWinner={trickWinner}
                locale={econ.indexLocale}
                fourColor={econ.fourColorDeck}
              />
            )}

            {phase === 'hand_over' && summary && (
              <div
                style={{
                  width: '100%',
                  maxWidth: 455,
                  padding: '0.95rem 1.15rem',
                  borderRadius: 20,
                  background: 'rgba(9, 22, 16, 0.88)',
                  border: '1px solid rgba(216, 177, 98, 0.45)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.65rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <IconTrophy size={17} color="#F3D592" />
                    <strong style={{ fontSize: '0.9rem', color: '#FAF6EE' }}>
                      {summary.contractMet ? 'Ваш контракт выполнен!' : 'Расчёт контрактов кона'}
                    </strong>
                  </div>
                  {summary.wager > 0 && (
                    <span
                      className="tabular"
                      style={{
                        fontSize: '0.77rem',
                        fontWeight: 700,
                        padding: '0.18rem 0.6rem',
                        borderRadius: 999,
                        background: summary.payout > 0 ? 'rgba(46, 160, 98, 0.26)' : 'rgba(255,255,255,0.08)',
                        color: summary.payout > 0 ? '#9AF0BE' : 'rgba(250,246,238,0.75)',
                      }}
                    >
                      {summary.payout > 0
                        ? `+${formatMoney(summary.payout, econ.accountMode)}`
                        : 'Срыв контракта'}
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {[0, 1, 2, 3].map((s) => {
                    const delta = summary.deltas[s];
                    return (
                      <div
                        key={s}
                        className="tabular"
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '1.15fr auto auto auto',
                          alignItems: 'center',
                          gap: '0.55rem',
                          padding: '0.35rem 0.6rem',
                          borderRadius: 10,
                          background: s === 0 ? 'rgba(216, 177, 98, 0.15)' : 'rgba(255,255,255,0.04)',
                          fontSize: '0.78rem',
                          color: '#FAF6EE',
                        }}
                      >
                        <span style={{ fontWeight: s === 0 ? 700 : 500 }}>
                          {COMPASS_SEATS[s].name}
                        </span>
                        <span style={{ color: 'rgba(250,246,238,0.72)' }}>
                          Взятки: {summary.tricks[s]} / {summary.bids[s] === 0 ? 'Нил' : summary.bids[s]}
                        </span>
                        <strong style={{ color: delta >= 0 ? '#9AF0BE' : '#F4989C' }}>
                          {delta >= 0 ? `+${delta}` : delta}
                        </strong>
                        <strong style={{ color: '#F3D592' }}>{summary.totalScores[s]}</strong>
                      </div>
                    );
                  })}
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                  <button
                    type="button"
                    className="apple-btn"
                    onClick={() => startNewHand(true)}
                    style={{
                      padding: '0.4rem 0.8rem',
                      fontSize: '0.78rem',
                      background: 'rgba(255,255,255,0.08)',
                      color: '#FAF6EE',
                    }}
                  >
                    Сбросить счёт
                  </button>
                  <button
                    type="button"
                    className="apple-btn"
                    onClick={() => startNewHand(false)}
                    style={{
                      padding: '0.42rem 1rem',
                      fontSize: '0.81rem',
                      fontWeight: 700,
                      background: 'linear-gradient(180deg, #E6C67C 0%, #C89F4C 100%)',
                      color: '#18140C',
                    }}
                  >
                    Следующая раздача
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* East Seat: Леон (Восток, seat 3) */}
          <CompassSeatPlaque
            name={COMPASS_SEATS[3].name}
            compass={COMPASS_SEATS[3].compass}
            cardsLeft={hands[3].length}
            active={phase === 'playing' && currentTurn === 3 && trick.length < 4}
            primaryStat={formatBidLabel(bids[3], tricksWon[3], phase === 'bidding')}
            secondaryStat={`Счёт: ${totalScores[3]}`}
            backId={econ.equippedBack}
            compact
          />
        </div>

        {/* South Seat (Вы): Status + 13-Card Interactive Hand */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.5rem',
              padding: '0.46rem 0.85rem',
              borderRadius: 14,
              background: 'rgba(8, 20, 15, 0.52)',
              border: '1px solid rgba(255, 250, 240, 0.12)',
            }}
          >
            <span style={{ fontSize: '0.8rem', color: '#FAF6EE' }}>{statusNote}</span>
            <div className="tabular" style={{ display: 'flex', gap: '0.75rem', fontSize: '0.77rem', color: '#EAE3D2' }}>
              <span>
                Вы (Юг) •{' '}
                <strong style={{ color: '#F3D592' }}>
                  {formatBidLabel(bids[0], tricksWon[0], phase === 'bidding')}
                </strong>
              </span>
              <span>
                Счёт: <strong style={{ color: '#F3D592' }}>{totalScores[0]}</strong>
              </span>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              paddingTop: 16,
              paddingBottom: 4,
              minHeight: 150,
              overflowX: 'auto',
            }}
          >
            {hands[0].map((card, idx) => {
              const isPlayTurn = phase === 'playing' && currentTurn === 0 && trick.length < 4;
              const isLegal = isPlayTurn && legalPlayerIds.has(card.id);
              const isTrump = card.suit === 'spades';
              const overlap = hands[0].length >= 11 ? -34 : hands[0].length >= 8 ? -24 : -14;

              return (
                <div key={card.id} style={{ marginLeft: idx === 0 ? 0 : overlap, zIndex: idx + 1 }}>
                  <PlayingCard
                    card={card}
                    faceUp
                    locale={econ.indexLocale}
                    fourColor={econ.fourColorDeck}
                    size="md"
                    playable={isLegal}
                    flickToPlay={isLegal}
                    dimmed={isPlayTurn && !isLegal}
                    badge={
                      phase === 'bidding' && isTrump && card.rank >= 12
                        ? `${formatRankIndex(card.rank, econ.indexLocale)} КОЗЫРЬ`
                        : undefined
                    }
                    onClick={() => handlePlayerCardClick(card)}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ==========================================================================
   Shared 4-Compass Seat Plaque & Center Cross-Layout Trick Mat
   ========================================================================== */

const CompassSeatPlaque: React.FC<{
  name: string;
  compass: string;
  cardsLeft: number;
  active: boolean;
  primaryStat: string;
  secondaryStat: string;
  backId: ReturnType<typeof useEconomy>['state']['equippedBack'];
  compact?: boolean;
}> = ({ name, compass, cardsLeft, active, primaryStat, secondaryStat, backId, compact = false }) => (
  <div
    style={{
      display: 'flex',
      flexDirection: compact ? 'column' : 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '0.5rem',
      padding: '0.55rem 0.8rem',
      borderRadius: 16,
      background: active ? 'rgba(216, 177, 98, 0.18)' : 'rgba(9, 22, 16, 0.46)',
      border: active
        ? '1.5px solid rgba(243, 213, 146, 0.78)'
        : '1px solid rgba(255, 250, 240, 0.12)',
      minWidth: compact ? undefined : 275,
      textAlign: compact ? 'center' : 'left',
      transition: 'all 180ms ease',
    }}
  >
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: compact ? 'center' : 'flex-start', gap: 6 }}>
        <strong style={{ fontSize: '0.86rem', color: '#FAF6EE' }}>{name}</strong>
        <span
          style={{
            fontSize: '0.67rem',
            padding: '1px 6px',
            borderRadius: 999,
            background: 'rgba(255,255,255,0.09)',
            color: 'rgba(250,246,238,0.75)',
          }}
        >
          {compass}
        </span>
      </div>
      <div
        className="tabular"
        style={{
          fontSize: '0.74rem',
          color: '#F3D592',
          marginTop: 3,
          fontWeight: 600,
        }}
      >
        {primaryStat}
      </div>
      <div className="tabular" style={{ fontSize: '0.71rem', color: 'rgba(250,246,238,0.68)' }}>
        {secondaryStat}
      </div>
    </div>
    <MiniCardFan count={cardsLeft} maxVisible={compact ? 5 : 7} backId={backId} />
  </div>
);

const CrossTrickMat: React.FC<{
  trick: readonly PlayedTrickCard[];
  trickWinner: number | null;
  locale: ReturnType<typeof useEconomy>['state']['indexLocale'];
  fourColor: boolean;
}> = ({ trick, trickWinner, locale, fourColor }) => {
  // Compass Grid: North (seat 2) top, West (seat 1) left, East (seat 3) right, South (seat 0) bottom
  const slots: { seat: number; col: number; row: number; label: string }[] = [
    { seat: 2, col: 2, row: 1, label: 'Север' },
    { seat: 1, col: 1, row: 2, label: 'Запад' },
    { seat: 3, col: 3, row: 2, label: 'Восток' },
    { seat: 0, col: 2, row: 3, label: 'Юг' },
  ];

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 80px)',
        gridTemplateRows: 'repeat(3, 82px)',
        alignItems: 'center',
        justifyItems: 'center',
        gap: 4,
      }}
    >
      {slots.map((slot) => {
        const played = trick.find((t) => t.seat === slot.seat);
        const isWinner = trickWinner === slot.seat;
        return (
          <div
            key={slot.seat}
            style={{
              gridColumn: slot.col,
              gridRow: slot.row,
              width: 74,
              height: 102,
              borderRadius: 10,
              border: played ? 'none' : '1px dashed rgba(255, 250, 240, 0.14)',
              background: played ? 'transparent' : 'rgba(0, 0, 0, 0.12)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: played ? 10 + trick.findIndex((t) => t.seat === slot.seat) : 1,
            }}
          >
            {played ? (
              <PlayingCard
                card={played.card}
                faceUp
                layoutScope="compass-trick"
                locale={locale}
                fourColor={fourColor}
                size="sm"
                highlighted={isWinner}
                badge={isWinner ? 'ВЗЯТКА' : undefined}
              />
            ) : (
              <span style={{ fontSize: '0.65rem', color: 'rgba(250,246,238,0.36)' }}>
                {slot.label}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
};

/* ==========================================================================
   Main Exported Dispatcher Component
   ========================================================================== */

export const TrickTakingGames: React.FC<GameTableProps> = ({ gameId, onOpenWallet }) => {
  if (gameId === 'thousand-1000') {
    return <Thousand1000Table onOpenWallet={onOpenWallet} />;
  }
  if (gameId === 'hearts') {
    return <HeartsTable onOpenWallet={onOpenWallet} />;
  }
  return <SpadesTable onOpenWallet={onOpenWallet} />;
};

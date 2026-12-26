/* ==========================================================================
   Exact 5-Card & 7-Card Poker Hand Evaluator
   Supports Texas Hold'em & 5-Card Draw with full Russian titles & tie-breakers
   ========================================================================== */

import { Card, getRankNameRu, SUIT_NAMES_RU } from './cards';

export type PokerCategory =
  | 'high-card'
  | 'pair'
  | 'two-pair'
  | 'three-kind'
  | 'straight'
  | 'flush'
  | 'full-house'
  | 'four-kind'
  | 'straight-flush'
  | 'royal-flush';

export interface EvaluatedHand {
  category: PokerCategory;
  categoryRank: number; // 0..9
  score: number;        // Monotonic numeric score for exact comparison
  titleRu: string;
  bestFiveIds: string[];
}

function rankPluralRu(rank: number): string {
  switch (rank) {
    case 2: return 'Двойки';
    case 3: return 'Тройки';
    case 4: return 'Четвёрки';
    case 5: return 'Пятёрки';
    case 6: return 'Шестёрки';
    case 7: return 'Семёрки';
    case 8: return 'Восьмёрки';
    case 9: return 'Девятки';
    case 10: return 'Десятки';
    case 11: return 'Валеты';
    case 12: return 'Дамы';
    case 13: return 'Короли';
    case 14: return 'Тузы';
    default: return String(rank);
  }
}

function packTiebreakers(categoryRank: number, ranks: number[]): number {
  let val = categoryRank;
  for (let i = 0; i < 5; i++) {
    val = val * 16 + (ranks[i] ?? 0);
  }
  return val;
}

export function evaluateFiveCards(cards: Card[]): EvaluatedHand {
  const sorted = [...cards].sort((a, b) => b.rank - a.rank);
  const ranks = sorted.map((c) => c.rank);
  const suits = sorted.map((c) => c.suit);
  const ids = sorted.map((c) => c.id);

  const isFlush = suits.every((s) => s === suits[0]);

  let isStraight = false;
  let straightHigh = ranks[0];
  const uniqueRanks = Array.from(new Set(ranks));
  if (uniqueRanks.length === 5) {
    if (ranks[0] - ranks[4] === 4) {
      isStraight = true;
      straightHigh = ranks[0];
    } else if (ranks[0] === 14 && ranks[1] === 5 && ranks[2] === 4 && ranks[3] === 3 && ranks[4] === 2) {
      // Wheel straight: A-2-3-4-5
      isStraight = true;
      straightHigh = 5;
    }
  }

  const counts = new Map<number, number>();
  for (const r of ranks) counts.set(r, (counts.get(r) ?? 0) + 1);
  const groups = Array.from(counts.entries()).sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    return b[0] - a[0];
  });

  if (isFlush && isStraight) {
    if (straightHigh === 14) {
      return {
        category: 'royal-flush',
        categoryRank: 9,
        score: packTiebreakers(9, [14, 13, 12, 11, 10]),
        titleRu: `Флеш-Рояль (${SUIT_NAMES_RU[suits[0]].nom})`,
        bestFiveIds: ids,
      };
    }
    return {
      category: 'straight-flush',
      categoryRank: 8,
      score: packTiebreakers(8, [straightHigh]),
      titleRu: `Стрит-Флеш до ${getRankNameRu(straightHigh as Card['rank'])}`,
      bestFiveIds: ids,
    };
  }

  if (groups[0][1] === 4) {
    return {
      category: 'four-kind',
      categoryRank: 7,
      score: packTiebreakers(7, [groups[0][0], groups[1][0]]),
      titleRu: `Каре: ${rankPluralRu(groups[0][0])}`,
      bestFiveIds: ids,
    };
  }

  if (groups[0][1] === 3 && groups[1][1] === 2) {
    return {
      category: 'full-house',
      categoryRank: 6,
      score: packTiebreakers(6, [groups[0][0], groups[1][0]]),
      titleRu: `Фулл-Хаус: ${rankPluralRu(groups[0][0])} и ${rankPluralRu(groups[1][0])}`,
      bestFiveIds: ids,
    };
  }

  if (isFlush) {
    return {
      category: 'flush',
      categoryRank: 5,
      score: packTiebreakers(5, ranks),
      titleRu: `Флеш (${SUIT_NAMES_RU[suits[0]].nom})`,
      bestFiveIds: ids,
    };
  }

  if (isStraight) {
    return {
      category: 'straight',
      categoryRank: 4,
      score: packTiebreakers(4, [straightHigh]),
      titleRu: `Стрит до ${getRankNameRu(straightHigh as Card['rank'])}`,
      bestFiveIds: ids,
    };
  }

  if (groups[0][1] === 3) {
    return {
      category: 'three-kind',
      categoryRank: 3,
      score: packTiebreakers(3, [groups[0][0], groups[1][0], groups[2][0]]),
      titleRu: `Сет: три ${rankPluralRu(groups[0][0])}`,
      bestFiveIds: ids,
    };
  }

  if (groups[0][1] === 2 && groups[1][1] === 2) {
    return {
      category: 'two-pair',
      categoryRank: 2,
      score: packTiebreakers(2, [groups[0][0], groups[1][0], groups[2][0]]),
      titleRu: `Две пары: ${rankPluralRu(groups[0][0])} и ${rankPluralRu(groups[1][0])}`,
      bestFiveIds: ids,
    };
  }

  if (groups[0][1] === 2) {
    return {
      category: 'pair',
      categoryRank: 1,
      score: packTiebreakers(1, [groups[0][0], groups[1][0], groups[2][0], groups[3][0]]),
      titleRu: `Пара: ${rankPluralRu(groups[0][0])}`,
      bestFiveIds: ids,
    };
  }

  return {
    category: 'high-card',
    categoryRank: 0,
    score: packTiebreakers(0, ranks),
    titleRu: `Старшая карта: ${getRankNameRu(ranks[0] as Card['rank'])}`,
    bestFiveIds: ids,
  };
}

/**
 * Evaluates best 5-card poker hand out of 5 to 7 cards (C(7,5) = 21 combinations).
 */
export function evaluatePokerHand(cards: Card[]): EvaluatedHand {
  if (cards.length <= 5) {
    return evaluateFiveCards(cards);
  }
  let best: EvaluatedHand | null = null;
  const n = cards.length;
  for (let a = 0; a < n - 4; a++) {
    for (let b = a + 1; b < n - 3; b++) {
      for (let c = b + 1; c < n - 2; c++) {
        for (let d = c + 1; d < n - 1; d++) {
          for (let e = d + 1; e < n; e++) {
            const candidate = evaluateFiveCards([cards[a], cards[b], cards[c], cards[d], cards[e]]);
            if (!best || candidate.score > best.score) {
              best = candidate;
            }
          }
        }
      }
    }
  }
  return best!;
}

/* ==========================================================================
   Core Playing Card Domain, Decks, Suits, Ranks & Atelier Customizations
   ========================================================================== */

export type Suit = 'spades' | 'hearts' | 'diamonds' | 'clubs';
export type Rank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15;
// 11 = Валет (Jack), 12 = Дама (Queen), 13 = Король (King), 14 = Туз (Ace), 15 = Джокер (Joker)

export type IndexLocale = 'ru' | 'intl';

export interface Card {
  id: string;
  suit: Suit;
  rank: Rank;
  faceUp?: boolean;
  jokerColor?: 'red' | 'black';
}

export const SUITS: Suit[] = ['spades', 'hearts', 'diamonds', 'clubs'];

export const SUIT_NAMES_RU: Record<Suit, { nom: string; gen: string; adj: string }> = {
  spades: { nom: 'Пики', gen: 'Пик', adj: 'Пиковый' },
  hearts: { nom: 'Черви', gen: 'Червей', adj: 'Червовый' },
  diamonds: { nom: 'Бубны', gen: 'Бубен', adj: 'Бубновый' },
  clubs: { nom: 'Трефы', gen: 'Треф', adj: 'Трефовый' },
};

export function isRedSuit(suit: Suit): boolean {
  return suit === 'hearts' || suit === 'diamonds';
}

export function getSuitInkVar(suit: Suit, fourColorDeck = false): string {
  if (suit === 'spades') return 'var(--ink-spade)';
  if (suit === 'hearts') return 'var(--ink-heart)';
  if (suit === 'diamonds') return fourColorDeck ? 'var(--ink-diamond-4c)' : 'var(--ink-diamond)';
  return fourColorDeck ? 'var(--ink-club-4c)' : 'var(--ink-club)';
}

export function getSuitHex(suit: Suit, fourColorDeck = false): string {
  if (suit === 'spades') return '#16171A';
  if (suit === 'hearts') return '#C8232C';
  if (suit === 'diamonds') return fourColorDeck ? '#1C549C' : '#C8232C';
  return fourColorDeck ? '#156943' : '#16171A';
}

export function formatRankIndex(rank: Rank, locale: IndexLocale = 'ru'): string {
  if (rank <= 10) return String(rank);
  if (locale === 'ru') {
    if (rank === 11) return 'В';
    if (rank === 12) return 'Д';
    if (rank === 13) return 'К';
    if (rank === 14) return 'Т';
    return 'ДЖ';
  }
  if (rank === 11) return 'J';
  if (rank === 12) return 'Q';
  if (rank === 13) return 'K';
  if (rank === 14) return 'A';
  return 'JKR';
}

export function getRankNameRu(rank: Rank): string {
  switch (rank) {
    case 2: return 'Двойка';
    case 3: return 'Тройка';
    case 4: return 'Четвёрка';
    case 5: return 'Пятёрка';
    case 6: return 'Шестёрка';
    case 7: return 'Семёрка';
    case 8: return 'Восьмёрка';
    case 9: return 'Девятка';
    case 10: return 'Десятка';
    case 11: return 'Валет';
    case 12: return 'Дама';
    case 13: return 'Король';
    case 14: return 'Туз';
    case 15: return 'Джокер';
  }
}

export function getCardFullNameRu(card: Card): string {
  if (card.rank === 15) {
    return card.jokerColor === 'red' ? 'Красный Джокер' : 'Чёрный Джокер';
  }
  return `${getRankNameRu(card.rank)} ${SUIT_NAMES_RU[card.suit].gen}`;
}

export type DeckPreset = '36' | '52' | '24' | '54';

export function createDeck(preset: DeckPreset = '52', deckCopyIndex = 0): Card[] {
  const minRank: Rank = preset === '24' ? 9 : preset === '36' ? 6 : 2;
  const cards: Card[] = [];

  for (const suit of SUITS) {
    for (let r = minRank; r <= 14; r++) {
      const rank = r as Rank;
      cards.push({
        id: `${suit}-${rank}-${deckCopyIndex}`,
        suit,
        rank,
        faceUp: true,
      });
    }
  }

  if (preset === '54') {
    cards.push({ id: `joker-red-${deckCopyIndex}`, suit: 'hearts', rank: 15, faceUp: true, jokerColor: 'red' });
    cards.push({ id: `joker-black-${deckCopyIndex}`, suit: 'spades', rank: 15, faceUp: true, jokerColor: 'black' });
  }

  return cards;
}

export function createShoe(numDecks = 4, preset: DeckPreset = '52'): Card[] {
  const all: Card[] = [];
  for (let i = 0; i < numDecks; i++) {
    all.push(...createDeck(preset, i));
  }
  return shuffleCards(all);
}

export function shuffleCards<T>(items: readonly T[]): T[] {
  const arr = [...items];
  const rand = new Uint32Array(arr.length);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(rand);
  } else {
    for (let i = 0; i < arr.length; i++) rand[i] = Math.floor(Math.random() * 0xffffffff);
  }
  for (let i = arr.length - 1; i > 0; i--) {
    const j = rand[i] % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/* ==========================================================================
   Card Back (Рубашка) & Table Felt Catalog for the Boutique & Atelier
   ========================================================================== */

export type CardBackId =
  | 'imperial-crimson'
  | 'russian-satin'
  | 'venetian-cobalt'
  | 'monte-carlo-emerald'
  | 'cupertino-silver'
  | 'obsidian-gold'
  | 'kyoto-vermilion'
  | 'royal-bordeaux';

export interface CardBackSpec {
  id: CardBackId;
  name: string;
  subtitle: string;
  primary: string;
  secondary: string;
  foil: string;
  priceChips: number;
}

export const CARD_BACKS: CardBackSpec[] = [
  {
    id: 'imperial-crimson',
    name: 'Императорский Гильош',
    subtitle: 'Классическая карминная розетка и золотая филигрань',
    primary: '#9E1B24',
    secondary: '#6B0F16',
    foil: '#E6C987',
    priceChips: 0,
  },
  {
    id: 'russian-satin',
    name: 'Русская Атласная',
    subtitle: 'Традиционный ковровый орнамент XIX века',
    primary: '#1E3F7A',
    secondary: '#C8232C',
    foil: '#F0DFB4',
    priceChips: 0,
  },
  {
    id: 'venetian-cobalt',
    name: 'Венецианский Кобальт',
    subtitle: 'Глубокий сапфир и геометрическая решётка дожей',
    primary: '#163868',
    secondary: '#0C2140',
    foil: '#DFC792',
    priceChips: 450,
  },
  {
    id: 'monte-carlo-emerald',
    name: 'Монте-Карло',
    subtitle: 'Изумрудный дамаск приватных европейских залов',
    primary: '#134B36',
    secondary: '#0A2B1E',
    foil: '#D9B66C',
    priceChips: 600,
  },
  {
    id: 'cupertino-silver',
    name: 'Cupertino Titanium',
    subtitle: 'Анодированный титан и прецизионная микро-сетка',
    primary: '#E6E4DF',
    secondary: '#CFCBC2',
    foil: '#2B2D30',
    priceChips: 900,
  },
  {
    id: 'obsidian-gold',
    name: 'Обсидиан и Сусальное Золото',
    subtitle: 'Матовый графит с астролябией 24 карата',
    primary: '#17181B',
    secondary: '#0D0E10',
    foil: '#D8B162',
    priceChips: 1500,
  },
  {
    id: 'kyoto-vermilion',
    name: 'Киото Киноварь',
    subtitle: 'Гравюра волн сэйгайха и лаковая киноварь',
    primary: '#B8332A',
    secondary: '#221C1B',
    foil: '#ECD29B',
    priceChips: 2200,
  },
  {
    id: 'royal-bordeaux',
    name: 'Королевский Бархат',
    subtitle: 'Выдержанный бордо и гербовая лилия клуба Carta',
    primary: '#4E1422',
    secondary: '#2B0911',
    foil: '#E4C27A',
    priceChips: 3500,
  },
];

export type TableFeltId = 'emerald' | 'bordeaux' | 'navy' | 'obsidian';

export interface TableFeltSpec {
  id: TableFeltId;
  name: string;
  subtitle: string;
  swatch: string;
  priceChips: number;
}

export const TABLE_FELTS: TableFeltSpec[] = [
  { id: 'emerald', name: 'Классическое Зелёное Сукно', subtitle: 'Английская шерсть турнирного стола', swatch: '#154230', priceChips: 0 },
  { id: 'bordeaux', name: 'Бордо Гранд-Салона', subtitle: 'Вечерний бархат парижского клуба', swatch: '#4A1720', priceChips: 500 },
  { id: 'navy', name: 'Полуночный Сапфир', subtitle: 'Холодное сукно для покерных серий', swatch: '#15304B', priceChips: 800 },
  { id: 'obsidian', name: 'Графитовый Оникс', subtitle: 'Приватный зал высоких лимитов', swatch: '#1E2224', priceChips: 1400 },
];

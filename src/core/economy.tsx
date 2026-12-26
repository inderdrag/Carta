import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { CardBackId, CARD_BACKS, IndexLocale, TableFeltId, TABLE_FELTS } from './cards';
import { AmbientMode, foley } from './audio';

export type AccountMode = 'virtual' | 'real_rub' | 'real_usd';
export type ThemeMode = 'baize' | 'ivory' | 'obsidian';

export interface LedgerEntry {
  id: string;
  timestamp: number;
  title: string;
  subtitle: string;
  amount: number;
  account: AccountMode;
}

/* ==========================================================================
   Stakes Leagues, Prestige Economic Assets, Contracts & Knockout Cup
   ========================================================================== */

export interface StakesLeague {
  id: string;
  level: number;
  name: string;
  hallTitle: string;
  hallFelt: TableFeltId;
  minPlayerLevel: number;
  minRubBankroll: number;
  rakeRate: number;      // House commission on gross profit
  winBonusRate: number;  // League prestige multiplier bonus on profit
  stakesRub: number[];
  stakesUsd: number[];
  stakesChips: number[];
}

export const STAKES_LEAGUES: StakesLeague[] = [
  {
    id: 'yard',
    level: 1,
    name: 'Лига I • Городской стол',
    hallTitle: 'Изумрудное сукно',
    hallFelt: 'emerald',
    minPlayerLevel: 1,
    minRubBankroll: 0,
    rakeRate: 0.02,
    winBonusRate: 0,
    stakesRub: [50, 100, 250, 500],
    stakesUsd: [1, 2, 5, 10],
    stakesChips: [25, 50, 100, 250],
  },
  {
    id: 'club',
    level: 2,
    name: 'Лига II • Салон «Эрмитаж»',
    hallTitle: 'Имперский бархат и латунь',
    hallFelt: 'bordeaux',
    minPlayerLevel: 2,
    minRubBankroll: 2500,
    rakeRate: 0.03,
    winBonusRate: 0.05,
    stakesRub: [500, 1000, 2500, 5000],
    stakesUsd: [5, 15, 30, 60],
    stakesChips: [250, 500, 1000, 2000],
  },
  {
    id: 'grand',
    level: 3,
    name: 'Лига III • Монте-Карло',
    hallTitle: 'Королевский сапфир и красное дерево',
    hallFelt: 'navy',
    minPlayerLevel: 4,
    minRubBankroll: 10000,
    rakeRate: 0.035,
    winBonusRate: 0.12,
    stakesRub: [2500, 5000, 10000, 25000],
    stakesUsd: [25, 50, 100, 250],
    stakesChips: [1000, 2500, 5000, 10000],
  },
  {
    id: 'montecarlo',
    level: 4,
    name: 'Лига IV • Закрытый Приват',
    hallTitle: 'Обсидиан и сусальное золото',
    hallFelt: 'obsidian',
    minPlayerLevel: 7,
    minRubBankroll: 40000,
    rakeRate: 0.04,
    winBonusRate: 0.2,
    stakesRub: [15000, 35000, 75000, 150000],
    stakesUsd: [150, 350, 750, 1500],
    stakesChips: [5000, 12000, 25000, 50000],
  },
];

export type ClubAssetId = 'dealer-token' | 'salon-signet' | 'treasurer-patent' | 'vip-key';

export interface ClubAssetSpec {
  id: ClubAssetId;
  name: string;
  effectLabel: string;
  priceRub: number;
}

export const CLUB_ASSETS: ClubAssetSpec[] = [
  {
    id: 'dealer-token',
    name: 'Серебряный жетон крупье',
    effectLabel: 'Снижает комиссию стола на 1.5% во всех лигах',
    priceRub: 3500,
  },
  {
    id: 'salon-signet',
    name: 'Золотой перстень Дома',
    effectLabel: '+8% к чистой прибыли при каждой победе',
    priceRub: 11000,
  },
  {
    id: 'treasurer-patent',
    name: 'Патент Казначея',
    effectLabel: '+5% к возврату кэшбэка и ×1.5 к дивидендам долей',
    priceRub: 24000,
  },
  {
    id: 'vip-key',
    name: 'Ключ Приватного Зала',
    effectLabel: 'Открывает все VIP-лиги без ограничения по уровню и +20% к контрактам',
    priceRub: 55000,
  },
];

export interface ClubContract {
  id: string;
  title: string;
  kind: 'wins' | 'hands' | 'streak' | 'high_stake';
  target: number;
  progress: number;
  rewardRub: number;
  rewardChips: number;
  rewardXp: number;
  claimed: boolean;
}

export interface CupRunState {
  active: boolean;
  buyIn: number;
  account: AccountMode;
  wins: number;     // Target: 3 wins
  losses: number;   // Max 1 loss allowed (2nd loss eliminates)
}

export interface SitGoMatch {
  p1: string;
  p2: string;
  winner: string | null;
}

export interface SitGoTournamentState {
  active: boolean;
  buyInRub: number;
  prizePoolRub: number;
  stage: 'idle' | 'qf' | 'sf' | 'final' | 'champion' | 'eliminated';
  qf: [SitGoMatch, SitGoMatch, SitGoMatch, SitGoMatch];
  sf: [SitGoMatch, SitGoMatch];
  finalMatch: SitGoMatch;
  lastSummary: string | null;
}

export interface DailyAuctionState {
  itemTitle: string;
  backId: CardBackId;
  currentBidRub: number;
  userBidsCount: number;
  won: boolean;
}

export interface ClubDailyEvent {
  id: string;
  title: string;
  badge: string;
  accent: string;
}

export const CLUB_DAILY_EVENTS: ClubDailyEvent[] = [
  { id: 'highroller-div', title: 'Хайроллер-вечер: дивиденды по долям ×2', badge: '×2 Доли', accent: '#C89F53' },
  { id: 'fx-surge', title: 'Курс USD/RUB: волатильность +4.2% за сессию', badge: '+4.2%', accent: '#2E7D5B' },
  { id: 'hermitage-open', title: 'Открыт доступ: Салон «Эрмитаж» (бонус +5%)', badge: 'Лига II', accent: '#C89F53' },
];

function createIdleSitGo(buyInRub = 2500): SitGoTournamentState {
  return {
    active: false,
    buyInRub,
    prizePoolRub: Math.round(buyInRub * 7.2),
    stage: 'idle',
    qf: [
      { p1: 'Вы', p2: 'Граф Орлов', winner: null },
      { p1: 'Княгиня Вера', p2: 'Виктор', winner: null },
      { p1: 'Елена', p2: 'Марк', winner: null },
      { p1: 'Барон', p2: 'София', winner: null },
    ],
    sf: [
      { p1: 'Победитель QF1', p2: 'Победитель QF2', winner: null },
      { p1: 'Победитель QF3', p2: 'Победитель QF4', winner: null },
    ],
    finalMatch: { p1: 'Финалист 1', p2: 'Финалист 2', winner: null },
    lastSummary: null,
  };
}

export interface EconomyState {
  accountMode: AccountMode;
  selectedLeagueId: string;
  chips: number;       // Virtual Chips (◈)
  rub: number;         // Career Rubles (₽)
  usd: number;         // Career Dollars ($)
  vaultChips: number;
  vaultRub: number;
  autoVaultEnabled: boolean;
  lastVaultYieldDate: string | null;
  rakebackChips: number;
  rakebackRub: number;
  debtRub: number;             // Active Club Credit debt
  dailyDepositUsedRub: number; // Daily card top-up cap tracker
  dailyDepositDate: string;
  usdRate: number;             // Dynamic USD/RUB market rate
  usdRateHistory: number[];
  houseShares: number;         // Owned dividend-yielding shares of Carta House
  unclaimedDividendsRub: number;
  ownedAssets: ClubAssetId[];
  contracts: ClubContract[];
  cupRun: CupRunState;
  sitGo: SitGoTournamentState;
  dailyAuction: DailyAuctionState;
  cupsWon: number;
  xp: number;
  handsPlayed: number;
  handsWon: number;
  streak: number;
  bestStreak: number;
  totalNetProfitRub: number;
  lastDailyClaimDate: string | null;
  ownedBacks: CardBackId[];
  equippedBack: CardBackId;
  ownedFelts: TableFeltId[];
  equippedFelt: TableFeltId;
  indexLocale: IndexLocale;
  fourColorDeck: boolean;
  theme: ThemeMode;
  soundEnabled: boolean;
  ambientMode: AmbientMode;
  ambientVolume: number;
  ledger: LedgerEntry[];
}

const STORAGE_KEY = 'carta_royal_economy_v2';
const DAILY_CARD_LIMIT_RUB = 10000;

function generateFreshContracts(seedOffset = 0): ClubContract[] {
  const pool: Omit<ClubContract, 'id' | 'progress' | 'claimed'>[] = [
    { title: 'Выиграть 2 раздачи за любым столом', kind: 'wins', target: 2, rewardRub: 900, rewardChips: 350, rewardXp: 140 },
    { title: 'Сыграть 4 партии в Карточном Доме', kind: 'hands', target: 4, rewardRub: 750, rewardChips: 300, rewardXp: 110 },
    { title: 'Оформить серию из 2 побед подряд', kind: 'streak', target: 2, rewardRub: 1500, rewardChips: 500, rewardXp: 200 },
    { title: 'Победить со ставкой от 500 (₽ или ◈)', kind: 'high_stake', target: 1, rewardRub: 1800, rewardChips: 600, rewardXp: 220 },
    { title: 'Одержать 4 победы в любых залах', kind: 'wins', target: 4, rewardRub: 2400, rewardChips: 800, rewardXp: 280 },
    { title: 'Серия мастерства: 3 победы подряд', kind: 'streak', target: 3, rewardRub: 3200, rewardChips: 1100, rewardXp: 360 },
  ];
  const picked: ClubContract[] = [];
  for (let i = 0; i < 3; i++) {
    const template = pool[(seedOffset + i * 2) % pool.length];
    picked.push({
      ...template,
      id: `c-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 5)}`,
      progress: 0,
      claimed: false,
    });
  }
  return picked;
}

const INITIAL_STATE: EconomyState = {
  accountMode: 'real_rub',
  selectedLeagueId: 'yard',
  chips: 2500,
  rub: 5000,
  usd: 50,
  vaultChips: 500,
  vaultRub: 2500,
  autoVaultEnabled: true,
  lastVaultYieldDate: null,
  rakebackChips: 0,
  rakebackRub: 0,
  debtRub: 0,
  dailyDepositUsedRub: 0,
  dailyDepositDate: new Date().toISOString().slice(0, 10),
  usdRate: 92.4,
  usdRateHistory: [91.2, 91.8, 92.1, 91.9, 92.4],
  houseShares: 0,
  unclaimedDividendsRub: 0,
  ownedAssets: [],
  contracts: generateFreshContracts(0),
  cupRun: { active: false, buyIn: 500, account: 'real_rub', wins: 0, losses: 0 },
  sitGo: createIdleSitGo(2500),
  dailyAuction: {
    itemTitle: 'Имперский Гильош • 1 из 10',
    backId: 'obsidian-gold',
    currentBidRub: 4500,
    userBidsCount: 0,
    won: false,
  },
  cupsWon: 0,
  xp: 120,
  handsPlayed: 0,
  handsWon: 0,
  streak: 0,
  bestStreak: 0,
  totalNetProfitRub: 0,
  lastDailyClaimDate: null,
  ownedBacks: ['imperial-crimson', 'russian-satin'],
  equippedBack: 'imperial-crimson',
  ownedFelts: ['emerald'],
  equippedFelt: 'emerald',
  indexLocale: 'intl',
  fourColorDeck: false,
  theme: 'baize',
  soundEnabled: true,
  ambientMode: 'off',
  ambientVolume: 0.3,
  ledger: [
    {
      id: 'init-1',
      timestamp: Date.now() - 1800 * 1000,
      title: 'Стартовый банкролл игрока',
      subtitle: 'Вступительный капитал Карточного Дома',
      amount: 5000,
      account: 'real_rub',
    },
    {
      id: 'init-2',
      timestamp: Date.now() - 1700 * 1000,
      title: 'Тренировочный стек фишек',
      subtitle: 'Клубный баланс ◈',
      amount: 2500,
      account: 'virtual',
    },
  ],
};

export interface VipTier {
  name: string;
  minXp: number;
  rakebackRate: number;
  accent: string;
}

export const VIP_TIERS: VipTier[] = [
  { name: 'Гость Салона', minXp: 0, rakebackRate: 0.05, accent: '#DFD8C8' },
  { name: 'Член Клуба', minXp: 900, rakebackRate: 0.07, accent: '#C8CFD8' },
  { name: 'Мастер Стола', minXp: 3200, rakebackRate: 0.1, accent: '#D8B162' },
  { name: 'Патрон Империал', minXp: 9500, rakebackRate: 0.14, accent: '#E8C67A' },
];

export function getPlayerLevel(xp: number): { level: number; currentXp: number; nextLevelXp: number } {
  // Smooth RPG curve: Level 1 at 0, Level 2 at 300, Level 3 at 750, Level 4 at 1350...
  let level = 1;
  let threshold = 300;
  let rem = xp;
  while (rem >= threshold && level < 25) {
    rem -= threshold;
    level++;
    threshold = Math.round(threshold * 1.32);
  }
  return { level, currentXp: rem, nextLevelXp: threshold };
}

export function getVipTier(xp: number): VipTier {
  let current = VIP_TIERS[0];
  for (const t of VIP_TIERS) {
    if (xp >= t.minXp) current = t;
  }
  return current;
}

export function formatMoney(amount: number, mode: AccountMode): string {
  const rounded = mode === 'real_usd' ? Math.round(amount * 100) / 100 : Math.round(amount);
  const formatted = rounded.toLocaleString('ru-RU', {
    minimumFractionDigits: mode === 'real_usd' && rounded % 1 !== 0 ? 2 : 0,
    maximumFractionDigits: 2,
  });
  if (mode === 'virtual') return `${formatted} ◈`;
  if (mode === 'real_rub') return `${formatted} ₽`;
  return `$${formatted}`;
}

export function getCurrencySymbol(mode: AccountMode): string {
  if (mode === 'virtual') return '◈';
  if (mode === 'real_rub') return '₽';
  return '$';
}

interface EconomyContextValue {
  state: EconomyState;
  activeBalance: number;
  vipTier: VipTier;
  playerLevel: { level: number; currentXp: number; nextLevelXp: number };
  activeLeague: StakesLeague;
  leagueStakes: number[];
  creditLimitRub: number;
  remainingDailyCardRub: number;
  sharePriceRub: number;
  setAccountMode: (mode: AccountMode) => void;
  setSelectedLeague: (leagueId: string) => { ok: boolean; reason?: string };
  setTheme: (theme: ThemeMode) => void;
  setIndexLocale: (locale: IndexLocale) => void;
  setFourColorDeck: (enabled: boolean) => void;
  toggleSound: () => void;
  setAmbientMode: (mode: AmbientMode) => void;
  setAmbientVolume: (vol: number) => void;
  toggleAutoVault: () => void;
  claimVaultDailyYield: () => { ok: boolean; amount?: number; reason?: string };
  placeAuctionBid: () => { ok: boolean; won?: boolean; message: string };
  enterSitGo: (buyInRub: number) => { ok: boolean; reason?: string };
  playSitGoMatch: (playerWon: boolean, summary: string) => void;
  resetSitGo: () => void;
  canAfford: (amount: number, mode?: AccountMode) => boolean;
  placeWager: (amount: number, gameTitle: string, mode?: AccountMode) => boolean;
  settlePayout: (payout: number, wager: number, gameTitle: string, outcomeLabel: string, mode?: AccountMode) => void;
  applyNetDelta: (delta: number, gameTitle: string, subtitle: string, mode?: AccountMode) => void;
  depositReal: (amount: number, currency: 'RUB' | 'USD') => { ok: boolean; reason?: string };
  withdrawReal: (amount: number, currency: 'RUB' | 'USD') => boolean;
  takeCredit: (amountRub: number) => { ok: boolean; reason?: string };
  repayCredit: (amountRub: number) => boolean;
  buyHouseShare: () => { ok: boolean; reason?: string };
  claimDividends: () => void;
  buyClubAsset: (assetId: ClubAssetId) => { ok: boolean; reason?: string };
  claimContract: (contractId: string) => void;
  startCupRun: (buyIn: number) => { ok: boolean; reason?: string };
  claimRecoveryGrant: () => { ok: boolean; reason?: string };
  exchangeCurrency: (from: AccountMode, to: AccountMode, amountFrom: number) => boolean;
  moveVault: (direction: 'to_vault' | 'from_vault', account: 'virtual' | 'real_rub', amount: number) => boolean;
  claimRakeback: () => void;
  claimDailyGrant: () => boolean;
  buyOrEquipBack: (backId: CardBackId) => { ok: boolean; reason?: string };
  buyOrEquipFelt: (feltId: TableFeltId) => { ok: boolean; reason?: string };
}

const EconomyContext = createContext<EconomyContextValue | null>(null);

export const EconomyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<EconomyState>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<EconomyState>;
        return {
          ...INITIAL_STATE,
          ...parsed,
          contracts: parsed.contracts?.length ? parsed.contracts : INITIAL_STATE.contracts,
          cupRun: parsed.cupRun ?? INITIAL_STATE.cupRun,
          sitGo: parsed.sitGo ?? INITIAL_STATE.sitGo,
          dailyAuction: parsed.dailyAuction ?? INITIAL_STATE.dailyAuction,
          usdRateHistory: parsed.usdRateHistory?.length ? parsed.usdRateHistory : INITIAL_STATE.usdRateHistory,
          ownedAssets: parsed.ownedAssets ?? [],
        };
      }
    } catch {
      // ignore corrupted storage
    }
    return INITIAL_STATE;
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }, [state]);

  useEffect(() => {
    foley.syncEnabled(state.soundEnabled);
  }, [state.soundEnabled]);

  useEffect(() => {
    foley.setAmbient(state.ambientMode, state.ambientVolume);
  }, [state.ambientMode, state.ambientVolume]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', state.theme);
    document.documentElement.setAttribute('data-felt', state.equippedFelt);
    document.documentElement.setAttribute('data-league', state.selectedLeagueId);
  }, [state.theme, state.equippedFelt, state.selectedLeagueId]);

  const vipTier = useMemo(() => getVipTier(state.xp), [state.xp]);
  const playerLevel = useMemo(() => getPlayerLevel(state.xp), [state.xp]);

  const activeLeague = useMemo(
    () => STAKES_LEAGUES.find((l) => l.id === state.selectedLeagueId) ?? STAKES_LEAGUES[0],
    [state.selectedLeagueId]
  );

  const leagueStakes = useMemo(() => {
    if (state.accountMode === 'real_usd') return activeLeague.stakesUsd;
    if (state.accountMode === 'virtual') return activeLeague.stakesChips;
    return activeLeague.stakesRub;
  }, [activeLeague, state.accountMode]);

  const creditLimitRub = playerLevel.level * 5000;
  const sharePriceRub = Math.round(2500 + state.houseShares * 650);

  const today = new Date().toISOString().slice(0, 10);
  const usedToday = state.dailyDepositDate === today ? state.dailyDepositUsedRub : 0;
  const remainingDailyCardRub = Math.max(0, DAILY_CARD_LIMIT_RUB - usedToday);

  const getBalanceFor = (s: EconomyState, mode: AccountMode): number => {
    if (mode === 'virtual') return s.chips;
    if (mode === 'real_rub') return s.rub;
    return s.usd;
  };

  const activeBalance = getBalanceFor(state, state.accountMode);

  const addLedger = (
    ledger: LedgerEntry[],
    title: string,
    subtitle: string,
    amount: number,
    account: AccountMode
  ): LedgerEntry[] => {
    if (amount === 0) return ledger;
    const entry: LedgerEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: Date.now(),
      title,
      subtitle,
      amount,
      account,
    };
    return [entry, ...ledger].slice(0, 60);
  };

  const setAccountMode = (accountMode: AccountMode) => {
    foley.tap();
    setState((s) => ({ ...s, accountMode }));
  };

  const setSelectedLeague = (leagueId: string): { ok: boolean; reason?: string } => {
    const target = STAKES_LEAGUES.find((l) => l.id === leagueId);
    if (!target) return { ok: false };
    const hasVipKey = state.ownedAssets.includes('vip-key');
    if (!hasVipKey && playerLevel.level < target.minPlayerLevel && state.rub < target.minRubBankroll) {
      return {
        ok: false,
        reason: `Требуется Уровень ${target.minPlayerLevel} или банкролл ${target.minRubBankroll.toLocaleString('ru-RU')} ₽`,
      };
    }
    foley.chipStackClink(2);
    setState((s) => ({
      ...s,
      selectedLeagueId: leagueId,
      equippedFelt: target.hallFelt,
      ownedFelts: s.ownedFelts.includes(target.hallFelt) ? s.ownedFelts : [...s.ownedFelts, target.hallFelt],
    }));
    return { ok: true };
  };

  const setTheme = (theme: ThemeMode) => {
    foley.tap();
    setState((s) => ({ ...s, theme }));
  };

  const setIndexLocale = (indexLocale: IndexLocale) => {
    foley.tap();
    setState((s) => ({ ...s, indexLocale }));
  };

  const setFourColorDeck = (fourColorDeck: boolean) => {
    foley.tap();
    setState((s) => ({ ...s, fourColorDeck }));
  };

  const toggleSound = () => {
    setState((s) => {
      const next = !s.soundEnabled;
      foley.syncEnabled(next);
      if (next) foley.tap();
      return { ...s, soundEnabled: next };
    });
  };

  const setAmbientMode = (ambientMode: AmbientMode) => {
    foley.tap();
    setState((s) => ({ ...s, ambientMode, soundEnabled: ambientMode !== 'off' ? true : s.soundEnabled }));
  };

  const setAmbientVolume = (ambientVolume: number) => {
    setState((s) => ({ ...s, ambientVolume: Math.max(0.05, Math.min(1, ambientVolume)) }));
  };

  const toggleAutoVault = () => {
    foley.vaultLock();
    setState((s) => ({ ...s, autoVaultEnabled: !s.autoVaultEnabled }));
  };

  const claimVaultDailyYield = (): { ok: boolean; amount?: number; reason?: string } => {
    const cur = new Date().toISOString().slice(0, 10);
    if (state.lastVaultYieldDate === cur) {
      return { ok: false, reason: 'Процент +1.5% за сегодня уже начислен' };
    }
    if (state.vaultRub < 100) {
      return { ok: false, reason: 'Положите в сейф от 100 ₽ для начисления процентов' };
    }
    const yieldRub = Math.max(15, Math.round(state.vaultRub * 0.015));
    foley.winChime();
    setState((s) => ({
      ...s,
      vaultRub: s.vaultRub + yieldRub,
      lastVaultYieldDate: cur,
      ledger: addLedger(s.ledger, 'Процент по Сейфу (+1.5%)', 'Ежедневная капитализация', yieldRub, 'real_rub'),
    }));
    return { ok: true, amount: yieldRub };
  };

  const placeAuctionBid = (): { ok: boolean; won?: boolean; message: string } => {
    if (state.dailyAuction.won) {
      return { ok: false, message: 'Лот дня уже выкуплен в вашу коллекцию' };
    }
    const nextBid = state.dailyAuction.currentBidRub + 500;
    if (state.rub < nextBid) {
      return { ok: false, message: `Недостаточно средств для ставки ${nextBid.toLocaleString('ru-RU')} ₽` };
    }
    const willWin = state.dailyAuction.userBidsCount >= 1;
    foley.chipStackClink(3);
    if (willWin) {
      foley.winChime();
      setState((s) => ({
        ...s,
        rub: s.rub - nextBid,
        xp: s.xp + 420,
        ownedBacks: s.ownedBacks.includes(s.dailyAuction.backId)
          ? s.ownedBacks
          : [...s.ownedBacks, s.dailyAuction.backId],
        equippedBack: s.dailyAuction.backId,
        dailyAuction: {
          ...s.dailyAuction,
          currentBidRub: nextBid,
          userBidsCount: s.dailyAuction.userBidsCount + 1,
          won: true,
        },
        ledger: addLedger(s.ledger, 'Выигран аукцион дня', s.dailyAuction.itemTitle, -nextBid, 'real_rub'),
      }));
      return { ok: true, won: true, message: `Молот ударил! Рубашка «${state.dailyAuction.itemTitle}» ваша.` };
    } else {
      // Rival counter-bids cleanly so auction feels alive
      setState((s) => ({
        ...s,
        dailyAuction: {
          ...s.dailyAuction,
          currentBidRub: nextBid + 500,
          userBidsCount: s.dailyAuction.userBidsCount + 1,
        },
      }));
      return {
        ok: true,
        won: false,
        message: `Ставка принята, но Барон перебил на ${(nextBid + 500).toLocaleString('ru-RU')} ₽! Сделайте финальный шаг.`,
      };
    }
  };

  const enterSitGo = (buyInRub: number): { ok: boolean; reason?: string } => {
    if (state.sitGo.active) return { ok: false, reason: 'Турнир уже идёт' };
    if (state.rub < buyInRub) {
      return { ok: false, reason: `Требуется бай-ин ${buyInRub.toLocaleString('ru-RU')} ₽` };
    }
    foley.chipStackClink(4);
    const fresh = createIdleSitGo(buyInRub);
    fresh.active = true;
    fresh.stage = 'qf';
    setState((s) => ({
      ...s,
      rub: s.rub - buyInRub,
      sitGo: fresh,
      ledger: addLedger(s.ledger, 'Вход в Кубок Sit & Go (8 игроков)', `Призовой фонд ${fresh.prizePoolRub.toLocaleString('ru-RU')} ₽`, -buyInRub, 'real_rub'),
    }));
    return { ok: true };
  };

  const playSitGoMatch = (playerWon: boolean, summary: string) => {
    setState((s) => {
      const sg = s.sitGo;
      if (!sg.active) return s;

      const pickAi = (a: string, b: string) => (Math.random() < 0.52 ? a : b);

      if (sg.stage === 'qf') {
        const qf: [SitGoMatch, SitGoMatch, SitGoMatch, SitGoMatch] = [
          { ...sg.qf[0], winner: playerWon ? 'Вы' : sg.qf[0].p2 },
          { ...sg.qf[1], winner: pickAi(sg.qf[1].p1, sg.qf[1].p2) },
          { ...sg.qf[2], winner: pickAi(sg.qf[2].p1, sg.qf[2].p2) },
          { ...sg.qf[3], winner: pickAi(sg.qf[3].p1, sg.qf[3].p2) },
        ];
        const sf: [SitGoMatch, SitGoMatch] = [
          { p1: qf[0].winner!, p2: qf[1].winner!, winner: null },
          { p1: qf[2].winner!, p2: qf[3].winner!, winner: null },
        ];
        return {
          ...s,
          xp: s.xp + (playerWon ? 160 : 50),
          sitGo: {
            ...sg,
            qf,
            sf,
            active: playerWon,
            stage: playerWon ? 'sf' : 'eliminated',
            lastSummary: summary,
          },
        };
      }

      if (sg.stage === 'sf') {
        const sf: [SitGoMatch, SitGoMatch] = [
          { ...sg.sf[0], winner: playerWon ? 'Вы' : sg.sf[0].p2 },
          { ...sg.sf[1], winner: pickAi(sg.sf[1].p1, sg.sf[1].p2) },
        ];
        const finalMatch: SitGoMatch = { p1: sf[0].winner!, p2: sf[1].winner!, winner: null };
        const bronzePrize = playerWon ? 0 : Math.round(sg.buyInRub * 0.5);
        return {
          ...s,
          rub: s.rub + bronzePrize,
          xp: s.xp + (playerWon ? 240 : 90),
          sitGo: {
            ...sg,
            sf,
            finalMatch,
            active: playerWon,
            stage: playerWon ? 'final' : 'eliminated',
            lastSummary: summary,
          },
          ledger:
            bronzePrize > 0
              ? addLedger(s.ledger, 'Полуфинал Sit & Go', 'Возврат призовых 3–4 места', bronzePrize, 'real_rub')
              : s.ledger,
        };
      }

      if (sg.stage === 'final') {
        const finalMatch: SitGoMatch = { ...sg.finalMatch, winner: playerWon ? 'Вы' : sg.finalMatch.p2 };
        const prize = playerWon ? sg.prizePoolRub : Math.round(sg.buyInRub * 1.8);
        const nextCups = playerWon ? s.cupsWon + 1 : s.cupsWon;
        const nextBacks: CardBackId[] =
          playerWon && !s.ownedBacks.includes('obsidian-gold')
            ? [...s.ownedBacks, 'obsidian-gold']
            : s.ownedBacks;
        const nextAssets: ClubAssetId[] =
          playerWon && nextCups >= 2 && !s.ownedAssets.includes('vip-key')
            ? [...s.ownedAssets, 'vip-key']
            : s.ownedAssets;

        if (playerWon) foley.winChime();
        return {
          ...s,
          rub: s.rub + prize,
          cupsWon: nextCups,
          xp: s.xp + (playerWon ? 600 : 200),
          ownedBacks: nextBacks,
          ownedAssets: nextAssets,
          sitGo: {
            ...sg,
            finalMatch,
            active: false,
            stage: playerWon ? 'champion' : 'eliminated',
            lastSummary: summary,
          },
          ledger: addLedger(
            s.ledger,
            playerWon ? 'ЧЕМПИОН КУБКА SIT & GO!' : 'Финалист Кубка Sit & Go (2-е место)',
            summary,
            prize,
            'real_rub'
          ),
        };
      }

      return s;
    });
  };

  const resetSitGo = () => {
    foley.tap();
    setState((s) => ({ ...s, sitGo: createIdleSitGo(s.sitGo.buyInRub) }));
  };

  const canAfford = (amount: number, mode = state.accountMode): boolean => {
    return getBalanceFor(state, mode) >= amount;
  };

  const placeWager = (amount: number, gameTitle: string, mode = state.accountMode): boolean => {
    if (amount <= 0) return true;
    if (!canAfford(amount, mode)) return false;
    foley.chipClink();
    setState((s) => {
      const next = { ...s };
      if (mode === 'virtual') next.chips = Math.max(0, s.chips - amount);
      else if (mode === 'real_rub') next.rub = Math.max(0, s.rub - amount);
      else next.usd = Math.max(0, Math.round((s.usd - amount) * 100) / 100);
      next.ledger = addLedger(s.ledger, `${gameTitle} — Ставка`, activeLeague.name, -amount, mode);
      return next;
    });
    return true;
  };

  // Core Post-Match Economic Engine: Rake, Streak Bonus, Asset Perks, Contracts, Cup Run, FX Tick & Dividends
  const settlePayout = (
    payout: number,
    wager: number,
    gameTitle: string,
    outcomeLabel: string,
    mode = state.accountMode
  ) => {
    const rawNet = payout - wager;
    if (rawNet > 0) foley.winChime();
    else if (payout > 0) foley.chipClink();

    setState((s) => {
      const tier = getVipTier(s.xp);
      const league = STAKES_LEAGUES.find((l) => l.id === s.selectedLeagueId) ?? STAKES_LEAGUES[0];
      const next = { ...s };

      const won = rawNet > 0;
      const lost = rawNet < 0;
      const newStreak = won ? s.streak + 1 : lost ? 0 : s.streak;

      // 1. Compute Economic Modifiers on Gross Profit (Rake vs Streak + League + Asset Perks)
      let adjustedPayout = payout;
      const details: string[] = [];

      if (won && rawNet > 0) {
        const rakeDiscount = s.ownedAssets.includes('dealer-token') ? 0.015 : 0;
        const effectiveRake = Math.max(0.005, league.rakeRate - rakeDiscount);
        const streakBonusRate = Math.min(0.25, Math.max(0, (newStreak - 1) * 0.05));
        const signetBonus = s.ownedAssets.includes('salon-signet') ? 0.08 : 0;
        const totalBonusRate = league.winBonusRate + streakBonusRate + signetBonus;

        const profitAfterRakeAndBonus = rawNet * (1 - effectiveRake + totalBonusRate);
        adjustedPayout =
          mode === 'real_usd'
            ? Math.round((wager + profitAfterRakeAndBonus) * 100) / 100
            : Math.round(wager + profitAfterRakeAndBonus);

        if (streakBonusRate > 0) details.push(`Серия ×${newStreak} (+${Math.round(streakBonusRate * 100)}%)`);
        details.push(`Комиссия ${Math.round(effectiveRake * 100)}%`);
      }

      // 2. Automatic Credit Debt Amortization (20% of net RUB profit goes to clear active debt)
      if (won && mode === 'real_rub' && next.debtRub > 0) {
        const netGain = Math.max(0, adjustedPayout - wager);
        const repaySlice = Math.min(next.debtRub, Math.round(netGain * 0.2));
        if (repaySlice > 0) {
          adjustedPayout -= repaySlice;
          next.debtRub -= repaySlice;
          details.push(`Погашение долга −${repaySlice} ₽`);
        }
      }

      // 2b. Tilt-Protection Auto-Vault (20% of net RUB profit > 200 ₽ saved to Vault)
      if (won && mode === 'real_rub' && s.autoVaultEnabled) {
        const netGain = Math.max(0, adjustedPayout - wager);
        if (netGain >= 200) {
          const vaultSlice = Math.round(netGain * 0.2);
          adjustedPayout -= vaultSlice;
          next.vaultRub = Math.round(next.vaultRub + vaultSlice);
          details.push(`Авто-сейф +${vaultSlice} ₽`);
        }
      }

      if (adjustedPayout > 0) {
        if (mode === 'virtual') next.chips = Math.round(s.chips + adjustedPayout);
        else if (mode === 'real_rub') next.rub = Math.round(s.rub + adjustedPayout);
        else next.usd = Math.round((s.usd + adjustedPayout) * 100) / 100;
      }

      // 3. Stats, XP & Career P&L
      next.handsPlayed = s.handsPlayed + 1;
      next.handsWon = won ? s.handsWon + 1 : s.handsWon;
      next.streak = newStreak;
      next.bestStreak = Math.max(s.bestStreak, newStreak);

      const rubScale = mode === 'real_usd' ? wager * s.usdRate : mode === 'virtual' ? wager * 0.5 : wager;
      const xpGain = Math.max(20, Math.min(350, Math.round(18 + Math.sqrt(Math.max(0, rubScale)) * 1.4)));
      next.xp = s.xp + (won ? Math.round(xpGain * 1.35) : xpGain);

      if (mode === 'real_rub') next.totalNetProfitRub += adjustedPayout - wager;
      else if (mode === 'real_usd') next.totalNetProfitRub += Math.round((adjustedPayout - wager) * s.usdRate);

      // 4. Rakeback / Loss Insurance Pool
      if (lost) {
        const extraRb = s.ownedAssets.includes('treasurer-patent') ? 0.05 : 0;
        const rbRate = tier.rakebackRate + extraRb;
        const loss = Math.abs(rawNet);
        if (mode === 'virtual') next.rakebackChips = Math.round(s.rakebackChips + loss * rbRate);
        else if (mode === 'real_rub') next.rakebackRub = Math.round(s.rakebackRub + loss * rbRate);
        else next.rakebackRub = Math.round(s.rakebackRub + loss * s.usdRate * rbRate);
      }

      // 5. Passive House Share Dividends (×2 High-Roller Event!) & Savings Vault Compound Yield
      if (s.houseShares > 0) {
        const mult = (s.ownedAssets.includes('treasurer-patent') ? 1.5 : 1) * 2;
        next.unclaimedDividendsRub = Math.round(s.unclaimedDividendsRub + s.houseShares * 75 * mult);
      }
      if (next.handsPlayed % 3 === 0) {
        next.vaultChips = Math.round(s.vaultChips * 1.01);
        next.vaultRub = Math.round(s.vaultRub * 1.01);
      }

      // 6. Dynamic USD/RUB Market Tick (mean-reverting around 92.5 ₽)
      const drift = (92.5 - s.usdRate) * 0.08 + (Math.random() - 0.5) * 1.15;
      const nextRate = Math.max(84.5, Math.min(102.5, Math.round((s.usdRate + drift) * 100) / 100));
      next.usdRate = nextRate;
      next.usdRateHistory = [...s.usdRateHistory.slice(-11), nextRate];

      // 7. Contract Progress Tracking
      next.contracts = s.contracts.map((c) => {
        if (c.claimed || c.progress >= c.target) return c;
        let p = c.progress;
        if (c.kind === 'hands') p += 1;
        else if (c.kind === 'wins' && won) p += 1;
        else if (c.kind === 'streak') p = Math.max(p, newStreak);
        else if (c.kind === 'high_stake' && won && (wager >= 500 || (mode === 'real_usd' && wager >= 10))) p += 1;
        return { ...c, progress: Math.min(c.target, p) };
      });

      // 8. Knockout Cup Progression (3 wins before 2 losses = ×4.8 Cup Prize!)
      let l = s.ledger;
      // 2b. Tilt-Protection Auto-Vault (20% of net RUB profit > 200 ₽ saved to Vault)
      if (won && mode === 'real_rub' && s.autoVaultEnabled) {
        const netGain = Math.max(0, adjustedPayout - wager);
        if (netGain >= 200) {
          const vaultSlice = Math.round(netGain * 0.2);
          adjustedPayout -= vaultSlice;
          next.vaultRub = Math.round(next.vaultRub + vaultSlice);
          details.push(`Авто-сейф +${vaultSlice} ₽`);
        }
      }

      if (adjustedPayout > 0) {
        l = addLedger(
          l,
          `${gameTitle} — ${outcomeLabel}`,
          details.length ? details.join(' • ') : won ? 'Чистый выигрыш' : 'Возврат ставки',
          adjustedPayout,
          mode
        );
      }

      if (s.cupRun.active && (won || lost)) {
        const cupWins = s.cupRun.wins + (won ? 1 : 0);
        const cupLosses = s.cupRun.losses + (lost ? 1 : 0);
        if (cupWins >= 3) {
          const prize = Math.round(s.cupRun.buyIn * 4.8);
          if (s.cupRun.account === 'virtual') next.chips += prize;
          else if (s.cupRun.account === 'real_rub') next.rub += prize;
          else next.usd = Math.round((next.usd + prize) * 100) / 100;
          next.cupsWon = s.cupsWon + 1;
          next.xp += 450;
          next.cupRun = { ...s.cupRun, active: false, wins: 0, losses: 0 };
          l = addLedger(l, 'ПОБЕДА В КУБКЕ ДОМА CARTA!', 'Серия 3 победы (×4.8)', prize, s.cupRun.account);
        } else if (cupLosses >= 2) {
          next.cupRun = { ...s.cupRun, active: false, wins: 0, losses: 0 };
        } else {
          next.cupRun = { ...s.cupRun, wins: cupWins, losses: cupLosses };
        }
      }

      next.ledger = l;
      return next;
    });
  };

  const applyNetDelta = (delta: number, gameTitle: string, subtitle: string, mode = state.accountMode) => {
    if (delta >= 0) {
      settlePayout(delta, 0, gameTitle, subtitle, mode);
    } else {
      foley.chipClink();
      setState((s) => {
        const next = { ...s };
        if (mode === 'virtual') next.chips = Math.max(0, Math.round(s.chips + delta));
        else if (mode === 'real_rub') next.rub = Math.max(0, Math.round(s.rub + delta));
        else next.usd = Math.max(0, Math.round((s.usd + delta) * 100) / 100);
        next.handsPlayed = s.handsPlayed + 1;
        next.streak = 0;
        next.ledger = addLedger(s.ledger, gameTitle, subtitle, delta, mode);
        return next;
      });
    }
  };

  const depositReal = (amount: number, currency: 'RUB' | 'USD'): { ok: boolean; reason?: string } => {
    if (amount <= 0) return { ok: false };
    const rubEquiv = currency === 'USD' ? Math.round(amount * state.usdRate) : amount;
    const curDay = new Date().toISOString().slice(0, 10);
    const used = state.dailyDepositDate === curDay ? state.dailyDepositUsedRub : 0;

    if (used + rubEquiv > DAILY_CARD_LIMIT_RUB) {
      return {
        ok: false,
        reason: `Дневной лимит банковской карты исчерпан (осталось ${(DAILY_CARD_LIMIT_RUB - used).toLocaleString('ru-RU')} ₽). Зарабатывайте за столами, контрактами или возьмите кредит Дома.`,
      };
    }

    foley.winChime();
    setState((s) => {
      const account: AccountMode = currency === 'RUB' ? 'real_rub' : 'real_usd';
      return {
        ...s,
        rub: currency === 'RUB' ? s.rub + amount : s.rub,
        usd: currency === 'USD' ? Math.round((s.usd + amount) * 100) / 100 : s.usd,
        dailyDepositDate: curDay,
        dailyDepositUsedRub: used + rubEquiv,
        ledger: addLedger(s.ledger, 'Перевод с карты •••• 4921', 'Лимитированный депозит Apple Pay', amount, account),
      };
    });
    return { ok: true };
  };

  const withdrawReal = (amount: number, currency: 'RUB' | 'USD'): boolean => {
    const mode: AccountMode = currency === 'RUB' ? 'real_rub' : 'real_usd';
    if (amount <= 0 || !canAfford(amount, mode)) return false;
    if (state.debtRub > 0 && currency === 'RUB') return false;
    foley.winChime();
    setState((s) => ({
      ...s,
      rub: currency === 'RUB' ? Math.max(0, s.rub - amount) : s.rub,
      usd: currency === 'USD' ? Math.max(0, Math.round((s.usd - amount) * 100) / 100) : s.usd,
      ledger: addLedger(s.ledger, 'Вывод на карту •••• 4921', 'Клубная выплата выигрыша', -amount, mode),
    }));
    return true;
  };

  const takeCredit = (amountRub: number): { ok: boolean; reason?: string } => {
    if (amountRub <= 0) return { ok: false };
    if (state.debtRub + amountRub > creditLimitRub) {
      return { ok: false, reason: `Доступный кредитный лимит: ${(creditLimitRub - state.debtRub).toLocaleString('ru-RU')} ₽` };
    }
    const totalWithInterest = Math.round(amountRub * 1.1); // 10% club interest
    foley.chipClink();
    setState((s) => ({
      ...s,
      rub: s.rub + amountRub,
      debtRub: s.debtRub + totalWithInterest,
      ledger: addLedger(s.ledger, 'Кредитная линия Дома Carta', `К возврату ${totalWithInterest.toLocaleString('ru-RU')} ₽ (+10%)`, amountRub, 'real_rub'),
    }));
    return { ok: true };
  };

  const repayCredit = (amountRub: number): boolean => {
    const pay = Math.min(amountRub, state.debtRub, state.rub);
    if (pay <= 0) return false;
    foley.winChime();
    setState((s) => ({
      ...s,
      rub: s.rub - pay,
      debtRub: s.debtRub - pay,
      ledger: addLedger(s.ledger, 'Погашение кредита Дома', `Остаток долга: ${(s.debtRub - pay).toLocaleString('ru-RU')} ₽`, -pay, 'real_rub'),
    }));
    return true;
  };

  const buyHouseShare = (): { ok: boolean; reason?: string } => {
    if (state.rub < sharePriceRub) {
      return { ok: false, reason: `Нужно ${sharePriceRub.toLocaleString('ru-RU')} ₽` };
    }
    foley.winChime();
    setState((s) => ({
      ...s,
      rub: s.rub - sharePriceRub,
      houseShares: s.houseShares + 1,
      ledger: addLedger(s.ledger, 'Покупка Доли Дома Carta', 'Пассивный дивиденд за каждую партию', -sharePriceRub, 'real_rub'),
    }));
    return { ok: true };
  };

  const claimDividends = () => {
    if (state.unclaimedDividendsRub <= 0) return;
    foley.winChime();
    setState((s) => ({
      ...s,
      rub: s.rub + s.unclaimedDividendsRub,
      unclaimedDividendsRub: 0,
      ledger: addLedger(s.ledger, 'Дивиденды Долей Дома', `От ${s.houseShares} долей Салона`, s.unclaimedDividendsRub, 'real_rub'),
    }));
  };

  const buyClubAsset = (assetId: ClubAssetId): { ok: boolean; reason?: string } => {
    if (state.ownedAssets.includes(assetId)) return { ok: false, reason: 'Актив уже приобретён' };
    const spec = CLUB_ASSETS.find((a) => a.id === assetId);
    if (!spec) return { ok: false };
    if (state.rub < spec.priceRub) {
      return { ok: false, reason: `Требуется ${spec.priceRub.toLocaleString('ru-RU')} ₽` };
    }
    foley.winChime();
    setState((s) => ({
      ...s,
      rub: s.rub - spec.priceRub,
      ownedAssets: [...s.ownedAssets, assetId],
      xp: s.xp + 300,
      ledger: addLedger(s.ledger, `Актив: ${spec.name}`, spec.effectLabel, -spec.priceRub, 'real_rub'),
    }));
    return { ok: true };
  };

  const claimContract = (contractId: string) => {
    const target = state.contracts.find((c) => c.id === contractId);
    if (!target || target.claimed || target.progress < target.target) return;
    foley.winChime();
    setState((s) => {
      const mult = s.ownedAssets.includes('vip-key') ? 1.2 : 1;
      const rubReward = Math.round(target.rewardRub * mult);
      const chipReward = Math.round(target.rewardChips * mult);
      const updated = s.contracts.map((c) => (c.id === contractId ? { ...c, claimed: true } : c));
      const allClaimed = updated.every((c) => c.claimed);

      let l = addLedger(s.ledger, `Контракт выполнен`, target.title, rubReward, 'real_rub');
      l = addLedger(l, `Бонус контракта`, target.title, chipReward, 'virtual');

      return {
        ...s,
        rub: s.rub + rubReward,
        chips: s.chips + chipReward,
        xp: s.xp + target.rewardXp,
        contracts: allClaimed ? generateFreshContracts(s.handsPlayed + 1) : updated,
        ledger: l,
      };
    });
  };

  const startCupRun = (buyIn: number): { ok: boolean; reason?: string } => {
    if (state.cupRun.active) return { ok: false, reason: 'Кубок уже идёт' };
    if (!canAfford(buyIn, state.accountMode)) {
      return { ok: false, reason: 'Недостаточно средств для турнирного взноса' };
    }
    foley.winChime();
    setState((s) => {
      const next = { ...s };
      if (s.accountMode === 'virtual') next.chips -= buyIn;
      else if (s.accountMode === 'real_rub') next.rub -= buyIn;
      else next.usd = Math.round((next.usd - buyIn) * 100) / 100;
      next.cupRun = { active: true, buyIn, account: s.accountMode, wins: 0, losses: 0 };
      next.ledger = addLedger(s.ledger, 'Вход в Кубок Дома (×4.8)', 'Нужно 3 победы до 2 поражений', -buyIn, s.accountMode);
      return next;
    });
    return { ok: true };
  };

  const claimRecoveryGrant = (): { ok: boolean; reason?: string } => {
    if (state.chips >= 100 && state.rub >= 100) {
      return { ok: false, reason: 'Восстановительный грант доступен только при балансе ниже 100' };
    }
    foley.winChime();
    setState((s) => ({
      ...s,
      chips: Math.max(s.chips, 600),
      rub: s.rub < 100 ? s.rub + 500 : s.rub,
      ledger: addLedger(s.ledger, 'Клубная поддержка банкролла', 'Восстановление стека', 500, 'real_rub'),
    }));
    return { ok: true };
  };

  // FX Exchange between RUB and USD (and earned Chips -> RUB satellite conversion at 5 ◈ = 1 ₽)
  const toRubEquivalent = (amount: number, mode: AccountMode, rate: number): number => {
    if (mode === 'real_rub') return amount;
    if (mode === 'real_usd') return amount * rate;
    return amount * 0.25; // 4 ◈ = 1 ₽ so chips stay a balanced training/satellite currency
  };

  const fromRubEquivalent = (rubAmount: number, mode: AccountMode, rate: number): number => {
    if (mode === 'real_rub') return Math.round(rubAmount);
    if (mode === 'real_usd') return Math.round((rubAmount / rate) * 100) / 100;
    return Math.round(rubAmount * 4);
  };

  const exchangeCurrency = (from: AccountMode, to: AccountMode, amountFrom: number): boolean => {
    if (from === to || amountFrom <= 0 || !canAfford(amountFrom, from)) return false;
    // Prevent dumping initial free training chips without playing: keep 2000 ◈ reserve when converting ◈ -> real
    if (from === 'virtual' && state.chips - amountFrom < 2000) return false;

    const rubVal = toRubEquivalent(amountFrom, from, state.usdRate) * 0.99; // 1% FX spread
    const amountTo = fromRubEquivalent(rubVal, to, state.usdRate);
    if (amountTo <= 0) return false;
    foley.chipClink();

    setState((s) => {
      const next = { ...s };
      if (from === 'virtual') next.chips -= amountFrom;
      else if (from === 'real_rub') next.rub -= amountFrom;
      else next.usd = Math.round((next.usd - amountFrom) * 100) / 100;

      if (to === 'virtual') next.chips += amountTo;
      else if (to === 'real_rub') next.rub += amountTo;
      else next.usd = Math.round((next.usd + amountTo) * 100) / 100;

      let l = addLedger(s.ledger, 'Валютная биржа Дома', `Курс $1 = ${s.usdRate} ₽`, -amountFrom, from);
      l = addLedger(l, 'Зачисление с биржи', `Из ${formatMoney(amountFrom, from)}`, amountTo, to);
      next.ledger = l;
      return next;
    });
    return true;
  };

  const moveVault = (
    direction: 'to_vault' | 'from_vault',
    account: 'virtual' | 'real_rub',
    amount: number
  ): boolean => {
    if (amount <= 0) return false;
    if (direction === 'to_vault') {
      const avail = account === 'virtual' ? state.chips : state.rub;
      if (avail < amount) return false;
      foley.chipClink();
      setState((s) => ({
        ...s,
        chips: account === 'virtual' ? s.chips - amount : s.chips,
        rub: account === 'real_rub' ? s.rub - amount : s.rub,
        vaultChips: account === 'virtual' ? s.vaultChips + amount : s.vaultChips,
        vaultRub: account === 'real_rub' ? s.vaultRub + amount : s.vaultRub,
        ledger: addLedger(s.ledger, 'Вклад в Сейф (+1% / 3 игры)', 'Защищённый депозит', -amount, account),
      }));
      return true;
    } else {
      const avail = account === 'virtual' ? state.vaultChips : state.vaultRub;
      if (avail < amount) return false;
      foley.winChime();
      setState((s) => ({
        ...s,
        chips: account === 'virtual' ? s.chips + amount : s.chips,
        rub: account === 'real_rub' ? s.rub + amount : s.rub,
        vaultChips: account === 'virtual' ? s.vaultChips - amount : s.vaultChips,
        vaultRub: account === 'real_rub' ? s.vaultRub - amount : s.vaultRub,
        ledger: addLedger(s.ledger, 'Возврат из Сейфа', 'С накопленным процентом', amount, account),
      }));
      return true;
    }
  };

  const claimRakeback = () => {
    if (state.rakebackChips <= 0 && state.rakebackRub <= 0) return;
    foley.winChime();
    setState((s) => {
      let l = s.ledger;
      if (s.rakebackChips > 0) {
        l = addLedger(l, 'Возврат кэшбэка фишек', vipTier.name, s.rakebackChips, 'virtual');
      }
      if (s.rakebackRub > 0) {
        l = addLedger(l, 'Возврат кэшбэка ₽', vipTier.name, s.rakebackRub, 'real_rub');
      }
      return {
        ...s,
        chips: s.chips + s.rakebackChips,
        rub: s.rub + s.rakebackRub,
        rakebackChips: 0,
        rakebackRub: 0,
        ledger: l,
      };
    });
  };

  const claimDailyGrant = (): boolean => {
    const cur = new Date().toISOString().slice(0, 10);
    if (state.lastDailyClaimDate === cur) return false;
    foley.winChime();
    const levelBonusRub = 400 + playerLevel.level * 150;
    setState((s) => ({
      ...s,
      chips: s.chips + 800,
      rub: s.rub + levelBonusRub,
      lastDailyClaimDate: cur,
      ledger: addLedger(s.ledger, 'Ежедневная стипендия Клуба', `Уровень ${playerLevel.level}`, levelBonusRub, 'real_rub'),
    }));
    return true;
  };

  const buyOrEquipBack = (backId: CardBackId): { ok: boolean; reason?: string } => {
    if (state.ownedBacks.includes(backId)) {
      foley.cardSnap();
      setState((s) => ({ ...s, equippedBack: backId }));
      return { ok: true };
    }
    const spec = CARD_BACKS.find((b) => b.id === backId);
    if (!spec) return { ok: false, reason: 'Рубашка не найдена' };
    if (state.chips < spec.priceChips) {
      return { ok: false, reason: `Нужно ${spec.priceChips} ◈` };
    }
    foley.winChime();
    setState((s) => ({
      ...s,
      chips: s.chips - spec.priceChips,
      ownedBacks: [...s.ownedBacks, backId],
      equippedBack: backId,
      ledger: addLedger(s.ledger, `Рубашка «${spec.name}»`, 'Коллекция Ателье', -spec.priceChips, 'virtual'),
    }));
    return { ok: true };
  };

  const buyOrEquipFelt = (feltId: TableFeltId): { ok: boolean; reason?: string } => {
    if (state.ownedFelts.includes(feltId)) {
      foley.tap();
      setState((s) => ({ ...s, equippedFelt: feltId }));
      return { ok: true };
    }
    const spec = TABLE_FELTS.find((f) => f.id === feltId);
    if (!spec) return { ok: false, reason: 'Сукно не найдено' };
    if (state.chips < spec.priceChips) {
      return { ok: false, reason: `Нужно ${spec.priceChips} ◈` };
    }
    foley.winChime();
    setState((s) => ({
      ...s,
      chips: s.chips - spec.priceChips,
      ownedFelts: [...s.ownedFelts, feltId],
      equippedFelt: feltId,
      ledger: addLedger(s.ledger, `Сукно «${spec.name}»`, 'Оформление стола', -spec.priceChips, 'virtual'),
    }));
    return { ok: true };
  };

  return (
    <EconomyContext.Provider
      value={{
        state,
        activeBalance,
        vipTier,
        playerLevel,
        activeLeague,
        leagueStakes,
        creditLimitRub,
        remainingDailyCardRub,
        sharePriceRub,
        setAccountMode,
        setSelectedLeague,
        setTheme,
        setIndexLocale,
        setFourColorDeck,
        toggleSound,
        setAmbientMode,
        setAmbientVolume,
        toggleAutoVault,
        claimVaultDailyYield,
        placeAuctionBid,
        enterSitGo,
        playSitGoMatch,
        resetSitGo,
        canAfford,
        placeWager,
        settlePayout,
        applyNetDelta,
        depositReal,
        withdrawReal,
        takeCredit,
        repayCredit,
        buyHouseShare,
        claimDividends,
        buyClubAsset,
        claimContract,
        startCupRun,
        claimRecoveryGrant,
        exchangeCurrency,
        moveVault,
        claimRakeback,
        claimDailyGrant,
        buyOrEquipBack,
        buyOrEquipFelt,
      }}
    >
      {children}
    </EconomyContext.Provider>
  );
};

export function useEconomy(): EconomyContextValue {
  const ctx = useContext(EconomyContext);
  if (!ctx) throw new Error('useEconomy must be used inside EconomyProvider');
  return ctx;
}

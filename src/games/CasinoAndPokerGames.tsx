import React, { useMemo, useState } from 'react';
import {
  Card,
  SUITS,
  createDeck,
  createShoe,
  getCardFullNameRu,
  isRedSuit,
  shuffleCards,
} from '../core/cards';
import { evaluateFiveCards, evaluatePokerHand } from '../core/pokerEval';
import { foley } from '../core/audio';
import { formatMoney, useEconomy } from '../core/economy';
import { GameTableProps } from '../core/gameCatalog';
import { PlayingCard, getScaledCardDims, useCardViewportScale } from '../components/cards/PlayingCard';
import { ClayChipStack, OpponentAvatar, PokerMarker, SqueezeCard } from '../components/table/TableRealism';
import { IconCheck, IconRefresh, SuitPip } from '../components/icons/Icons';
import { TableStakeBar } from '../components/wallet/TableStakeBar';

function evaluatePerfectPairs(c1: Card, c2: Card): { mult: number; label: string } | null {
  if (c1.rank !== c2.rank) return null;
  if (c1.suit === c2.suit) return { mult: 25, label: 'Идеальная пара ×25' };
  if (isRedSuit(c1.suit) === isRedSuit(c2.suit)) return { mult: 12, label: 'Цветная пара ×12' };
  return { mult: 6, label: 'Пара ×6' };
}

function evaluate21Plus3(p1: Card, p2: Card, dUp: Card): { mult: number; label: string } | null {
  const cards = [p1, p2, dUp];
  const sameSuit = cards[0].suit === cards[1].suit && cards[1].suit === cards[2].suit;
  const sameRank = cards[0].rank === cards[1].rank && cards[1].rank === cards[2].rank;
  const sorted = [...cards].map((c) => c.rank).sort((a, b) => a - b);
  const isStraight =
    (sorted[1] === sorted[0] + 1 && sorted[2] === sorted[1] + 1) ||
    (sorted[0] === 2 && sorted[1] === 3 && sorted[2] === 14);
  if (sameRank && sameSuit) return { mult: 40, label: '21+3 Трипс масти ×40' };
  if (isStraight && sameSuit) return { mult: 30, label: '21+3 Стрит-Флеш ×30' };
  if (sameRank) return { mult: 20, label: '21+3 Тройка ×20' };
  if (isStraight) return { mult: 10, label: '21+3 Стрит ×10' };
  if (sameSuit) return { mult: 5, label: '21+3 Флеш ×5' };
  return null;
}

/* ==========================================================================
   STITCH SCREEN 4 (`carta_21`): БЛЭКДЖЕК 21 И РУССКОЕ ОЧКО
   ========================================================================== */

type BjVariant = 'blackjack' | 'ochko';

function scoreBjHand(cards: Card[], variant: BjVariant): { total: number; soft: boolean; goldenAces: boolean } {
  if (variant === 'ochko') {
    if (cards.length === 2 && cards[0].rank === 14 && cards[1].rank === 14) {
      return { total: 21, soft: false, goldenAces: true };
    }
    let sum = 0;
    for (const c of cards) {
      if (c.rank <= 10) sum += c.rank;
      else if (c.rank === 11) sum += 2;
      else if (c.rank === 12) sum += 3;
      else if (c.rank === 13) sum += 4;
      else if (c.rank === 14) sum += 11;
    }
    return { total: sum, soft: false, goldenAces: false };
  }

  let sum = 0;
  let aces = 0;
  for (const c of cards) {
    if (c.rank <= 10) sum += c.rank;
    else if (c.rank <= 13) sum += 10;
    else if (c.rank === 14) {
      sum += 11;
      aces++;
    }
  }
  while (sum > 21 && aces > 0) {
    sum -= 10;
    aces--;
  }
  return { total: sum, soft: aces > 0, goldenAces: false };
}

interface BjBox {
  cards: Card[];
  wager: number;
  done: boolean;
  result?: string;
}

const BlackjackArena: React.FC<{ onOpenWallet: () => void }> = ({ onOpenWallet }) => {
  const { state, leagueStakes, canAfford, placeWager, settlePayout } = useEconomy();
  const vpScale = useCardViewportScale();
  const lgDims = getScaledCardDims('lg', vpScale);
  const [variant, setVariant] = useState<BjVariant>('blackjack');
  const [stake, setStake] = useState(() => leagueStakes[1] ?? 100);
  const [shoe, setShoe] = useState<Card[]>(() => createShoe(4, '52'));
  const [dealer, setDealer] = useState<Card[]>([]);
  const [boxes, setBoxes] = useState<BjBox[]>([]);
  const [activeBoxIdx, setActiveBoxIdx] = useState(0);
  const [phase, setPhase] = useState<'betting' | 'playing' | 'resolved'>('betting');
  const [banner, setBanner] = useState<string>('');
  const [sideBetPairs, setSideBetPairs] = useState(false);
  const [sideBet213, setSideBet213] = useState(false);
  const [sideBetNote, setSideBetNote] = useState<string | null>(null);
  const [insuranceWager, setInsuranceWager] = useState(0);
  const [chipSweep, setChipSweep] = useState<'player' | 'opponent' | null>(null);

  const gameTitle = variant === 'ochko' ? 'Русское Очко 21' : 'Блэкджек 21';

  const dealHand = () => {
    const sideCost = (sideBetPairs ? Math.max(25, Math.round(stake * 0.25)) : 0) + (sideBet213 ? Math.max(25, Math.round(stake * 0.25)) : 0);
    if (!canAfford(stake + sideCost)) {
      setBanner('Недостаточно средств — пополните счёт в кошельке');
      return;
    }
    if (!placeWager(stake, gameTitle)) {
      setBanner('Недостаточно средств — пополните счёт в кошельке');
      return;
    }
    if (sideCost > 0) {
      placeWager(sideCost, `${gameTitle} Side-Bets`);
    }
    foley.chipStackClink(3);
    foley.shuffle();
    foley.dealCadence(4, 95);
    setChipSweep(null);
    const curShoe = shoe.length < 18 ? (variant === 'ochko' ? shuffleCards(createDeck('36')) : createShoe(4, '52')) : [...shoe];
    const p1 = curShoe.shift()!;
    const d1 = curShoe.shift()!;
    const p2 = curShoe.shift()!;
    const d2 = curShoe.shift()!;

    const pCards = [p1, p2];
    const dCards = [d1, d2];
    setShoe(curShoe);
    setDealer(dCards);
    setInsuranceWager(0);

    // Evaluate optional Blackjack Side-Bets (Perfect Pairs & 21+3)
    const sideHits: string[] = [];
    let sidePayoutTotal = 0;
    const unitSide = Math.max(25, Math.round(stake * 0.25));
    if (sideBetPairs) {
      const pp = evaluatePerfectPairs(p1, p2);
      if (pp) {
        sidePayoutTotal += unitSide * (pp.mult + 1);
        sideHits.push(pp.label);
      }
    }
    if (sideBet213) {
      const r213 = evaluate21Plus3(p1, p2, d1);
      if (r213) {
        sidePayoutTotal += unitSide * (r213.mult + 1);
        sideHits.push(r213.label);
      }
    }
    if (sidePayoutTotal > 0) {
      settlePayout(sidePayoutTotal, sideCost, `${gameTitle} Side-Bet`, sideHits.join(' + '));
      setSideBetNote(`${sideHits.join(' • ')} (+${formatMoney(sidePayoutTotal, state.accountMode)})`);
    } else {
      setSideBetNote(null);
    }

    const pScore = scoreBjHand(pCards, variant);
    const dScore = scoreBjHand(dCards, variant);

    if (pScore.total === 21 || pScore.goldenAces) {
      if (dScore.total === 21) {
        setBoxes([{ cards: pCards, wager: stake, done: true, result: 'Ровно' }]);
        setPhase('resolved');
        setBanner('21 у обоих — возврат ставки');
        settlePayout(stake, stake, gameTitle, 'Возврат');
      } else {
        const winPay = Math.round(stake * 2.5);
        setBoxes([{ cards: pCards, wager: stake, done: true, result: pScore.goldenAces ? 'Золотое Очко 3:2' : 'Блэкджек 3:2' }]);
        setPhase('resolved');
        setChipSweep('player');
        foley.chipStackClink(4);
        setBanner(`Блэкджек 3:2 • Выплата ${formatMoney(winPay, state.accountMode)}`);
        settlePayout(winPay, stake, gameTitle, 'Блэкджек 3:2');
      }
      return;
    }

    setBoxes([{ cards: pCards, wager: stake, done: false }]);
    setActiveBoxIdx(0);
    setPhase('playing');
    setBanner('');
  };

  const finishDealerAndSettle = (finalBoxes: BjBox[], curShoe: Card[]) => {
    const d = [...dealer];
    const s = [...curShoe];
    while (scoreBjHand(d, variant).total < 17 && finalBoxes.some((b) => scoreBjHand(b.cards, variant).total <= 21)) {
      d.push(s.shift()!);
    }
    foley.cardSnap();
    setDealer(d);
    setShoe(s);

    const dTotal = scoreBjHand(d, variant).total;
    let totalWager = 0;
    let totalPayout = 0;

    const evaluated = finalBoxes.map((b) => {
      totalWager += b.wager;
      const pTotal = scoreBjHand(b.cards, variant).total;
      if (pTotal > 21) return { ...b, done: true, result: 'Перебор' };
      if (dTotal > 21 || pTotal > dTotal) {
        totalPayout += b.wager * 2;
        return { ...b, done: true, result: 'Победа' };
      }
      if (pTotal === dTotal) {
        totalPayout += b.wager;
        return { ...b, done: true, result: 'Ровно' };
      }
      return { ...b, done: true, result: `Дилер ${dTotal}` };
    });

    setBoxes(evaluated);
    setPhase('resolved');

    // Settle Insurance (2:1 if dealer got natural 21!)
    const dealerNaturalBj = d.length === 2 && dTotal === 21;
    let insText = '';
    if (insuranceWager > 0) {
      if (dealerNaturalBj) {
        const insPay = insuranceWager * 3;
        settlePayout(insPay, insuranceWager, `${gameTitle} Страховка`, 'Страховка сработала 2:1');
        insText = ` • Страховка +${formatMoney(insPay, state.accountMode)}`;
      } else {
        settlePayout(0, insuranceWager, `${gameTitle} Страховка`, 'Дилер без Блэкджека');
      }
    }

    settlePayout(totalPayout, totalWager, gameTitle, totalPayout > totalWager ? 'Победа' : totalPayout === totalWager ? 'Возврат' : 'Проигрыш');
    setChipSweep(totalPayout > totalWager ? 'player' : totalPayout < totalWager ? 'opponent' : null);
    foley.chipStackClink(totalPayout > totalWager ? 4 : 2);
    setBanner(
      (totalPayout > totalWager
        ? `Выигрыш ${formatMoney(totalPayout, state.accountMode)}`
        : totalPayout === totalWager
          ? 'Ничья — возврат ставки'
          : `У дилера ${dTotal}`) + insText
    );
  };

  const handleInsurance = () => {
    if (phase !== 'playing' || insuranceWager > 0 || dealer[0]?.rank !== 14) return;
    const insCost = Math.max(25, Math.round(stake * 0.5));
    if (!placeWager(insCost, `${gameTitle} Страховка`)) return;
    foley.chipStackClink(2);
    setInsuranceWager(insCost);
    setBanner(`Страховка активна (${formatMoney(insCost, state.accountMode)} • 2:1 при 21 у дилера)`);
  };

  const advanceOrFinish = (updated: BjBox[], curShoe: Card[], idx: number) => {
    if (idx + 1 < updated.length) {
      setBoxes(updated);
      setShoe(curShoe);
      setActiveBoxIdx(idx + 1);
    } else {
      finishDealerAndSettle(updated, curShoe);
    }
  };

  const handleHit = () => {
    if (phase !== 'playing') return;
    foley.cardSnap();
    const s = [...shoe];
    const drawn = s.shift()!;
    const updated = boxes.map((b, i) => (i === activeBoxIdx ? { ...b, cards: [...b.cards, drawn] } : b));
    const sc = scoreBjHand(updated[activeBoxIdx].cards, variant).total;
    if (sc >= 21) {
      updated[activeBoxIdx].done = true;
      advanceOrFinish(updated, s, activeBoxIdx);
    } else {
      setBoxes(updated);
      setShoe(s);
    }
  };

  const handleStand = () => {
    if (phase !== 'playing') return;
    foley.tap();
    const updated = boxes.map((b, i) => (i === activeBoxIdx ? { ...b, done: true } : b));
    advanceOrFinish(updated, shoe, activeBoxIdx);
  };

  const handleDouble = () => {
    if (phase !== 'playing') return;
    const box = boxes[activeBoxIdx];
    if (!placeWager(box.wager, `${gameTitle} ×2`)) return;
    foley.cardSnap();
    const s = [...shoe];
    const drawn = s.shift()!;
    const updated = boxes.map((b, i) =>
      i === activeBoxIdx ? { ...b, wager: b.wager * 2, cards: [...b.cards, drawn], done: true } : b
    );
    advanceOrFinish(updated, s, activeBoxIdx);
  };

  const handleSplit = () => {
    if (phase !== 'playing' || boxes.length !== 1) return;
    const box = boxes[0];
    if (box.cards.length !== 2 || box.cards[0].rank !== box.cards[1].rank) return;
    if (!placeWager(box.wager, `${gameTitle} Сплит`)) return;
    foley.cardSnap();
    const s = [...shoe];
    const b1: BjBox = { cards: [box.cards[0], s.shift()!], wager: box.wager, done: false };
    const b2: BjBox = { cards: [box.cards[1], s.shift()!], wager: box.wager, done: false };
    setBoxes([b1, b2]);
    setShoe(s);
    setActiveBoxIdx(0);
  };

  const currentBox = boxes[activeBoxIdx];
  const canSplit =
    phase === 'playing' &&
    boxes.length === 1 &&
    currentBox?.cards.length === 2 &&
    currentBox.cards[0].rank === currentBox.cards[1].rank &&
    canAfford(currentBox.wager);
  const canDouble = phase === 'playing' && currentBox?.cards.length === 2 && canAfford(currentBox.wager);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
      <TableStakeBar
        stake={stake}
        onChangeStake={setStake}
        locked={phase === 'playing'}
        potAmount={phase === 'playing' ? boxes.reduce((a, b) => a + b.wager, 0) : stake}
        onOpenWallet={onOpenWallet}
        leftSlot={
          <div className="apple-segmented">
            <button
              type="button"
              disabled={phase === 'playing'}
              className="apple-segment"
              data-active={variant === 'blackjack'}
              onClick={() => {
                setVariant('blackjack');
                setShoe(createShoe(4, '52'));
                setPhase('betting');
                setBoxes([]);
                setDealer([]);
              }}
              style={{ fontSize: '0.76rem', padding: '0.24rem 0.72rem' }}
            >
              Блэкджек 52
            </button>
            <button
              type="button"
              disabled={phase === 'playing'}
              className="apple-segment"
              data-active={variant === 'ochko'}
              onClick={() => {
                setVariant('ochko');
                setShoe(shuffleCards(createDeck('36')));
                setPhase('betting');
                setBoxes([]);
                setDealer([]);
              }}
              style={{ fontSize: '0.76rem', padding: '0.24rem 0.72rem' }}
            >
              Русское Очко 36
            </button>
          </div>
        }
      />

      {/* Dramatic Cinema Spotlight Vignette during Blackjack resolution */}
      <div className="cinema-vignette" style={{ opacity: phase === 'resolved' ? 1 : 0 }} />

      {/* Sculptural Curved Deep Emerald Baize Casino Table */}
      <div
        className="felt-arena arena-docked"
        style={{
          padding: '1.1rem 1.8rem',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.65rem',
        }}
      >
        {/* Upper Center: Dealer's Hand & Circular Score Badge ("10 + ?") */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.6rem', zIndex: 2 }}>
          <div style={{ position: 'relative', zIndex: 12, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.74rem', color: '#A1AEA6', letterSpacing: '0.08em', fontWeight: 600 }}>
              ДИЛЕР
            </span>
            {dealer.length > 0 && (
              <span
                className="font-mono tabular"
                style={{
                  padding: '2px 12px',
                  borderRadius: 9999,
                  background: 'rgba(14, 31, 24, 0.85)',
                  border: '1px solid rgba(200, 159, 83, 0.38)',
                  fontSize: '0.8rem',
                  color: '#FAF6EE',
                }}
              >
                {phase === 'resolved'
                  ? scoreBjHand(dealer, variant).total
                  : `${scoreBjHand([dealer[0]], variant).total} + ?`}
              </span>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: lgDims.h }}>
            {dealer.length === 0 ? (
              <div style={{ width: lgDims.w, height: lgDims.h, borderRadius: lgDims.radius, border: '1px dashed rgba(200,159,83,0.28)' }} />
            ) : (
              dealer.map((c, idx) => (
                <div
                  key={c.id + idx}
                  style={{
                    marginLeft: idx === 0 ? 0 : -32,
                    transform: `rotate(${idx === 0 ? -3 : 3 + (idx - 1) * 2}deg)`,
                    zIndex: idx + 1,
                  }}
                >
                  <PlayingCard
                    card={c}
                    faceUp={phase === 'resolved' || idx === 0}
                    backId={state.equippedBack}
                    size="lg"
                    dealIndex={idx}
                    dealFrom="top"
                    locale={state.indexLocale}
                    fourColor={state.fourColorDeck}
                  />
                </div>
              ))
            )}
          </div>
        </div>

        {/* Center Felt: Curved Engraved Gold Arc Text (Exact Stitch SVG) */}
        <div style={{ width: '100%', maxWidth: 680, display: 'flex', flexDirection: 'column', alignItems: 'center', pointerEvents: 'none', zIndex: 1 }}>
          <svg viewBox="0 0 760 96" style={{ width: '100%', height: 82, overflow: 'visible' }} aria-hidden="true">
            <defs>
              <path id="bj-felt-arc" d="M 40,18 Q 380,94 720,18" />
            </defs>
            <path d="M 60,10 Q 380,82 700,10" fill="none" stroke="rgba(200, 159, 83, 0.22)" strokeWidth="1" />
            <text fill="rgba(200, 159, 83, 0.55)" fontFamily="Gelasio, Georgia, serif" fontSize="12.5" letterSpacing="3.2" fontWeight="600">
              <textPath href="#bj-felt-arc" startOffset="50%" textAnchor="middle">
                {variant === 'ochko'
                  ? 'RUSSIAN OCHKO 36 CARDS • TWO ACES PAY GOLDEN 21'
                  : 'BLACKJACK PAYS 3 TO 2 • DEALER STANDS ON 17'}
              </textPath>
            </text>
          </svg>
          {sideBetNote && (
            <div
              style={{
                padding: '3px 14px',
                borderRadius: 9999,
                background: 'rgba(200, 159, 83, 0.2)',
                border: '1px solid rgba(200, 159, 83, 0.55)',
                color: '#E5C375',
                fontSize: '0.78rem',
                fontWeight: 600,
                marginBottom: 4,
              }}
            >
              {sideBetNote}
            </div>
          )}
          {banner && (
            <div style={{ fontSize: '0.86rem', color: '#FAF6EE', fontWeight: 500, marginTop: -6 }}>
              {banner}
            </div>
          )}
        </div>

        {/* Lower Center: Gold-Framed Player Box + Score Brass Pill + Clay Chip Stack */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '1.8rem', flexWrap: 'wrap', zIndex: 2 }}>
          {boxes.length === 0 ? (
            <div
              style={{
                padding: '1.4rem 2.2rem',
                borderRadius: 18,
                border: '1px solid rgba(200, 159, 83, 0.38)',
                background: 'rgba(12, 24, 19, 0.25)',
                color: 'rgba(250, 246, 238, 0.65)',
                fontSize: '0.86rem',
              }}
            >
              Выберите ставку и нажмите «Раздать»
            </div>
          ) : (
            boxes.map((box, bIdx) => {
              const sc = scoreBjHand(box.cards, variant);
              const active = phase === 'playing' && bIdx === activeBoxIdx;
              return (
                <div key={bIdx} style={{ display: 'flex', alignItems: 'center', gap: '1.35rem' }}>
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '0.75rem',
                      padding: '1.1rem 1.45rem',
                      borderRadius: 18,
                      border: active ? '1.5px solid #C89F53' : '1px solid rgba(200, 159, 83, 0.42)',
                      background: 'rgba(12, 24, 19, 0.26)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center' }}>
                      {box.cards.map((c, cIdx) => (
                        <div
                          key={c.id + cIdx}
                          style={{
                            marginLeft: cIdx === 0 ? 0 : -34,
                            transform: `rotate(${(cIdx - (box.cards.length - 1) / 2) * 5}deg)`,
                            zIndex: cIdx + 1,
                          }}
                        >
                          <PlayingCard
                            card={c}
                            faceUp
                            size="lg"
                            dealIndex={cIdx}
                            dealFrom="deck"
                            locale={state.indexLocale}
                            fourColor={state.fourColorDeck}
                          />
                        </div>
                      ))}
                    </div>

                    <div
                      className="font-mono tabular"
                      style={{
                        padding: '3px 16px',
                        borderRadius: 9999,
                        background: '#C89F53',
                        color: '#16171A',
                        fontWeight: 700,
                        fontSize: '0.82rem',
                      }}
                    >
                      {sc.total} {box.result ? `• ${box.result}` : ''}
                    </div>
                  </div>

                  <ClayChipStack
                    amount={box.wager}
                    chipSize={36}
                    flyFrom="bottom"
                    sweepTo={chipSweep}
                    label={formatMoney(box.wager, state.accountMode)}
                  />
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Floating Frosted Bottom Action Dock (Exact Stitch Footer) */}
      <div style={{ position: 'relative', zIndex: 25, display: 'flex', justifyContent: 'center' }}>
        <div
          style={{
            display: 'inline-flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.65rem',
            padding: '0.55rem 1.15rem',
            borderRadius: 9999,
            background: 'rgba(14, 31, 24, 0.88)',
            backdropFilter: 'blur(14px)',
            border: '1px solid var(--border-subtle)',
            boxShadow: '0 18px 40px rgba(0,0,0,0.45)',
          }}
        >
          {phase !== 'playing' ? (
            <>
              <button
                type="button"
                className="apple-btn"
                onClick={() => {
                  foley.tap();
                  setSideBetPairs((v) => !v);
                }}
                style={{
                  padding: '0.44rem 0.95rem',
                  fontSize: '0.76rem',
                  borderColor: sideBetPairs ? '#C89F53' : undefined,
                  color: sideBetPairs ? '#E5C375' : '#A1AEA6',
                  background: sideBetPairs ? 'rgba(200, 159, 83, 0.16)' : undefined,
                }}
                title="Доп. ставка 25% — выплата до ×25 за идеальную пару"
              >
                Пары (×25) {sideBetPairs ? '✓' : ''}
              </button>
              <button
                type="button"
                className="apple-btn"
                onClick={() => {
                  foley.tap();
                  setSideBet213((v) => !v);
                }}
                style={{
                  padding: '0.44rem 0.95rem',
                  fontSize: '0.76rem',
                  borderColor: sideBet213 ? '#C89F53' : undefined,
                  color: sideBet213 ? '#E5C375' : '#A1AEA6',
                  background: sideBet213 ? 'rgba(200, 159, 83, 0.16)' : undefined,
                }}
                title="Доп. ставка 25% — покерная комбинация ваших 2 карт + карты дилера (до ×40)"
              >
                21+3 (×40) {sideBet213 ? '✓' : ''}
              </button>
              <button type="button" className="apple-btn apple-btn-brass" style={{ padding: '0.5rem 1.65rem' }} onClick={dealHand}>
                Раздать ({formatMoney(stake, state.accountMode)})
              </button>
            </>
          ) : (
            <>
              {dealer[0]?.rank === 14 && insuranceWager === 0 && boxes.length === 1 && currentBox?.cards.length === 2 && canAfford(Math.max(25, Math.round(stake * 0.5))) && (
                <button type="button" className="apple-btn" style={{ padding: '0.48rem 1.1rem', borderColor: '#C89F53', color: '#E5C375' }} onClick={handleInsurance}>
                  Страховка 2:1
                </button>
              )}
              <button type="button" className="apple-btn apple-btn-emerald" style={{ padding: '0.48rem 1.35rem' }} onClick={handleHit}>
                Ещё
              </button>
              <button type="button" className="apple-btn apple-btn-primary" style={{ padding: '0.48rem 1.35rem' }} onClick={handleStand}>
                Хватит
              </button>
              <button type="button" className="apple-btn apple-btn-brass" style={{ padding: '0.48rem 1.35rem' }} disabled={!canDouble} onClick={handleDouble}>
                Удвоить ×2
              </button>
              <button type="button" className="apple-btn" style={{ padding: '0.48rem 1.25rem' }} disabled={!canSplit} onClick={handleSplit}>
                Сплит
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

/* ==========================================================================
   STITCH SCREEN 3 (`carta_6`): ТЕХАССКИЙ ХОЛДЕМ — ОВАЛЬНЫЙ ОРЕХОВЫЙ СТОЛ
   ========================================================================== */

interface HoldemSeat {
  id: string;
  name: string;
  roleTag: string;
  stackDisplay: number;
  isHuman: boolean;
  cards: Card[];
  committed: number;
  folded: boolean;
}

type HoldemStreet = 'idle' | 'preflop' | 'flop' | 'turn' | 'river' | 'showdown';

const TexasHoldemArena: React.FC<{ onOpenWallet: () => void }> = ({ onOpenWallet }) => {
  const { state, activeBalance, leagueStakes, placeWager, settlePayout } = useEconomy();
  const vpScale = useCardViewportScale();
  const mdDims = getScaledCardDims('md', vpScale);
  const [ante, setAnte] = useState(() => leagueStakes[1] ?? 100);
  const [dealerIdx, setDealerIdx] = useState(0);
  const [deck, setDeck] = useState<Card[]>([]);
  const [community, setCommunity] = useState<Card[]>([]);
  const [seats, setSeats] = useState<HoldemSeat[]>([]);
  const [pot, setPot] = useState(0);
  const [potAnimTick, setPotAnimTick] = useState(0);
  const [humanTotalWager, setHumanTotalWager] = useState(0);
  const [street, setStreet] = useState<HoldemStreet>('idle');
  const [isAllInActive, setIsAllInActive] = useState(false);
  const [aiReactions, setAiReactions] = useState<Record<string, string | null>>({});
  const [raiseSliderVal, setRaiseSliderVal] = useState<number>(200);
  const [winningFive, setWinningFive] = useState<string[]>([]);
  const [banner, setBanner] = useState<string>('');
  const [squeezeMode, setSqueezeMode] = useState(true);
  const [revealedPocket, setRevealedPocket] = useState<[boolean, boolean]>([true, true]);
  const [chipSweep, setChipSweep] = useState<'player' | 'opponent' | null>(null);

  const triggerReactions = (next: Record<string, string | null>) => {
    setAiReactions(next);
    window.setTimeout(() => setAiReactions({}), 2400);
  };

  const startHand = () => {
    if (!placeWager(ante, 'Техасский Холдем')) {
      setBanner('Недостаточно средств — пополните счёт в кошельке');
      return;
    }
    foley.chipStackClink(4);
    foley.shuffle();
    foley.dealCadence(6, 85);
    const d = shuffleCards(createDeck('52'));
    const nextD = (dealerIdx + 1) % 3;
    setDealerIdx(nextD);
    const roles: ('d' | 'sb' | 'bb')[] = ['d', 'sb', 'bb'];
    const initialSeats: HoldemSeat[] = [
      { id: 'you', name: 'Вы', roleTag: 'BTN', stackDisplay: activeBalance, isHuman: true, cards: [d.shift()!, d.shift()!], committed: ante, folded: false },
      { id: 'ai-1', name: 'Виктор', roleTag: roles[(0 - nextD + 3) % 3].toUpperCase(), stackDisplay: ante * 68, isHuman: false, cards: [d.shift()!, d.shift()!], committed: ante, folded: false },
      { id: 'ai-2', name: 'Елена', roleTag: roles[(1 - nextD + 3) % 3].toUpperCase(), stackDisplay: ante * 49, isHuman: false, cards: [d.shift()!, d.shift()!], committed: ante, folded: false },
      { id: 'ai-3', name: 'Марк', roleTag: roles[(2 - nextD + 3) % 3].toUpperCase(), stackDisplay: ante * 92, isHuman: false, cards: [d.shift()!, d.shift()!], committed: ante, folded: false },
    ];
    setDeck(d);
    setCommunity([]);
    setSeats(initialSeats);
    setPot(ante * 4);
    setPotAnimTick((t) => t + 1);
    setHumanTotalWager(ante);
    setRaiseSliderVal(ante * 3);
    setWinningFive([]);
    setIsAllInActive(false);
    setChipSweep(null);
    setRevealedPocket(squeezeMode ? [false, false] : [true, true]);
    setStreet('preflop');
    setBanner('');
    triggerReactions({ 'ai-1': 'Посмотрим флоп' });
  };

  const resolveShowdown = (curSeats: HoldemSeat[], board: Card[], curPot: number, curHumanWager: number) => {
    const active = curSeats.filter((s) => !s.folded);
    setRevealedPocket([true, true]);
    if (active.length === 1) {
      const sole = active[0];
      setStreet('showdown');
      if (sole.isHuman) {
        setChipSweep('player');
        foley.chipStackClink(5);
        setBanner(`Соперники сбросили • Вы забрали банк ${formatMoney(curPot, state.accountMode)}`);
        settlePayout(curPot, curHumanWager, 'Техасский Холдем', 'Победа без вскрытия');
      } else {
        setChipSweep('opponent');
        foley.chipStackClink(3);
        setBanner(`Банк забирает ${sole.name}`);
        settlePayout(0, curHumanWager, 'Техасский Холдем', 'Пас');
      }
      return;
    }

    const scored = active
      .map((s) => ({ seat: s, eval: evaluatePokerHand([...s.cards, ...board]) }))
      .sort((a, b) => b.eval.score - a.eval.score);

    const bestScore = scored[0].eval.score;
    const winners = scored.filter((x) => x.eval.score === bestScore);
    setWinningFive(scored[0].eval.bestFiveIds);
    setStreet('showdown');

    if (winners.some((w) => w.seat.isHuman)) {
      const share = Math.round(curPot / winners.length);
      setChipSweep('player');
      foley.chipStackClink(5);
      setBanner(`Победа: ${scored[0].eval.titleRu} • +${formatMoney(share, state.accountMode)}`);
      settlePayout(share, curHumanWager, 'Техасский Холдем', scored[0].eval.titleRu);
    } else {
      setChipSweep('opponent');
      foley.chipStackClink(3);
      setBanner(`${winners[0].seat.name}: ${winners[0].eval.titleRu}`);
      settlePayout(0, curHumanWager, 'Техасский Холдем', 'Шоудаун');
    }
  };

  const actOnStreet = (action: 'check' | 'raise' | 'allin' | 'fold') => {
    if (street === 'idle' || street === 'showdown') return;

    if (action === 'fold') {
      foley.cardSlide();
      const foldedSeats = seats.map((s) => (s.isHuman ? { ...s, folded: true } : s));
      setSeats(foldedSeats);
      resolveShowdown(foldedSeats, community, pot, humanTotalWager);
      return;
    }

    let addBet = 0;
    if (action === 'raise') {
      addBet = Math.min(Math.max(ante, raiseSliderVal), activeBalance);
    } else if (action === 'allin') {
      addBet = Math.min(Math.max(ante * 5, ante), activeBalance);
    }

    if (addBet > 0 && !placeWager(addBet, 'Техасский Холдем (Рейз)')) {
      addBet = 0;
    }
    if (addBet > 0) {
      foley.chipStackClink(action === 'allin' ? 5 : 3);
      setPotAnimTick((t) => t + 1);
    }
    if (action === 'allin') setIsAllInActive(true);

    let nextPot = pot + addBet;
    const nextHumanWager = humanTotalWager + addBet;
    const newReacts: Record<string, string | null> = {};

    const nextSeats = seats.map((s) => {
      if (s.isHuman) return { ...s, committed: s.committed + addBet };
      if (s.folded) return s;
      if (addBet > 0) {
        const highCard = Math.max(s.cards[0].rank, s.cards[1].rank);
        const paired = s.cards[0].rank === s.cards[1].rank;
        const boardEval = community.length >= 3 ? evaluatePokerHand([...s.cards, ...community]).categoryRank : 0;
        const keepPlaying = paired || boardEval >= 1 || highCard >= 12 || Math.random() < 0.44;
        if (!keepPlaying) {
          newReacts[s.id] = 'Слишком дорого, пас';
          return { ...s, folded: true };
        }
        newReacts[s.id] = action === 'allin' ? 'Колл до конца!' : 'Поддержу';
        nextPot += addBet;
        return { ...s, committed: s.committed + addBet, stackDisplay: Math.max(0, s.stackDisplay - addBet) };
      }
      if (Math.random() < 0.3) newReacts[s.id] = 'Чек';
      return s;
    });
    if (Object.keys(newReacts).length > 0) triggerReactions(newReacts);

    setSeats(nextSeats);
    setPot(nextPot);
    setHumanTotalWager(nextHumanWager);

    if (nextSeats.filter((s) => !s.isHuman && !s.folded).length === 0) {
      resolveShowdown(nextSeats, community, nextPot, nextHumanWager);
      return;
    }

    const d = [...deck];
    let nextBoard = [...community];
    foley.cardSnap();

    if (street === 'preflop') {
      nextBoard = [d.shift()!, d.shift()!, d.shift()!];
      setCommunity(nextBoard);
      setDeck(d);
      setStreet('flop');
    } else if (street === 'flop') {
      nextBoard = [...nextBoard, d.shift()!];
      setCommunity(nextBoard);
      setDeck(d);
      setStreet('turn');
    } else if (street === 'turn') {
      nextBoard = [...nextBoard, d.shift()!];
      setCommunity(nextBoard);
      setDeck(d);
      setStreet('river');
    } else if (street === 'river') {
      resolveShowdown(nextSeats, nextBoard, nextPot, nextHumanWager);
    }
  };

  const humanSeat = seats.find((s) => s.isHuman);
  const liveHumanEval = useMemo(() => {
    if (!humanSeat) return null;
    if (community.length < 3) {
      return humanSeat.cards[0].rank === humanSeat.cards[1].rank ? 'Карманная пара' : 'Карманная рука';
    }
    return evaluatePokerHand([...humanSeat.cards, ...community]).titleRu;
  }, [humanSeat, community]);

  const aiOpponents = seats.filter((s) => !s.isHuman);
  const slotLabels = ['Флоп', 'Флоп', 'Флоп', 'Тёрн', 'Ривер'];

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        minHeight: 'calc(100dvh - 72px)',
        gap: '0.45rem',
      }}
    >
      <TableStakeBar
        stake={ante}
        onChangeStake={(v) => {
          setAnte(v);
          setRaiseSliderVal(v * 3);
        }}
        locked={street !== 'idle' && street !== 'showdown'}
        potLabel={`Блайнды ${Math.max(10, Math.round(ante / 2))}/${ante} • Банк`}
        potAmount={street === 'idle' ? ante * 4 : pot}
        onOpenWallet={onOpenWallet}
        leftSlot={
          <button
            type="button"
            className="apple-btn"
            onClick={() => {
              foley.tap();
              setSqueezeMode((v) => {
                if (v) setRevealedPocket([true, true]);
                return !v;
              });
            }}
            style={{
              padding: '0.24rem 0.72rem',
              fontSize: '0.74rem',
              borderColor: squeezeMode ? '#C89F53' : undefined,
              color: squeezeMode ? '#E5C375' : '#A1AEA6',
              background: squeezeMode ? 'rgba(200, 159, 83, 0.16)' : undefined,
            }}
            title="Включить или выключить 3D-подсматривание карманных карт за уголок"
          >
            3D-подсмотр {squeezeMode ? '✓' : ''}
          </button>
        }
      />

      {/* Dramatic Cinema Spotlight Vignette during All-In or Showdown */}
      <div className="cinema-vignette" style={{ opacity: isAllInActive || street === 'showdown' ? 1 : 0 }} />

      {/* Main Poker Salon Arena — Two-Layer 3D Leather + Walnut Oval Fitting 100% Inside One Screen */}
      <div style={{ position: 'relative', zIndex: 20, flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '0.15rem 0' }}>
        {/* Upper Arc: 3 Translucent Opponent Plaques */}
        <div
          style={{
            position: 'relative',
            zIndex: 20,
            width: '100%',
            maxWidth: 940,
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            alignItems: 'end',
            gap: '1rem',
            marginBottom: -20,
            padding: '0 1.5rem',
          }}
        >
          {(aiOpponents.length > 0
            ? aiOpponents
            : [
                { id: 'p1', name: 'Виктор', roleTag: 'D', stackDisplay: ante * 68, cards: [], folded: false },
                { id: 'p2', name: 'Елена', roleTag: 'SB', stackDisplay: ante * 49, cards: [], folded: false },
                { id: 'p3', name: 'Марк', roleTag: 'BB', stackDisplay: ante * 92, cards: [], folded: false },
              ]
          ).map((ai, idx) => (
            <div
              key={ai.id}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 4,
                transform: idx === 1 ? 'translateY(0px)' : 'translateY(14px)',
                opacity: ai.folded ? 0.45 : 1,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', marginBottom: -8 }}>
                {ai.cards.length === 2 ? (
                  ai.cards.map((c, ci) => (
                    <div key={c.id} style={{ marginLeft: ci === 0 ? 0 : -18, transform: `rotate(${ci === 0 ? -6 : 6}deg)` }}>
                      <PlayingCard
                        card={c}
                        faceUp={street === 'showdown' && !ai.folded}
                        backId={state.equippedBack}
                        size="xs"
                        highlighted={winningFive.includes(c.id)}
                        locale={state.indexLocale}
                        fourColor={state.fourColorDeck}
                      />
                    </div>
                  ))
                ) : (
                  <>
                    <div style={{ transform: 'rotate(-6deg)' }}>
                      <PlayingCard card={{ id: `d-${idx}-1`, suit: 'spades', rank: 14 }} faceUp={false} backId={state.equippedBack} size="xs" dealFrom="none" />
                    </div>
                    <div style={{ marginLeft: -18, transform: 'rotate(6deg)' }}>
                      <PlayingCard card={{ id: `d-${idx}-2`, suit: 'spades', rank: 13 }} faceUp={false} backId={state.equippedBack} size="xs" dealFrom="none" />
                    </div>
                  </>
                )}
              </div>

              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  padding: '0.24rem 0.78rem 0.24rem 0.3rem',
                  borderRadius: 9999,
                  background: 'rgba(14, 31, 24, 0.92)',
                  backdropFilter: 'blur(10px)',
                  border: '1px solid rgba(200, 159, 83, 0.28)',
                  boxShadow: '0 8px 18px rgba(0,0,0,0.48)',
                }}
              >
                <OpponentAvatar
                  name={ai.name}
                  size={34}
                  active={!ai.folded && street !== 'idle' && street !== 'showdown'}
                  reaction={aiReactions[ai.id] ?? null}
                />
                <PokerMarker
                  kind={(ai.roleTag.toLowerCase() as 'd' | 'sb' | 'bb') || 'd'}
                  size={24}
                  layoutId={`holdem-marker-${ai.roleTag.toLowerCase()}`}
                />
                <span style={{ fontSize: '0.82rem', fontWeight: 500, color: '#FAF6EE' }}>{ai.name}</span>
                <span className="font-mono tabular" style={{ fontSize: '0.76rem', color: '#A1AEA6' }}>
                  {ai.folded ? 'Пас' : formatMoney(ai.stackDisplay, state.accountMode)}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Two-Layer 3D Poker Table Rail: Padded Italian Saddle Leather + Polished Walnut Burl */}
        <div className="poker-leather-bolster" style={{ width: '100%', maxWidth: 1200 }}>
          <div className="walnut-rail">
            <div
              className="poker-oval-felt"
              style={{
                padding: '2.05rem 2.4rem 2.35rem',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.85rem',
              }}
            >
            {/* 5 Community Card Slots */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
              {[0, 1, 2, 3, 4].map((slot) => {
                const card = community[slot];
                if (!card) {
                  return (
                    <div
                      key={slot}
                      style={{
                        width: mdDims.w,
                        height: mdDims.h,
                        borderRadius: mdDims.radius,
                        border: '1px solid rgba(200, 159, 83, 0.24)',
                        background: 'rgba(12, 24, 19, 0.24)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'rgba(161, 174, 166, 0.55)',
                        fontSize: '0.78rem',
                      }}
                    >
                      {slotLabels[slot]}
                    </div>
                  );
                }
                return (
                  <PlayingCard
                    key={card.id}
                    card={card}
                    faceUp
                    size="md"
                    dealIndex={slot}
                    dealFrom="deck"
                    highlighted={winningFive.includes(card.id)}
                    locale={state.indexLocale}
                    fourColor={state.fourColorDeck}
                  />
                );
              })}
            </div>

            {/* Real Flying Paulson Clay Chip Stack + All-In Brass Plaque */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.9rem' }}>
              <ClayChipStack
                amount={street === 'idle' ? ante * 4 : pot}
                chipSize={32}
                flyFrom="bottom"
                sweepTo={chipSweep}
                animateKey={potAnimTick}
                label={`Банк: ${formatMoney(street === 'idle' ? ante * 4 : pot, state.accountMode)}`}
              />
              {isAllInActive && <PokerMarker kind="allin" size={30} />}
            </div>

            {banner && (
              <div style={{ fontSize: '0.84rem', color: '#C89F53', fontWeight: 500, textAlign: 'center' }}>
                {banner}
              </div>
            )}
            </div>
          </div>
        </div>

        {/* Bottom Center: Player's 2 Pocket Cards Overlapping Oval Rail */}
        <div
          style={{
            position: 'relative',
            zIndex: 25,
            marginTop: -44,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '0.4rem',
          }}
        >
          {humanSeat ? (
            <>
              <div style={{ display: 'flex', alignItems: 'center' }}>
                {humanSeat.cards.map((c, idx) => {
                  const isRevealed = !squeezeMode || revealedPocket[idx] || street === 'showdown';
                  return (
                    <div
                      key={c.id}
                      style={{
                        marginLeft: idx === 0 ? 0 : -14,
                        transform: `rotate(${idx === 0 ? -5 : 5}deg)`,
                        zIndex: idx + 1,
                      }}
                    >
                      <SqueezeCard
                        card={c}
                        revealed={isRevealed}
                        onReveal={() =>
                          setRevealedPocket((prev) => (idx === 0 ? [true, prev[1]] : [prev[0], true]))
                        }
                        backId={state.equippedBack}
                        size="md"
                        dealIndex={idx}
                        dealFrom="bottom"
                        highlighted={winningFive.includes(c.id)}
                        locale={state.indexLocale}
                        fourColor={state.fourColorDeck}
                      />
                    </div>
                  );
                })}
              </div>
              {liveHumanEval && (
                <div
                  style={{
                    padding: '3px 14px',
                    borderRadius: 9999,
                    background: 'rgba(14, 31, 24, 0.92)',
                    border: '1px solid rgba(200, 159, 83, 0.45)',
                    color: '#C89F53',
                    fontSize: '0.76rem',
                    fontWeight: 600,
                  }}
                >
                  {!squeezeMode || (revealedPocket[0] && revealedPocket[1]) || street === 'showdown'
                    ? liveHumanEval
                    : 'Потяните уголок карт или кликните, чтобы открыть'}
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>

      {/* Sleek Frosted-Glass Apple Action Dock Along Bottom Edge */}
      <div style={{ position: 'relative', zIndex: 25, display: 'flex', justifyContent: 'center', marginTop: '0.25rem' }}>
        <div
          style={{
            display: 'inline-flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.65rem',
            padding: '0.55rem 1.15rem',
            borderRadius: 9999,
            background: 'rgba(14, 31, 24, 0.88)',
            backdropFilter: 'blur(14px)',
            border: '1px solid var(--border-subtle)',
            boxShadow: '0 18px 40px rgba(0,0,0,0.45)',
          }}
        >
          {street === 'idle' || street === 'showdown' ? (
            <button type="button" className="apple-btn apple-btn-brass" style={{ padding: '0.5rem 1.65rem' }} onClick={startHand}>
              Раздать Холдем ({formatMoney(ante, state.accountMode)})
            </button>
          ) : (
            <>
              <button type="button" className="apple-btn" onClick={() => actOnStreet('fold')}>
                Пас
              </button>
              <button type="button" className="apple-btn apple-btn-emerald" onClick={() => actOnStreet('check')}>
                Чек / Колл {formatMoney(ante, state.accountMode)}
              </button>

              {/* Horizontal Gold Raise Slider Capsule */}
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.7rem',
                  padding: '4px 6px 4px 14px',
                  borderRadius: 9999,
                  background: 'rgba(12, 24, 19, 0.7)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <input
                  type="range"
                  className="raise-slider"
                  min={ante}
                  max={Math.max(ante * 8, ante)}
                  step={ante}
                  value={raiseSliderVal}
                  onChange={(e) => setRaiseSliderVal(Number(e.target.value))}
                  style={{ width: 96 }}
                />
                <button
                  type="button"
                  className="apple-btn apple-btn-brass"
                  disabled={activeBalance < raiseSliderVal}
                  onClick={() => actOnStreet('raise')}
                  style={{ padding: '0.38rem 0.95rem' }}
                >
                  Рейз {formatMoney(raiseSliderVal, state.accountMode)}
                </button>
              </div>

              <button
                type="button"
                className="apple-btn apple-btn-primary"
                disabled={activeBalance <= 0}
                onClick={() => actOnStreet('allin')}
              >
                Ва-банк
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

/* ==========================================================================
   7. ПЯТИКАРТОЧНЫЙ ДРО-ПОКЕР
   ========================================================================== */

const FiveCardDrawArena: React.FC<{ onOpenWallet: () => void }> = ({ onOpenWallet }) => {
  const { state, leagueStakes, canAfford, placeWager, settlePayout } = useEconomy();
  const [stake, setStake] = useState(() => leagueStakes[0] ?? 100);
  const [wagered, setWagered] = useState(0);
  const [deck, setDeck] = useState<Card[]>([]);
  const [pHand, setPHand] = useState<Card[]>([]);
  const [aHand, setAHand] = useState<Card[]>([]);
  const [discardIds, setDiscardIds] = useState<Set<string>>(new Set());
  const [phase, setPhase] = useState<'idle' | 'draw' | 'bet2' | 'showdown'>('idle');
  const [banner, setBanner] = useState('Нажмите «Сдать 5 карт» для начала раздачи');

  const deal = () => {
    if (!placeWager(stake, 'Дро-Покер')) return;
    foley.shuffle();
    const d = shuffleCards(createDeck('52'));
    setPHand(d.slice(0, 5));
    setAHand(d.slice(5, 10));
    setDeck(d.slice(10));
    setDiscardIds(new Set());
    setWagered(stake);
    setPhase('draw');
    setBanner('Отметьте карты для обмена и нажмите «Обменять»');
  };

  const toggleDiscard = (id: string) => {
    if (phase !== 'draw') return;
    foley.tap();
    setDiscardIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const performDraw = () => {
    if (phase !== 'draw') return;
    foley.cardSnap();
    const d = [...deck];
    const nextP = pHand.map((c) => (discardIds.has(c.id) ? d.shift()! : c));
    const rankCounts = new Map<number, number>();
    for (const c of aHand) rankCounts.set(c.rank, (rankCounts.get(c.rank) ?? 0) + 1);
    const nextA = aHand.map((c) => ((rankCounts.get(c.rank) ?? 0) >= 2 || c.rank === 14 ? c : d.shift()!));

    setPHand(nextP);
    setAHand(nextA);
    setDeck(d);
    setDiscardIds(new Set());
    setPhase('bet2');
    setBanner(`${evaluateFiveCards(nextP).titleRu} • Чек или Повысить ×2`);
  };

  const showdown = (extraRaise: number) => {
    let totalWager = wagered;
    if (extraRaise > 0 && placeWager(extraRaise, 'Дро-Покер (Рейз)')) {
      totalWager += extraRaise;
    }
    foley.cardSnap();
    const pEv = evaluateFiveCards(pHand);
    const aEv = evaluateFiveCards(aHand);
    setPhase('showdown');

    if (pEv.score > aEv.score) {
      const win = totalWager * 2;
      setBanner(`Победа: ${pEv.titleRu} > ${aEv.titleRu} (+${formatMoney(win, state.accountMode)})`);
      settlePayout(win, totalWager, 'Пятикарточный Дро-Покер', pEv.titleRu);
    } else if (pEv.score === aEv.score) {
      setBanner(`Ничья: ${pEv.titleRu}`);
      settlePayout(totalWager, totalWager, 'Пятикарточный Дро-Покер', 'Ничья');
    } else {
      setBanner(`У соперника ${aEv.titleRu}`);
      settlePayout(0, totalWager, 'Пятикарточный Дро-Покер', 'Поражение');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
      <TableStakeBar
        stake={stake}
        onChangeStake={setStake}
        locked={phase === 'draw' || phase === 'bet2'}
        potAmount={phase === 'idle' ? stake * 2 : wagered * 2}
        onOpenWallet={onOpenWallet}
      />

      <div className="felt-arena" style={{ padding: '1.6rem', minHeight: 500, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignItems: 'center', gap: '1.2rem' }}>
        <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center', minHeight: 104, zIndex: 2 }}>
          {aHand.map((c, idx) => (
            <PlayingCard
              key={c.id}
              card={c}
              faceUp={phase === 'showdown'}
              backId={state.equippedBack}
              size="sm"
              dealIndex={idx}
              locale={state.indexLocale}
              fourColor={state.fourColorDeck}
            />
          ))}
        </div>

        <div style={{ fontSize: '0.88rem', color: 'rgba(250,246,238,0.9)', textAlign: 'center', zIndex: 2 }}>
          {banner}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.9rem', zIndex: 2 }}>
          <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', justifyContent: 'center' }}>
            {pHand.map((c, idx) => {
              const marked = discardIds.has(c.id);
              return (
                <PlayingCard
                  key={c.id}
                  card={c}
                  faceUp
                  size="lg"
                  dealIndex={idx}
                  selected={marked}
                  playable={phase === 'draw'}
                  locale={state.indexLocale}
                  fourColor={state.fourColorDeck}
                  onClick={phase === 'draw' ? () => toggleDiscard(c.id) : undefined}
                  badge={phase === 'draw' && marked ? 'ОБМЕН' : undefined}
                />
              );
            })}
          </div>

          <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', justifyContent: 'center' }}>
            {(phase === 'idle' || phase === 'showdown') && (
              <button type="button" className="apple-btn apple-btn-brass" onClick={deal}>
                Сдать 5 карт ({formatMoney(stake, state.accountMode)})
              </button>
            )}
            {phase === 'draw' && (
              <button type="button" className="apple-btn apple-btn-emerald" onClick={performDraw}>
                <IconCheck size={15} />
                {discardIds.size === 0 ? 'Оставить все карты' : `Обменять (${discardIds.size})`}
              </button>
            )}
            {phase === 'bet2' && (
              <>
                <button type="button" className="apple-btn apple-btn-emerald" onClick={() => showdown(0)}>
                  Вскрыть
                </button>
                <button type="button" className="apple-btn apple-btn-brass" disabled={!canAfford(wagered)} onClick={() => showdown(wagered)}>
                  Удвоить (+{formatMoney(wagered, state.accountMode)})
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ==========================================================================
   STITCH SCREEN 5 (`carta_3`): БАККАРА ПУНТО БАНКО — БОРДОВЫЙ САЛОН МОНТЕ-КАРЛО
   ========================================================================== */

type BaccaratBetType = 'player' | 'tie' | 'banker' | 'pair';

function baccaratVal(c: Card): number {
  if (c.rank === 14) return 1;
  if (c.rank >= 10) return 0;
  return c.rank;
}

function baccaratSum(cards: Card[]): number {
  return cards.reduce((acc, c) => acc + baccaratVal(c), 0) % 10;
}

const BaccaratArena: React.FC<{ onOpenWallet: () => void }> = ({ onOpenWallet }) => {
  const { state, leagueStakes, placeWager, settlePayout } = useEconomy();
  const [stake, setStake] = useState(() => leagueStakes[1] ?? 100);
  const [betTarget, setBetTarget] = useState<BaccaratBetType>('player');
  const [pCards, setPCards] = useState<Card[]>(() => [
    { id: 'init-bc-p1', suit: 'clubs', rank: 8 },
    { id: 'init-bc-p2', suit: 'diamonds', rank: 13 },
  ]);
  const [bCards, setBCards] = useState<Card[]>(() => [
    { id: 'init-bc-b1', suit: 'spades', rank: 6 },
    { id: 'init-bc-b2', suit: 'spades', rank: 10 },
  ]);
  const [history, setHistory] = useState<('И' | 'Б' | 'Н')[]>(['И', 'Б', 'Б', 'Н', 'И', 'И', 'Б', 'И', 'Н', 'И']);
  const [banner, setBanner] = useState<string>('');
  const [squeezeMode, setSqueezeMode] = useState(true);
  const [peeledIds, setPeeledIds] = useState<Set<string>>(() => new Set(['init-bc-p1', 'init-bc-p2']));
  const [chipSweep, setChipSweep] = useState<'player' | 'opponent' | null>(null);
  const [coupSeq, setCoupSeq] = useState(0);
  const [pendingCoup, setPendingCoup] = useState<{
    payout: number;
    stakeAmt: number;
    pTot: number;
    bTot: number;
    resCode: 'И' | 'Б' | 'Н';
  } | null>(null);

  const finalizeBaccaratCoup = (info: {
    payout: number;
    stakeAmt: number;
    pTot: number;
    bTot: number;
    resCode: 'И' | 'Б' | 'Н';
  }) => {
    setPendingCoup(null);
    setHistory((h) => [...h.slice(-9), info.resCode]);
    settlePayout(info.payout, info.stakeAmt, 'Баккара Пунто Банко', `Игрок ${info.pTot} : ${info.bTot} Банкир`);
    setChipSweep(info.payout > info.stakeAmt ? 'player' : info.payout === 0 ? 'opponent' : null);
    foley.chipStackClink(info.payout > info.stakeAmt ? 4 : 2);
    setBanner(
      info.payout > info.stakeAmt
        ? `Выигрыш ${formatMoney(info.payout, state.accountMode)}`
        : info.payout === info.stakeAmt
          ? 'Ничья — возврат ставки'
          : `Банкир ${info.bTot} : ${info.pTot} Игрок`
    );
  };

  const handleRevealBaccaratCard = (cardId: string) => {
    setPeeledIds((prev) => {
      const next = new Set(prev);
      next.add(cardId);
      if (pendingCoup && pCards.every((c) => next.has(c.id))) {
        window.setTimeout(() => finalizeBaccaratCoup(pendingCoup), 120);
      }
      return next;
    });
  };

  const revealAllBaccarat = () => {
    foley.cardSnap();
    setPeeledIds(new Set(pCards.map((c) => c.id)));
    if (pendingCoup) finalizeBaccaratCoup(pendingCoup);
  };

  const dealCoup = () => {
    if (pendingCoup) {
      revealAllBaccarat();
      return;
    }
    if (!placeWager(stake, 'Баккара')) return;
    foley.chipStackClink(3);
    foley.shuffle();
    foley.dealCadence(4, 90);
    setChipSweep(null);
    setCoupSeq((s) => s + 1);
    const shoe = createShoe(2, '52');
    const p: Card[] = [shoe.shift()!, shoe.shift()!];
    const b: Card[] = [shoe.shift()!, shoe.shift()!];

    let pTot = baccaratSum(p);
    let bTot = baccaratSum(b);

    if (pTot < 8 && bTot < 8) {
      let pThird: Card | null = null;
      if (pTot <= 5) {
        pThird = shoe.shift()!;
        p.push(pThird);
      }
      if (!pThird) {
        if (bTot <= 5) b.push(shoe.shift()!);
      } else {
        const pt = baccaratVal(pThird);
        const drawBanker =
          bTot <= 2 ||
          (bTot === 3 && pt !== 8) ||
          (bTot === 4 && pt >= 2 && pt <= 7) ||
          (bTot === 5 && pt >= 4 && pt <= 7) ||
          (bTot === 6 && (pt === 6 || pt === 7));
        if (drawBanker) b.push(shoe.shift()!);
      }
    }

    pTot = baccaratSum(p);
    bTot = baccaratSum(b);
    setPCards(p);
    setBCards(b);

    const resCode: 'И' | 'Б' | 'Н' = pTot > bTot ? 'И' : bTot > pTot ? 'Б' : 'Н';
    let payout = 0;
    const anyPair = p[0].rank === p[1].rank || b[0].rank === b[1].rank;

    if (betTarget === 'player' && pTot > bTot) payout = stake * 2;
    else if (betTarget === 'banker' && bTot > pTot) payout = Math.round(stake * 1.95);
    else if (betTarget === 'tie' && pTot === bTot) payout = stake * 9;
    else if ((betTarget === 'player' || betTarget === 'banker') && pTot === bTot) payout = stake;
    else if (betTarget === 'pair' && anyPair) payout = stake * 12;

    const info = { payout, stakeAmt: stake, pTot, bTot, resCode };
    if (squeezeMode) {
      setPeeledIds(new Set());
      setPendingCoup(info);
      setBanner('Потяните уголки карт PUNTO (или нажмите «Открыть куш»)');
    } else {
      setPeeledIds(new Set(p.map((c) => c.id)));
      finalizeBaccaratCoup(info);
    }
  };

  const allPuntoRevealed = !squeezeMode || !pendingCoup || pCards.every((c) => peeledIds.has(c.id));
  const pTot = baccaratSum(pCards);
  const bTot = baccaratSum(bCards);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
      <TableStakeBar
        stake={stake}
        onChangeStake={setStake}
        locked={Boolean(pendingCoup)}
        onOpenWallet={onOpenWallet}
        leftSlot={
          <button
            type="button"
            className="apple-btn"
            onClick={() => {
              foley.tap();
              setSqueezeMode((v) => {
                if (v && pendingCoup) revealAllBaccarat();
                return !v;
              });
            }}
            style={{
              padding: '0.24rem 0.72rem',
              fontSize: '0.74rem',
              borderColor: squeezeMode ? '#C89F53' : undefined,
              color: squeezeMode ? '#E5C375' : '#A1AEA6',
              background: squeezeMode ? 'rgba(200, 159, 83, 0.16)' : undefined,
            }}
          >
            3D-подсмотр {squeezeMode ? '✓' : ''}
          </button>
        }
      />

      {/* Deep Velvet Burgundy-and-Obsidian Baize Table (Exact Stitch carta_3) */}
      <div
        className="burgundy-arena"
        style={{
          padding: '1.6rem 2.2rem 1.8rem',
          minHeight: 600,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '1.4rem',
        }}
      >
        {/* Top Bead Road History Strip */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            padding: '0.35rem 1rem',
            borderRadius: 9999,
            background: 'rgba(22, 23, 26, 0.55)',
            border: '1px solid rgba(200, 159, 83, 0.25)',
            zIndex: 2,
          }}
        >
          {history.map((h, i) => (
            <span
              key={i}
              style={{
                width: 24,
                height: 24,
                borderRadius: 9999,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '0.72rem',
                fontWeight: 600,
                background: h === 'И' ? '#2E7D5B' : h === 'Б' ? '#C8232C' : '#C89F53',
                color: h === 'Н' ? '#16171A' : '#FAF6EE',
                boxShadow: i === history.length - 1 ? '0 0 0 2px #C89F53' : 'none',
              }}
            >
              {h}
            </span>
          ))}
        </div>

        {/* Symmetrical Presentation Zones: PUNTO • ИГРОК | Gold Line | BANCO • БАНКИР */}
        <div
          style={{
            width: '100%',
            maxWidth: 820,
            display: 'grid',
            gridTemplateColumns: '1fr auto 1fr',
            alignItems: 'center',
            gap: '2.2rem',
            zIndex: 2,
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.1rem' }}>
            <div
              className="font-display"
              style={{
                padding: '0.28rem 1.1rem',
                borderRadius: 9999,
                background: 'rgba(22, 23, 26, 0.55)',
                border: pTot >= bTot ? '1px solid rgba(200, 159, 83, 0.55)' : '1px solid rgba(200, 159, 83, 0.22)',
                color: pTot >= bTot ? '#C89F53' : '#FAF6EE',
                fontSize: '0.84rem',
                letterSpacing: '0.06em',
              }}
            >
              PUNTO • ИГРОК ({allPuntoRevealed ? pTot : '?'})
            </div>
            <div style={{ display: 'flex', gap: '0.7rem', justifyContent: 'center' }}>
              {pCards.map((c, idx) => (
                <div key={c.id + idx} style={{ transform: `rotate(${idx === 0 ? -2 : 2}deg)` }}>
                  <SqueezeCard
                    card={c}
                    revealed={!squeezeMode || !pendingCoup || peeledIds.has(c.id)}
                    onReveal={() => handleRevealBaccaratCard(c.id)}
                    backId={state.equippedBack}
                    size="lg"
                    dealIndex={idx}
                    dealFrom="deck"
                    highlighted={allPuntoRevealed && pTot > bTot}
                    locale={state.indexLocale}
                    fourColor={state.fourColorDeck}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Thin Vertical Gold Dividing Line + Physical Sweeping Clay Chip Stack */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.7rem' }}>
            <div style={{ width: 1, height: 112, background: 'rgba(200, 159, 83, 0.3)' }} />
            <ClayChipStack
              amount={stake}
              chipSize={30}
              flyFrom="bottom"
              sweepTo={chipSweep}
              animateKey={coupSeq}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.1rem' }}>
            <div
              className="font-display"
              style={{
                padding: '0.28rem 1.1rem',
                borderRadius: 9999,
                background: 'rgba(22, 23, 26, 0.55)',
                border: allPuntoRevealed && bTot > pTot ? '1px solid rgba(200, 159, 83, 0.55)' : '1px solid rgba(200, 159, 83, 0.22)',
                color: allPuntoRevealed && bTot > pTot ? '#C89F53' : '#FAF6EE',
                fontSize: '0.84rem',
                letterSpacing: '0.06em',
              }}
            >
              BANCO • БАНКИР ({allPuntoRevealed ? bTot : '?'})
            </div>
            <div style={{ display: 'flex', gap: '0.7rem', justifyContent: 'center' }}>
              {bCards.map((c, idx) => (
                <div key={c.id + idx} style={{ transform: `rotate(${idx === 0 ? -2 : 2}deg)` }}>
                  <PlayingCard
                    card={c}
                    faceUp={allPuntoRevealed}
                    backId={state.equippedBack}
                    size="lg"
                    dealIndex={idx + 2}
                    dealFrom="deck"
                    highlighted={allPuntoRevealed && bTot > pTot}
                    locale={state.indexLocale}
                    fourColor={state.fourColorDeck}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Lower Table: 3 Wide Glass-and-Gold Sector Cards + Side Pill + Раздать куш */}
        <div style={{ width: '100%', maxWidth: 820, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem', zIndex: 2 }}>
          {banner && (
            <div style={{ fontSize: '0.86rem', color: '#C89F53', fontWeight: 600 }}>{banner}</div>
          )}

          <div style={{ width: '100%', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: '0.75rem' }}>
            {(
              [
                { id: 'player' as BaccaratBetType, label: 'Игрок • 1:1' },
                { id: 'tie' as BaccaratBetType, label: 'Ничья • 8:1' },
                { id: 'banker' as BaccaratBetType, label: 'Банкир • 0.95:1' },
              ] as const
            ).map((sec) => {
              const active = betTarget === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => {
                    foley.tap();
                    setBetTarget(sec.id);
                  }}
                  style={{
                    flex: '1 1 180px',
                    padding: '0.8rem 1.2rem',
                    borderRadius: 16,
                    background: active ? 'rgba(22, 23, 26, 0.7)' : 'rgba(22, 23, 26, 0.45)',
                    border: active ? '1.5px solid #C89F53' : '1px solid rgba(200, 159, 83, 0.25)',
                    color: '#FAF6EE',
                    fontSize: '0.88rem',
                    fontWeight: 500,
                    cursor: 'pointer',
                    transition: 'border-color 130ms ease',
                  }}
                >
                  {sec.label}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                foley.tap();
                setBetTarget('pair');
              }}
              style={{
                padding: '0.6rem 1.05rem',
                borderRadius: 9999,
                background: 'rgba(22, 23, 26, 0.45)',
                border: betTarget === 'pair' ? '1.5px solid #C89F53' : '1px solid rgba(200, 159, 83, 0.25)',
                color: betTarget === 'pair' ? '#FAF6EE' : '#A1AEA6',
                fontSize: '0.78rem',
                cursor: 'pointer',
              }}
            >
              Пара • 11:1
            </button>
          </div>

          <button
            type="button"
            className="apple-btn apple-btn-brass"
            style={{ padding: '0.62rem 2.4rem', fontSize: '0.88rem' }}
            onClick={dealCoup}
          >
            {pendingCoup ? 'Открыть куш' : 'Раздать куш'}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ==========================================================================
   9. БОЛЬШЕ — МЕНЬШЕ (HI-LO)
   ========================================================================== */

const HiLoArena: React.FC<{ onOpenWallet: () => void }> = ({ onOpenWallet }) => {
  const { state, leagueStakes, placeWager, settlePayout } = useEconomy();
  const [stake, setStake] = useState(() => leagueStakes[0] ?? 100);
  const [deck, setDeck] = useState<Card[]>(() => shuffleCards(createDeck('52')));
  const [current, setCurrent] = useState<Card>(() => shuffleCards(createDeck('52'))[0]);
  const [history, setHistory] = useState<Card[]>([]);
  const [activePot, setActivePot] = useState(0);
  const [initialBet, setInitialBet] = useState(0);
  const [streak, setStreak] = useState(0);
  const [banner, setBanner] = useState('Угадайте старшинство или масть следующей карты');

  const startSeries = () => {
    if (!placeWager(stake, 'Hi-Lo')) return;
    foley.cardSnap();
    const d = shuffleCards(createDeck('52'));
    const first = d.shift()!;
    setDeck(d);
    setCurrent(first);
    setHistory([first]);
    setActivePot(stake);
    setInitialBet(stake);
    setStreak(0);
    setBanner(`Открыта ${getCardFullNameRu(first)}`);
  };

  const higherCount = 14 - current.rank;
  const lowerCount = current.rank - 2;
  const multHigher = higherCount > 0 ? Math.max(1.12, Math.round((12.4 / higherCount) * 100) / 100) : 0;
  const multLower = lowerCount > 0 ? Math.max(1.12, Math.round((12.4 / lowerCount) * 100) / 100) : 0;

  const guess = (kind: 'higher' | 'lower' | 'red' | 'black' | typeof SUITS[number]) => {
    if (activePot <= 0) return;
    const d = deck.length > 4 ? [...deck] : shuffleCards(createDeck('52'));
    const next = d.shift()!;
    setDeck(d);
    setCurrent(next);
    setHistory((h) => [next, ...h].slice(0, 8));

    let won = false;
    let mult = 1;
    if (kind === 'higher') { won = next.rank > current.rank; mult = multHigher; }
    else if (kind === 'lower') { won = next.rank < current.rank; mult = multLower; }
    else if (kind === 'red') { won = isRedSuit(next.suit); mult = 1.94; }
    else if (kind === 'black') { won = !isRedSuit(next.suit); mult = 1.94; }
    else { won = next.suit === kind; mult = 3.8; }

    if (won) {
      foley.cardSnap();
      const newPot = Math.round(activePot * mult);
      setActivePot(newPot);
      setStreak((s) => s + 1);
      setBanner(`Верно! В банке ${formatMoney(newPot, state.accountMode)}`);
    } else {
      foley.cardSlide();
      settlePayout(0, initialBet, 'Больше — Меньше', 'Срыв серии');
      setActivePot(0);
      setStreak(0);
      setBanner(`Выпала ${getCardFullNameRu(next)} — серия окончена`);
    }
  };

  const cashOut = () => {
    if (activePot <= 0) return;
    settlePayout(activePot, initialBet, 'Больше — Меньше', `Серия ×${streak}`);
    setBanner(`Вы забрали ${formatMoney(activePot, state.accountMode)}`);
    setActivePot(0);
    setStreak(0);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
      <TableStakeBar
        stake={stake}
        onChangeStake={setStake}
        locked={activePot > 0}
        potLabel={activePot > 0 ? `Кэшаут (×${streak})` : 'Ставка'}
        potAmount={activePot > 0 ? activePot : stake}
        onOpenWallet={onOpenWallet}
      />

      <div className="burgundy-arena" style={{ padding: '1.6rem', minHeight: 500, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignItems: 'center', gap: '1.2rem' }}>
        <div style={{ fontSize: '0.86rem', color: 'rgba(250,246,238,0.9)', zIndex: 2 }}>{banner}</div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1.8rem', flexWrap: 'wrap', justifyContent: 'center', zIndex: 2 }}>
          <PlayingCard
            key={current.id}
            card={current}
            faceUp
            size="xl"
            highlighted={activePot > 0}
            locale={state.indexLocale}
            fourColor={state.fourColorDeck}
          />
          {history.length > 1 && (
            <div style={{ display: 'flex', gap: '0.35rem' }}>
              {history.slice(1, 6).map((c, idx) => (
                <PlayingCard key={c.id + idx} card={c} faceUp size="xs" dealFrom="none" locale={state.indexLocale} fourColor={state.fourColorDeck} />
              ))}
            </div>
          )}
        </div>

        {activePot <= 0 ? (
          <button type="button" className="apple-btn apple-btn-brass" style={{ padding: '0.55rem 2rem', zIndex: 2 }} onClick={startSeries}>
            Начать серию ({formatMoney(stake, state.accountMode)})
          </button>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.7rem', zIndex: 2 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'center' }}>
              <button type="button" className="apple-btn" disabled={higherCount <= 0} onClick={() => guess('higher')}>
                Старше ×{multHigher}
              </button>
              <button type="button" className="apple-btn" disabled={lowerCount <= 0} onClick={() => guess('lower')}>
                Младше ×{multLower}
              </button>
              <button type="button" className="apple-btn apple-btn-primary" onClick={() => guess('red')}>
                Красная ×1.94
              </button>
              <button type="button" className="apple-btn" onClick={() => guess('black')}>
                Чёрная ×1.94
              </button>
              {SUITS.map((s) => (
                <button
                  key={s}
                  type="button"
                  className="apple-btn"
                  onClick={() => guess(s)}
                  style={{ background: '#FAF6EE', color: '#16171A' }}
                >
                  <SuitPip suit={s} size={14} fourColor={state.fourColorDeck} />
                  <span>×3.8</span>
                </button>
              ))}
            </div>
            {streak > 0 && (
              <button type="button" className="apple-btn apple-btn-emerald" onClick={cashOut}>
                Забрать {formatMoney(activePot, state.accountMode)}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export const CasinoAndPokerGames: React.FC<GameTableProps> = ({ gameId, onOpenWallet }) => {
  if (gameId === 'blackjack-21') return <BlackjackArena onOpenWallet={onOpenWallet} />;
  if (gameId === 'texas-holdem') return <TexasHoldemArena onOpenWallet={onOpenWallet} />;
  if (gameId === 'five-card-draw') return <FiveCardDrawArena onOpenWallet={onOpenWallet} />;
  if (gameId === 'baccarat') return <BaccaratArena onOpenWallet={onOpenWallet} />;
  return <HiLoArena onOpenWallet={onOpenWallet} />;
};

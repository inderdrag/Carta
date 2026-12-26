import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useEffects } from '../components/Effects';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import {
  Card,
  Rank,
  SUIT_NAMES_RU,
  Suit,
  createDeck,
  formatRankIndex,
  getCardFullNameRu,
  getRankNameRu,
  shuffleCards,
} from '../core/cards';
import { foley } from '../core/audio';
import { formatMoney, useEconomy } from '../core/economy';
import { GameTableProps } from '../core/gameCatalog';
import { PlayingCard } from '../components/cards/PlayingCard';
import { OpponentAvatar, PhysicalDiscardPile, VolumetricDeck } from '../components/table/TableRealism';
import { IconRefresh, IconShield, IconTrophy, SuitPip } from '../components/icons/Icons';
import { TableStakeBar } from '../components/wallet/TableStakeBar';

/* ==========================================================================
   1 & 2. ДУРАК ПОДКИДНОЙ И ДУРАК ПЕРЕВОДНОЙ — С ПОЛЁТОМ И ВЕЕРОМ КАРТ
   ========================================================================== */

interface DurakBout {
  attack: Card;
  defense?: Card;
}

function canBeatCard(attack: Card, defense: Card, trump: Suit): boolean {
  if (defense.suit === attack.suit) return defense.rank > attack.rank;
  return defense.suit === trump && attack.suit !== trump;
}

function sortDurakHand(cards: Card[], trump: Suit): Card[] {
  return [...cards].sort((a, b) => {
    const aT = a.suit === trump ? 1 : 0;
    const bT = b.suit === trump ? 1 : 0;
    if (aT !== bT) return aT - bT;
    if (a.rank !== b.rank) return a.rank - b.rank;
    return a.suit.localeCompare(b.suit);
  });
}

const DurakArena: React.FC<{ transferable: boolean; onOpenWallet: () => void }> = ({
  transferable,
  onOpenWallet,
}) => {
  const { state, leagueStakes, placeWager, settlePayout } = useEconomy();
  const title = transferable ? 'Дурак Переводной' : 'Дурак Подкидной';

  const [stake, setStake] = useState(() => leagueStakes[0] ?? 100);
  const [activeStake, setActiveStake] = useState(0);
  const [dealGeneration, setDealGeneration] = useState(1);
  const [deck, setDeck] = useState<Card[]>([]);
  const [trumpCard, setTrumpCard] = useState<Card | null>(null);
  const [trumpSuit, setTrumpSuit] = useState<Suit>('spades');
  const [playerHand, setPlayerHand] = useState<Card[]>([]);
  const [aiHand, setAiHand] = useState<Card[]>([]);
  const [bouts, setBouts] = useState<DurakBout[]>([]);
  const [sweepingDir, setSweepingDir] = useState<'bito' | 'player' | 'ai' | null>(null);
  const [discardCount, setDiscardCount] = useState(0);
  const [lastBitoCards, setLastBitoCards] = useState<Card[]>([]);
  const [turnRole, setTurnRole] = useState<'player-attack' | 'player-defend' | 'ai-thinking' | 'finished'>('player-attack');
  const [selectedBoutIdx, setSelectedBoutIdx] = useState<number>(0);
  const [defenseMode, setDefenseMode] = useState<'beat' | 'transfer'>('beat');
  const [banner, setBanner] = useState<string>('');
  const [winner, setWinner] = useState<'player' | 'ai' | 'draw' | null>(null);

  // Serialise replies and sweeps so a second click cannot play into a pending turn.
  const pending = useRef<number | null>(null);
  const [waiting, setWaiting] = useState(false);
  const afterMove = (run: () => void, delay: number) => {
    setWaiting(true);
    pending.current = window.setTimeout(() => {
      pending.current = null;
      setWaiting(false);
      run();
    }, delay);
  };
  useEffect(() => () => {
    if (pending.current !== null) window.clearTimeout(pending.current);
  }, []);

  const arena = useRef<HTMLDivElement>(null);
  const { enabled: motionEnabled } = useEffects();
  const lastDeal = useRef(0);
  // Measure the physical deck once per deal. Translate the wrappers so the card
  // can still flip, tilt and participate in shared layout independently.
  useLayoutEffect(() => {
    const table = arena.current;
    const source = table?.querySelector('[data-deck]');
    if (!source || !table || lastDeal.current === dealGeneration) return;
    lastDeal.current = dealGeneration;
    if (!motionEnabled) return;
    const deckRect = source.getBoundingClientRect();
    const hands = table.querySelectorAll<HTMLElement>('.durak-hand, .opponent-hand');
    const flights: Animation[] = [];
    hands.forEach((hand, seat) => Array.from(hand.children).forEach((wrapper, i) => {
      const dest = wrapper.getBoundingClientRect();
      const dx = deckRect.left + deckRect.width / 2 - dest.left - dest.width / 2;
      const dy = deckRect.top + deckRect.height / 2 - dest.top - dest.height / 2;
      const flight = wrapper.animate([
        { translate: dx + 'px ' + dy + 'px', rotate: '0deg', scale: deckRect.width / dest.width, opacity: 0 },
        { opacity: 1, offset: 0.1 },
        { translate: dx * 0.33 + 'px ' + (dy * 0.33 - 26) + 'px', rotate: (seat ? -9 : 8) + 'deg', scale: 1.045, offset: 0.53 },
        { translate: '-2px 0px', rotate: '-1deg', scale: 1, offset: 0.9 },
        { translate: '0px 0px', rotate: '0deg', scale: 1 },
      ], { duration: 355, delay: (i * 2 + seat) * 34, easing: 'cubic-bezier(.22,.6,.35,1)', fill: 'backwards' });
      flights.push(flight);
    }));
    return () => flights.forEach(flight => flight.cancel());
  }, [dealGeneration, motionEnabled]);

  const scopeId = `durak-${dealGeneration}`;

  const startNewMatch = (withStake = true) => {
    if (withStake) {
      if (!placeWager(stake, title)) {
        setBanner('Недостаточно средств — откройте баланс вверху');
        return;
      }
      setActiveStake(stake);
    } else {
      setActiveStake(0);
    }

    foley.shuffle();
    foley.dealCadence(6, 90);
    const fresh = shuffleCards(createDeck('36'));
    const p = fresh.slice(0, 6);
    const a = fresh.slice(6, 12);
    const rest = fresh.slice(12);
    const bottomTrump = rest[rest.length - 1];
    const tSuit = bottomTrump.suit;

    const pLowestTrump = p.filter((c) => c.suit === tSuit).sort((x, y) => x.rank - y.rank)[0];
    const aLowestTrump = a.filter((c) => c.suit === tSuit).sort((x, y) => x.rank - y.rank)[0];
    let playerFirst = true;
    if (aLowestTrump && (!pLowestTrump || aLowestTrump.rank < pLowestTrump.rank)) {
      playerFirst = false;
    }

    setDealGeneration((g) => g + 1);
    setTrumpCard(bottomTrump);
    setTrumpSuit(tSuit);
    setDeck(rest);
    setPlayerHand(sortDurakHand(p, tSuit));
    setAiHand(sortDurakHand(a, tSuit));
    setBouts([]);
    setSweepingDir(null);
    setDiscardCount(0);
    setLastBitoCards([]);
    setWinner(null);
    setDefenseMode('beat');
    setSelectedBoutIdx(0);

    if (playerFirst) {
      setTurnRole('player-attack');
      setBanner(`Ваш ход • Козырь — ${SUIT_NAMES_RU[tSuit].nom}`);
    } else {
      setTurnRole('ai-thinking');
      setBanner(`Ходит соперник (младший козырь)`);
    }
  };

  useEffect(() => {
    startNewMatch(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transferable]);

  const tableRanks = useMemo(() => {
    const s = new Set<Rank>();
    for (const b of bouts) {
      s.add(b.attack.rank);
      if (b.defense) s.add(b.defense.rank);
    }
    return s;
  }, [bouts]);

  const uncoveredIndices = useMemo(
    () => bouts.map((b, idx) => (!b.defense ? idx : -1)).filter((i) => i >= 0),
    [bouts]
  );

  const refillAndCheckEnd = (
    curDeck: Card[],
    pHand: Card[],
    aHand: Card[],
    attackerWasPlayer: boolean,
    nextPlayerAttacks: boolean,
    statusPrefix: string
  ) => {
    const d = [...curDeck];
    let p = [...pHand];
    let a = [...aHand];

    const drawUp = (hand: Card[]) => {
      const h = [...hand];
      while (h.length < 6 && d.length > 0) {
        foley.cardSlide();
        h.push(d.shift()!);
      }
      return h;
    };

    if (attackerWasPlayer) {
      p = drawUp(p);
      a = drawUp(a);
    } else {
      a = drawUp(a);
      p = drawUp(p);
    }

    p = sortDurakHand(p, trumpSuit);
    a = sortDurakHand(a, trumpSuit);

    setDeck(d);
    setPlayerHand(p);
    setAiHand(a);
    setBouts([]);
    setSweepingDir(null);
    setDefenseMode('beat');
    setSelectedBoutIdx(0);

    if (d.length === 0 && (p.length === 0 || a.length === 0)) {
      setTurnRole('finished');
      if (p.length === 0 && a.length === 0) {
        setWinner('draw');
        setBanner('Ничья — оба игрока вышли из карт');
        if (activeStake > 0) settlePayout(activeStake, activeStake, title, 'Ничья');
      } else if (p.length === 0) {
        setWinner('player');
        setBanner('Победа! Вы вышли из карт');
        if (activeStake > 0) settlePayout(activeStake * 2, activeStake, title, 'Победа');
        else foley.winChime();
      } else {
        setWinner('ai');
        setBanner('Соперник вышел первым');
        if (activeStake > 0) settlePayout(0, activeStake, title, 'Поражение');
      }
      setActiveStake(0);
      return;
    }

    if (nextPlayerAttacks) {
      setTurnRole('player-attack');
      setBanner(`${statusPrefix} Ваш ход`);
    } else {
      setTurnRole('ai-thinking');
      setBanner(`${statusPrefix} Ходит соперник...`);
    }
  };

  // Animated sweep helper so cards visibly slide off to Bito or into the taking hand!
  const sweepTableAndRefill = (
    dir: 'bito' | 'player' | 'ai',
    afterSweep: () => void
  ) => {
    setSweepingDir(dir);
    foley.cardSlide();
    afterMove(() => {
      afterSweep();
    }, 230);
  };

  useEffect(() => {
    if (turnRole !== 'ai-thinking' || sweepingDir !== null) return;
    const timer = setTimeout(() => {
      if (bouts.length === 0) {
        if (aiHand.length === 0) return;
        const sorted = sortDurakHand(aiHand, trumpSuit);
        const card = sorted[0];
        foley.cardSnap();
        const nextAi = aiHand.filter((c) => c.id !== card.id);
        setAiHand(nextAi);
        setBouts([{ attack: card }]);
        setSelectedBoutIdx(0);
        setTurnRole('player-defend');
        setBanner(`Соперник зашёл: ${getCardFullNameRu(card)}`);
      } else {
        const uncoveredCount = bouts.filter((b) => !b.defense).length;
        const canAddMore = bouts.length < 6 && uncoveredCount < playerHand.length;
        const candidates = sortDurakHand(aiHand, trumpSuit).filter(
          (c) => tableRanks.has(c.rank) && (c.suit !== trumpSuit || deck.length === 0)
        );

        if (canAddMore && candidates.length > 0 && uncoveredCount === 0) {
          const throwCard = candidates[0];
          foley.cardSnap();
          setAiHand((h) => h.filter((c) => c.id !== throwCard.id));
          setBouts([...bouts, { attack: throwCard }]);
          setSelectedBoutIdx(bouts.length);
          setTurnRole('player-defend');
          setBanner(`Подкинута ${getCardFullNameRu(throwCard)}`);
        } else if (uncoveredCount === 0) {
          const bitoCards = bouts.flatMap((b) => (b.defense ? [b.attack, b.defense] : [b.attack]));
          const count = bitoCards.length;
          sweepTableAndRefill('bito', () => {
            setDiscardCount((c) => c + count);
            setLastBitoCards(bitoCards);
            refillAndCheckEnd(deck, playerHand, aiHand, false, true, 'Бито •');
          });
        } else {
          setTurnRole('player-defend');
        }
      }
    }, 480);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turnRole, bouts, aiHand, playerHand, deck, trumpSuit, tableRanks, sweepingDir]);

  const canTransferWith = (card: Card): boolean => {
    if (!transferable || bouts.length === 0 || bouts.length >= 6) return false;
    if (bouts.some((b) => Boolean(b.defense))) return false;
    if (aiHand.length < bouts.length + 1) return false;
    return card.rank === bouts[0].attack.rank;
  };

  const isPlayerCardPlayable = (card: Card): boolean => {
    if (waiting || sweepingDir !== null) return false;
    if (turnRole === 'player-attack') {
      if (aiHand.length === 0) return false;
      if (bouts.length === 0) return true;
      if (bouts.length >= 6) return false;
      return tableRanks.has(card.rank);
    }
    if (turnRole === 'player-defend') {
      if (defenseMode === 'transfer') return canTransferWith(card);
      const targetBout = bouts[selectedBoutIdx] ?? bouts.find((b) => !b.defense);
      if (!targetBout || targetBout.defense) return canTransferWith(card);
      return canBeatCard(targetBout.attack, card, trumpSuit) || canTransferWith(card);
    }
    return false;
  };

  const handlePlayerCardClick = (card: Card, forcedBoutIdx?: number) => {
    if (waiting || sweepingDir !== null) return;

    if (turnRole === 'player-attack') {
      if (!isPlayerCardPlayable(card)) return;
      foley.cardSnap();
      const nextP = playerHand.filter((c) => c.id !== card.id);
      const newBouts = [...bouts, { attack: card }];
      setPlayerHand(nextP);
      setBouts(newBouts);

      afterMove(() => {
        const aiSorted = sortDurakHand(aiHand, trumpSuit);

        if (transferable && newBouts.every((b) => !b.defense) && nextP.length >= newBouts.length + 1) {
          const transferCard = aiSorted.find(
            (c) => c.rank === card.rank && (c.suit !== trumpSuit || deck.length <= 4)
          );
          if (transferCard) {
            foley.cardSnap();
            const remAi = aiHand.filter((c) => c.id !== transferCard.id);
            setAiHand(remAi);
            setBouts([...newBouts, { attack: transferCard }]);
            setSelectedBoutIdx(0);
            setTurnRole('player-defend');
            setBanner(`Перевод! Соперник выложил ${getCardFullNameRu(transferCard)}`);
            return;
          }
        }

        const defender = aiSorted.find((c) => {
          if (!canBeatCard(card, c, trumpSuit)) return false;
          if (c.suit === trumpSuit && card.suit !== trumpSuit && deck.length > 10 && c.rank >= 13) return false;
          return true;
        });

        if (defender) {
          foley.cardSnap();
          const remAi = aiHand.filter((c) => c.id !== defender.id);
          const defendedBouts = newBouts.map((b, idx) =>
            idx === newBouts.length - 1 ? { ...b, defense: defender } : b
          );
          setAiHand(remAi);
          setBouts(defendedBouts);

          if (nextP.length === 0 && deck.length === 0) {
            refillAndCheckEnd(deck, nextP, remAi, true, false, 'Выход!');
            return;
          }
          setBanner(`Отбито: ${getCardFullNameRu(defender)} • Подкиньте или «Бито»`);
        } else {
          const collected: Card[] = [];
          for (const b of newBouts) {
            collected.push(b.attack);
            if (b.defense) collected.push(b.defense);
          }
          sweepTableAndRefill('ai', () => {
            const nextAi = sortDurakHand([...aiHand, ...collected], trumpSuit);
            refillAndCheckEnd(deck, nextP, nextAi, true, true, 'Соперник взял карты •');
          });
        }
      }, 420);
      return;
    }

    if (turnRole === 'player-defend') {
      const preferredIdx = forcedBoutIdx !== undefined ? forcedBoutIdx : selectedBoutIdx;
      const activeIdx =
        bouts[preferredIdx] && !bouts[preferredIdx].defense
          ? preferredIdx
          : bouts.findIndex((b) => !b.defense);
      if (activeIdx < 0) return;

      const targetAttack = bouts[activeIdx].attack;
      const beats = canBeatCard(targetAttack, card, trumpSuit);
      const transfers = canTransferWith(card);

      if ((defenseMode === 'transfer' && transfers) || (!beats && transfers)) {
        foley.cardSnap();
        const nextP = playerHand.filter((c) => c.id !== card.id);
        const transferred = [...bouts, { attack: card }];
        setPlayerHand(nextP);
        setBouts(transferred);
        setDefenseMode('beat');

        afterMove(() => {
          let remAi = sortDurakHand(aiHand, trumpSuit);
          const resolved: DurakBout[] = [];
          let failed = false;

          for (const b of transferred) {
            const def = remAi.find((c) => canBeatCard(b.attack, c, trumpSuit));
            if (!def) {
              failed = true;
              break;
            }
            remAi = remAi.filter((c) => c.id !== def.id);
            resolved.push({ attack: b.attack, defense: def });
          }

          if (!failed) {
            foley.cardSnap();
            setAiHand(remAi);
            setBouts(resolved);
            setTurnRole('player-attack');
            setBanner('Перевод отбит соперником • Подкиньте или «Бито»');
          } else {
            const allCards = transferred.map((b) => b.attack);
            sweepTableAndRefill('ai', () => {
              const nextAi = sortDurakHand([...aiHand, ...allCards], trumpSuit);
              refillAndCheckEnd(deck, nextP, nextAi, true, true, 'Соперник забрал перевод •');
            });
          }
        }, 460);
        return;
      }

      if (!beats) return;

      foley.cardSnap();
      const nextP = playerHand.filter((c) => c.id !== card.id);
      const updated = bouts.map((b, idx) => (idx === activeIdx ? { ...b, defense: card } : b));
      setPlayerHand(nextP);
      setBouts(updated);

      const nextUncovered = updated.findIndex((b) => !b.defense);
      if (nextUncovered >= 0) {
        setSelectedBoutIdx(nextUncovered);
      } else {
        setTurnRole('ai-thinking');
      }
    }
  };

  const handleCallBito = () => {
    if (turnRole !== 'player-attack' || bouts.length === 0 || sweepingDir !== null) return;
    const bitoCards = bouts.flatMap((b) => (b.defense ? [b.attack, b.defense] : [b.attack]));
    const count = bitoCards.length;
    sweepTableAndRefill('bito', () => {
      setDiscardCount((c) => c + count);
      setLastBitoCards(bitoCards);
      refillAndCheckEnd(deck, playerHand, aiHand, true, false, 'Бито •');
    });
  };

  const handleTakeCards = () => {
    if (turnRole !== 'player-defend' || bouts.length === 0 || sweepingDir !== null) return;
    const collected: Card[] = [];
    for (const b of bouts) {
      collected.push(b.attack);
      if (b.defense) collected.push(b.defense);
    }
    sweepTableAndRefill('player', () => {
      const nextP = sortDurakHand([...playerHand, ...collected], trumpSuit);
      refillAndCheckEnd(deck, nextP, aiHand, false, false, 'Вы взяли •');
    });
  };

  const anyTransferPossible =
    transferable && turnRole === 'player-defend' && playerHand.some((c) => canTransferWith(c));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      <TableStakeBar
        stake={stake}
        onChangeStake={setStake}
        locked={activeStake > 0 && turnRole !== 'finished'}
        potLabel={activeStake > 0 ? 'На кону' : 'Ставка'}
        potAmount={activeStake > 0 ? activeStake * 2 : stake}
        onOpenWallet={onOpenWallet}
      />

      <LayoutGroup id={scopeId}>
        <div
          ref={arena}
          className="felt-arena durak-arena"
          style={{
            padding: '1.2rem 1.35rem',
            minHeight: 540,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '0.9rem',
          }}
        >
          {/* Top Row: Opponent Cameo + Fanned Hand + Volumetric 3D Deck with Trump */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', zIndex: 2 }}>
            <div style={{ display: 'flex', minWidth: 0, alignItems: 'center', gap: '0.85rem', minHeight: 112, paddingTop: 10, paddingLeft: 8 }}>
              <OpponentAvatar
                name="Граф Орлов"
                size={46}
                active={turnRole === 'ai-thinking'}
                thinking={turnRole === 'ai-thinking'}
                reaction={
                  sweepingDir === 'bito'
                    ? 'Бито, хорошо!'
                    : sweepingDir === 'ai'
                      ? 'Придётся взять…'
                      : winner === 'player'
                        ? 'Снимаю шляпу'
                        : winner === 'ai'
                          ? 'Партия за мной'
                          : null
                }
              />
              <div className="opponent-hand" style={{ display: 'flex', alignItems: 'center' }}>
              {aiHand.map((c, idx) => {
                const mid = (aiHand.length - 1) / 2;
                const deg = (idx - mid) * Math.min(2.4, 27 / aiHand.length);
                return (
                  <div
                    key={c.id}
                    style={{
                      marginLeft: idx === 0 ? 0 : Math.max(-44, -26 - aiHand.length),
                      minWidth: 0,
                      transform: `rotate(${deg}deg)`,
                      zIndex: idx + 1,
                    }}
                  >
                    <PlayingCard
                      card={c}
                      faceUp={winner !== null}
                      backId={state.equippedBack}
                      size="sm"
                      layoutScope={scopeId}
                      dealFrom="none"
                      locale={state.indexLocale}
                      fourColor={state.fourColorDeck}
                    />
                  </div>
                );
              })}
              </div>
            </div>

            {/* Volumetric 3D Deck + Sideways Open Trump + Physical Messy Discard Pile ("Бито") */}
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1.1rem' }}>
              <PhysicalDiscardPile
                totalCount={discardCount}
                lastCards={lastBitoCards}
                backId={state.equippedBack}
                locale={state.indexLocale}
                fourColor={state.fourColorDeck}
                label="Бито"
              />
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.45rem' }}>
                {deck.length > 0 && trumpCard && (
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', paddingRight: 4 }}>
                    <div style={{ transform: 'rotate(-90deg)', marginRight: -24, zIndex: 1 }}>
                      <PlayingCard
                        card={trumpCard}
                        faceUp
                        size="sm"
                        dealFrom="none"
                        locale={state.indexLocale}
                        fourColor={state.fourColorDeck}
                      />
                    </div>
                    {deck.length > 1 && (
                      <div data-deck style={{ position: 'relative', zIndex: 3 }}>
                        <VolumetricDeck
                          count={deck.length}
                          maxCount={36}
                          topCard={deck[0]}
                          backId={state.equippedBack}
                          size="sm"
                          showCountBadge
                        />
                      </div>
                    )}
                  </div>
                )}

                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.76rem', color: 'rgba(250,246,238,0.8)' }}>
                  <SuitPip
                    suit={trumpSuit}
                    size={13}
                    fourColor={state.fourColorDeck}
                    colorOverride={trumpSuit === 'hearts' || trumpSuit === 'diamonds' ? '#F26B73' : '#EAE3D2'}
                  />
                  <span>
                    {SUIT_NAMES_RU[trumpSuit].nom} • Бито {discardCount}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Center Table: Animated Bouts with Sweep & Sealed Z-Layers */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.85rem', zIndex: 4 }}>
            <div style={{ fontSize: '0.86rem', fontWeight: 560, color: 'rgba(250,246,238,0.88)', textAlign: 'center' }}>
              {banner}
            </div>

            <motion.div
              data-drop-zone="durak-table"
              animate={
                sweepingDir === 'bito'
                  ? { x: 240, opacity: 0, scale: 0.85, rotate: 12 }
                  : sweepingDir === 'player'
                    ? { y: 150, opacity: 0, scale: 0.88 }
                    : sweepingDir === 'ai'
                      ? { y: -150, opacity: 0, scale: 0.88 }
                      : { x: 0, y: 0, opacity: 1, scale: 1, rotate: 0 }
              }
              transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'center',
                gap: '1.35rem',
                minHeight: 168,
                minWidth: 340,
                padding: '0.45rem 1.25rem',
                borderRadius: 20,
                alignItems: 'center',
                transition: 'box-shadow 160ms ease, background 160ms ease',
              }}
            >
              {bouts.map((bout, idx) => {
                const isTarget = turnRole === 'player-defend' && !bout.defense && selectedBoutIdx === idx;
                return (
                  <div
                    key={bout.attack.id}
                    data-drop-zone={!bout.defense ? `durak-bout-${idx}` : undefined}
                    onClick={() => {
                      if (!bout.defense) setSelectedBoutIdx(idx);
                    }}
                    style={{
                      position: 'relative',
                      width: 118,
                      height: 156,
                      borderRadius: 12,
                      cursor: !bout.defense ? 'pointer' : 'default',
                      isolation: 'isolate',
                    }}
                  >
                    {/* Attack Card strictly at zIndex 1 */}
                    <div style={{ position: 'absolute', top: 0, left: 0, zIndex: 1 }}>
                      <PlayingCard
                        card={bout.attack}
                        faceUp
                        size="md"
                        layoutScope={scopeId}
                        highlighted={isTarget}
                        locale={state.indexLocale}
                        fourColor={state.fourColorDeck}
                      />
                    </div>

                    {/* Defense Card strictly above at zIndex 10 with clean diagonal offset */}
                    {bout.defense && (
                      <div
                        style={{
                          position: 'absolute',
                          top: 20,
                          left: 22,
                          zIndex: 10,
                          transform: 'rotate(8deg)',
                        }}
                      >
                        <PlayingCard
                          card={bout.defense}
                          faceUp
                          size="md"
                          layoutScope={scopeId}
                          locale={state.indexLocale}
                          fourColor={state.fourColorDeck}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </motion.div>

            {/* Clean Context Actions */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem', justifyContent: 'center', minHeight: 38 }}>
              {turnRole === 'player-attack' && bouts.length > 0 && uncoveredIndices.length === 0 && (
                <button type="button" className="apple-btn apple-btn-emerald" disabled={waiting} onClick={handleCallBito}>
                  Бито
                </button>
              )}

              {turnRole === 'player-defend' && bouts.length > 0 && (
                <>
                  {anyTransferPossible && (
                    <button
                      type="button"
                      className={defenseMode === 'transfer' ? 'apple-btn apple-btn-brass' : 'apple-btn'}
                      onClick={() => setDefenseMode((m) => (m === 'transfer' ? 'beat' : 'transfer'))}
                      style={{ color: defenseMode === 'transfer' ? '#17130B' : '#FAF6EE' }}
                    >
                      <IconShield size={15} />
                      Перевод
                    </button>
                  )}
                  <button type="button" className="apple-btn apple-btn-primary" disabled={waiting} onClick={handleTakeCards}>
                    Беру
                  </button>
                </>
              )}

              {(turnRole === 'finished' || activeStake === 0) && (
                <button type="button" className="apple-btn apple-btn-brass" disabled={waiting} onClick={() => startNewMatch(true)}>
                  <IconRefresh size={14} />
                  Играть на {formatMoney(stake, state.accountMode)}
                </button>
              )}
            </div>
          </div>

          {/* Bottom Row: Fanned Player Hand with Arc & Direct-Manipulation Flick */}
          <div className="durak-hand" style={{ display: 'flex', justifyContent: 'center', alignItems: 'flex-end', minHeight: 146, paddingTop: 10, zIndex: 6 }}>
            {playerHand.map((card, idx) => {
              const legal = isPlayerCardPlayable(card);
              const mid = (playerHand.length - 1) / 2;
              const offsetFromMid = idx - mid;
              const angle = offsetFromMid * Math.min(2.5, 23 / playerHand.length);
              const archY = Math.min(14, Math.abs(offsetFromMid) * 2.2);
              const overlap = playerHand.length > 9 ? -28 : playerHand.length > 6 ? -16 : -6;

              return (
                <div
                  key={card.id}
                  style={{
                    marginLeft: idx === 0 ? 0 : overlap,
                    minWidth: 0,
                    transform: `translateY(${archY}px) rotate(${angle}deg)`,
                    transition: 'transform 220ms cubic-bezier(0.2, 0.9, 0.3, 1)',
                    zIndex: idx + 1,
                  }}
                >
                  <PlayingCard
                    card={card}
                    faceUp
                    size="md"
                    layoutScope={scopeId}
                    dealFrom="none"
                    playable={legal}
                    draggableZone={legal}
                    onDropOnZone={(zoneId) => {
                      if (!legal) return;
                      if (zoneId.startsWith('durak-bout-')) {
                        const bIdx = Number(zoneId.replace('durak-bout-', ''));
                        setSelectedBoutIdx(bIdx);
                        handlePlayerCardClick(card, bIdx);
                      } else if (zoneId === 'durak-table') {
                        handlePlayerCardClick(card);
                      }
                    }}
                    dimmed={turnRole !== 'finished' && !legal && (turnRole === 'player-attack' ? bouts.length > 0 : true)}
                    locale={state.indexLocale}
                    fourColor={state.fourColorDeck}
                    onClick={legal ? () => handlePlayerCardClick(card) : undefined}
                    badge={anyTransferPossible && canTransferWith(card) ? 'ПЕРЕВОД' : undefined}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </LayoutGroup>
    </div>
  );
};

/* ==========================================================================
   3. ПЬЯНИЦА (КАРТОЧНАЯ ВОЙНА СО СПОРОМ И 3D-ВЫЛЕТОМ КАРТ)
   ========================================================================== */

function warBeats(a: Rank, b: Rank): number {
  if (a === b) return 0;
  if (a === 6 && b === 14) return 1;
  if (b === 6 && a === 14) return -1;
  return a > b ? 1 : -1;
}

const WarPyanitsaArena: React.FC<{ onOpenWallet: () => void }> = ({ onOpenWallet }) => {
  const { state, leagueStakes, placeWager, settlePayout } = useEconomy();
  const [stake, setStake] = useState(() => leagueStakes[0] ?? 100);
  const [activeStake, setActiveStake] = useState(0);
  const [initialDeck] = useState(() => shuffleCards(createDeck('36')));
  const [pDeck, setPDeck] = useState(() => initialDeck.slice(0, 18));
  const [aDeck, setADeck] = useState(() => initialDeck.slice(18));
  const [remaining, setRemaining] = useState(0);
  const [pShown, setPShown] = useState<Card | null>(null);
  const [aShown, setAShown] = useState<Card | null>(null);
  const [flipSeq, setFlipSeq] = useState(0);
  const [warPileCount, setWarPileCount] = useState(0);
  const [message, setMessage] = useState('Откройте верхнюю карту (6 старше Туза)');
  const [finished, setFinished] = useState(false);

  const startStakedMatch = () => {
    if (!placeWager(stake, 'Пьяница')) return;
    setRemaining(0);
    foley.shuffle();
    const d = shuffleCards(createDeck('36'));
    setPDeck(d.slice(0, 18));
    setADeck(d.slice(18));
    setPShown(null);
    setAShown(null);
    setWarPileCount(0);
    setActiveStake(stake);
    setFinished(false);
    setMessage('Матч начался — ваш ход');
  };

  const stepFlip = () => {
    if (finished) return;
    let p = [...pDeck];
    let a = [...aDeck];
    const pot: Card[] = [];
    if (p.length === 0 || a.length === 0) return;

    let pCard = p.shift()!;
    let aCard = a.shift()!;
    pot.push(pCard, aCard);
    let warHappened = false;

    while (warBeats(pCard.rank, aCard.rank) === 0 && p.length > 0 && a.length > 0) {
      warHappened = true;
      if (p.length > 1) pot.push(p.shift()!);
      if (a.length > 1) pot.push(a.shift()!);
      pCard = p.shift()!;
      aCard = a.shift()!;
      pot.push(pCard, aCard);
    }

    foley.cardSnap();
    setFlipSeq((s) => s + 1);
    setPShown(pCard);
    setAShown(aCard);
    setWarPileCount(pot.length);

    const cmp = warBeats(pCard.rank, aCard.rank);
    if (cmp >= 0) {
      p = [...p, ...shuffleCards(pot)];
      setMessage(`${warHappened ? 'Спор за вами! ' : ''}${getCardFullNameRu(pCard)} > ${getCardFullNameRu(aCard)} (+${pot.length})`);
    } else {
      a = [...a, ...shuffleCards(pot)];
      setMessage(`${warHappened ? 'Спор за соперником • ' : ''}${getCardFullNameRu(aCard)} > ${getCardFullNameRu(pCard)}`);
    }

    setPDeck(p);
    setADeck(a);

    if (p.length === 0 || a.length === 0) {
      setFinished(true);
      if (a.length === 0) {
        setMessage('Победа! Вся колода ваша');
        if (activeStake > 0) settlePayout(activeStake * 2, activeStake, 'Пьяница', 'Победа');
        else foley.winChime();
      } else {
        setMessage('Колода закончилась');
        if (activeStake > 0) settlePayout(0, activeStake, 'Пьяница', 'Поражение');
      }
      setActiveStake(0);
    }
  };

  // Every tick must read the committed decks from the preceding turn.
  useEffect(() => {
    if (!remaining || finished) return;
    const timer = window.setTimeout(() => {
      stepFlip();
      setRemaining(n => n - 1);
    }, remaining === 5 ? 0 : 260);
    return () => window.clearTimeout(timer);
  }, [remaining, finished, pDeck, aDeck]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      <TableStakeBar
        stake={stake}
        onChangeStake={setStake}
        locked={activeStake > 0 && !finished}
        potAmount={activeStake > 0 ? activeStake * 2 : stake}
        onOpenWallet={onOpenWallet}
      />

      <div className="felt-arena" style={{ padding: '1.5rem', minHeight: 460, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: '1.2rem' }}>
        <div style={{ fontSize: '0.88rem', fontWeight: 560, color: 'rgba(250,246,238,0.88)', zIndex: 2 }}>{message}</div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '2.2rem', flexWrap: 'wrap', zIndex: 2 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <PlayingCard
              card={pDeck[0] ?? { id: 'empty-p', suit: 'spades', rank: 14 }}
              faceUp={false}
              backId={state.equippedBack}
              size="md"
              dealFrom="none"
              dimmed={pDeck.length === 0}
              onClick={!finished ? stepFlip : undefined}
              badge={`Вы: ${pDeck.length}`}
            />
            {pShown && (
              <PlayingCard
                key={`p-${flipSeq}-${pShown.id}`}
                card={pShown}
                faceUp
                size="lg"
                dealFrom="bottom"
                locale={state.indexLocale}
                fourColor={state.fourColorDeck}
              />
            )}
          </div>

          <div className="tabular" style={{ textAlign: 'center', color: '#E8C77B', fontWeight: 700, fontSize: '1.1rem' }}>
            ×{warPileCount || 2}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            {aShown && (
              <PlayingCard
                key={`a-${flipSeq}-${aShown.id}`}
                card={aShown}
                faceUp
                size="lg"
                dealFrom="top"
                locale={state.indexLocale}
                fourColor={state.fourColorDeck}
              />
            )}
            <PlayingCard
              card={aDeck[0] ?? { id: 'empty-a', suit: 'hearts', rank: 14 }}
              faceUp={false}
              backId={state.equippedBack}
              size="md"
              dealFrom="none"
              dimmed={aDeck.length === 0}
              badge={`ИИ: ${aDeck.length}`}
            />
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', justifyContent: 'center', zIndex: 2 }}>
          <button type="button" className="apple-btn apple-btn-primary" disabled={finished || remaining > 0} onClick={stepFlip}>
            Открыть карту
          </button>
          <button
            type="button"
            className="apple-btn"
            disabled={finished || remaining > 0}
            style={{ color: '#FAF6EE' }}
            onClick={() => setRemaining(5)}
          >
            ×5 ходов
          </button>
          {(finished || activeStake === 0) && (
            <button type="button" className="apple-btn apple-btn-brass" onClick={startStakedMatch}>
              <IconRefresh size={14} />
              На ставку {formatMoney(stake, state.accountMode)}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

/* ==========================================================================
   4. СУНДУЧКИ — С ПЕРЕЛЁТОМ УГАДАННЫХ КАРТ МЕЖДУ РУКАМИ
   ========================================================================== */

function extractChests(hand: Card[]): { remaining: Card[]; newChests: Rank[] } {
  const counts = new Map<Rank, Card[]>();
  for (const c of hand) counts.set(c.rank, [...(counts.get(c.rank) ?? []), c]);
  const newChests: Rank[] = [];
  const remaining: Card[] = [];
  for (const [rk, list] of counts.entries()) {
    if (list.length === 4) newChests.push(rk);
    else remaining.push(...list);
  }
  remaining.sort((a, b) => a.rank - b.rank);
  return { remaining, newChests };
}

const ChestsSunduchkiArena: React.FC<{ onOpenWallet: () => void }> = ({ onOpenWallet }) => {
  const { state, leagueStakes, placeWager, settlePayout } = useEconomy();
  const [stake, setStake] = useState(() => leagueStakes[0] ?? 100);
  const [activeStake, setActiveStake] = useState(0);
  const [gen, setGen] = useState(1);
  const [stock, setStock] = useState<Card[]>([]);
  const [pHand, setPHand] = useState<Card[]>([]);
  const [aHand, setAHand] = useState<Card[]>([]);
  const [pChests, setPChests] = useState<Rank[]>([]);
  const [aChests, setAChests] = useState<Rank[]>([]);
  const [turn, setTurn] = useState<'player' | 'ai' | 'done'>('player');
  const [status, setStatus] = useState('Нажмите на карту, чтобы спросить этот ранг у соперника');

  const scopeId = `chests-${gen}`;

  const dealNew = (withStake: boolean) => {
    if (withStake) {
      if (!placeWager(stake, 'Сундучки')) return;
      setActiveStake(stake);
    } else {
      setActiveStake(0);
    }
    foley.shuffle();
    const d = shuffleCards(createDeck('36'));
    const p0 = extractChests(d.slice(0, 5));
    const a0 = extractChests(d.slice(5, 10));
    setGen((g) => g + 1);
    setPHand(p0.remaining);
    setAHand(a0.remaining);
    setPChests(p0.newChests);
    setAChests(a0.newChests);
    setStock(d.slice(10));
    setTurn('player');
    setStatus('Ваш ход: выберите карту для вопроса');
  };

  useEffect(() => {
    dealNew(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const checkFinish = (pH: Card[], aH: Card[], st: Card[], pC: Rank[], aC: Rank[]): boolean => {
    if (pC.length + aC.length >= 9 || (pH.length === 0 && aH.length === 0 && st.length === 0)) {
      setTurn('done');
      if (pC.length > aC.length) {
        setStatus(`Победа! Сундучков: ${pC.length} против ${aC.length}`);
        if (activeStake > 0) settlePayout(activeStake * 2, activeStake, 'Сундучки', 'Победа');
        else foley.winChime();
      } else {
        setStatus(`Итог: ${pC.length} : ${aC.length} в пользу соперника`);
        if (activeStake > 0) settlePayout(0, activeStake, 'Сундучки', 'Поражение');
      }
      setActiveStake(0);
      return true;
    }
    return false;
  };

  useEffect(() => {
    if (turn === 'done') return;
    if (turn === 'player' && pHand.length === 0 && stock.length > 0) {
      const [top, ...rest] = stock;
      setPHand([top]);
      setStock(rest);
    } else if (turn === 'ai' && aHand.length === 0 && stock.length > 0) {
      const [top, ...rest] = stock;
      setAHand([top]);
      setStock(rest);
    }
  }, [turn, pHand, aHand, stock]);

  const askOpponentForRank = (rk: Rank) => {
    if (turn !== 'player') return;
    const matches = aHand.filter((c) => c.rank === rk);
    const nextStock = [...stock];

    if (matches.length > 0) {
      foley.winChime();
      const remAi = aHand.filter((c) => c.rank !== rk);
      const merged = extractChests([...pHand, ...matches]);
      const nextPC = [...pChests, ...merged.newChests];
      setAHand(remAi);
      setPHand(merged.remaining);
      setPChests(nextPC);
      if (!checkFinish(merged.remaining, remAi, nextStock, nextPC, aChests)) {
        setStatus(`Есть ${getRankNameRu(rk)} (+${matches.length})! Ходите снова`);
      }
    } else {
      foley.cardSlide();
      const nextPH = [...pHand];
      if (nextStock.length > 0) nextPH.push(nextStock.shift()!);
      const merged = extractChests(nextPH);
      const nextPC = [...pChests, ...merged.newChests];
      setStock(nextStock);
      setPHand(merged.remaining);
      setPChests(nextPC);
      if (!checkFinish(merged.remaining, aHand, nextStock, nextPC, aChests)) {
        setStatus(`Мимо — вы взяли карту из колоды. Ход соперника...`);
        setTurn('ai');
      }
    }
  };

  useEffect(() => {
    if (turn !== 'ai') return;
    const t = setTimeout(() => {
      if (aHand.length === 0) {
        if (!checkFinish(pHand, aHand, stock, pChests, aChests)) setTurn('player');
        return;
      }
      const pick = aHand[Math.floor(Math.random() * aHand.length)].rank;
      const matches = pHand.filter((c) => c.rank === pick);
      const nextStock = [...stock];

      if (matches.length > 0) {
        foley.cardSnap();
        const remP = pHand.filter((c) => c.rank !== pick);
        const merged = extractChests([...aHand, ...matches]);
        const nextAC = [...aChests, ...merged.newChests];
        setPHand(remP);
        setAHand([...merged.remaining]);
        setAChests(nextAC);
        if (!checkFinish(remP, merged.remaining, nextStock, pChests, nextAC)) {
          setStatus(`Соперник угадал «${getRankNameRu(pick)}» (+${matches.length})`);
        }
      } else {
        foley.cardSlide();
        const nextAH = [...aHand];
        if (nextStock.length > 0) nextAH.push(nextStock.shift()!);
        const merged = extractChests(nextAH);
        const nextAC = [...aChests, ...merged.newChests];
        setStock(nextStock);
        setAHand(merged.remaining);
        setAChests(nextAC);
        if (!checkFinish(pHand, merged.remaining, nextStock, pChests, nextAC)) {
          setStatus(`Соперник спросил «${getRankNameRu(pick)}» — мимо! Ваш ход`);
          setTurn('player');
        }
      }
    }, 800);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn, aHand]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      <TableStakeBar
        stake={stake}
        onChangeStake={setStake}
        locked={activeStake > 0 && turn !== 'done'}
        potAmount={activeStake > 0 ? activeStake * 2 : stake}
        onOpenWallet={onOpenWallet}
      />

      <LayoutGroup id={scopeId}>
        <div className="felt-arena" style={{ padding: '1.35rem', minHeight: 490, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', zIndex: 2 }}>
            <div style={{ display: 'flex', alignItems: 'center' }}>
              {aHand.map((c, i) => (
                <div key={c.id} style={{ marginLeft: i === 0 ? 0 : -34, zIndex: i + 1 }}>
                  <PlayingCard card={c} faceUp={false} backId={state.equippedBack} size="sm" layoutScope={scopeId} dealIndex={i} />
                </div>
              ))}
            </div>
            <div className="type-caption" style={{ color: 'rgba(250,246,238,0.75)' }}>
              Сундучки соперника: <strong>{aChests.length}</strong>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.8rem', zIndex: 2 }}>
            <div style={{ fontSize: '0.88rem', fontWeight: 560, color: 'rgba(250,246,238,0.9)', textAlign: 'center' }}>{status}</div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '1.4rem', flexWrap: 'wrap', justifyContent: 'center' }}>
              {stock.length > 0 && (
                <PlayingCard card={stock[0]} faceUp={false} backId={state.equippedBack} size="sm" dealFrom="none" badge={`${stock.length}`} />
              )}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                <IconTrophy size={17} color="#E6C57B" />
                <span className="type-caption">Ваши сундучки ({pChests.length}):</span>
                {pChests.map((rk) => (
                  <span key={rk} style={{ padding: '3px 9px', borderRadius: 8, background: 'rgba(216,177,98,0.24)', border: '1px solid #D8B162', color: '#F7E1AB', fontWeight: 700, fontSize: '0.8rem' }}>
                    4×{formatRankIndex(rk, state.indexLocale)}
                  </span>
                ))}
              </div>
            </div>

            {(turn === 'done' || activeStake === 0) && (
              <button type="button" className="apple-btn apple-btn-brass" onClick={() => dealNew(true)}>
                <IconRefresh size={14} />
                Играть на {formatMoney(stake, state.accountMode)}
              </button>
            )}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0.5rem', zIndex: 2 }}>
            {pHand.map((c, idx) => (
              <PlayingCard
                key={c.id}
                card={c}
                faceUp
                size="md"
                layoutScope={scopeId}
                dealIndex={idx}
                playable={turn === 'player'}
                locale={state.indexLocale}
                fourColor={state.fourColorDeck}
                onClick={turn === 'player' ? () => askOpponentForRank(c.rank) : undefined}
              />
            ))}
          </div>
        </div>
      </LayoutGroup>
    </div>
  );
};

export const RussianClassicsGames: React.FC<GameTableProps> = ({ gameId, onOpenWallet }) => {
  if (gameId === 'durak-podkidnoy') return <DurakArena transferable={false} onOpenWallet={onOpenWallet} />;
  if (gameId === 'durak-perevodnoy') return <DurakArena transferable={true} onOpenWallet={onOpenWallet} />;
  if (gameId === 'war-pyanitsa') return <WarPyanitsaArena onOpenWallet={onOpenWallet} />;
  return <ChestsSunduchkiArena onOpenWallet={onOpenWallet} />;
};

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Card, createDeck, getCardFullNameRu, shuffleCards } from '../../core/cards';
import { SitGoMatch, formatMoney, useEconomy } from '../../core/economy';
import { foley } from '../../core/audio';
import { SPRING_SHEET } from '../../core/springs';
import { PlayingCard } from '../cards/PlayingCard';
import { getAvatarForName } from '../table/TableRealism';
import { IconClose, IconTrophy } from '../icons/Icons';

const BUY_INS = [500, 2500, 10000] as const;

const MatchCard: React.FC<{ match: SitGoMatch; highlight?: boolean }> = ({ match, highlight = false }) => {
  const rows = [match.p1, match.p2];
  return (
    <div
      style={{
        padding: '0.5rem 0.65rem',
        borderRadius: 14,
        background: '#0E1F18',
        border: highlight ? '1px solid rgba(200, 159, 83, 0.55)' : '1px solid #27332D',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.35rem',
      }}
    >
      {rows.map((playerName, i) => {
        const isWinner = match.winner === playerName;
        const isLoser = match.winner !== null && !isWinner;
        const isHuman = playerName === 'Вы';
        const hasAvatar = !playerName.startsWith('Победитель') && !playerName.startsWith('Финалист');
        return (
          <div
            key={i}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.5rem',
              padding: '0.32rem 0.45rem',
              borderRadius: 10,
              background: isWinner
                ? 'rgba(200, 159, 83, 0.16)'
                : isHuman
                  ? 'rgba(200, 159, 83, 0.08)'
                  : 'rgba(12, 24, 19, 0.45)',
              border: isWinner ? '1px solid rgba(200, 159, 83, 0.45)' : '1px solid transparent',
              opacity: isLoser ? 0.46 : 1,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', minWidth: 0 }}>
              {hasAvatar ? (
                <img
                  src={getAvatarForName(playerName)}
                  alt={playerName}
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 9999,
                    objectFit: 'cover',
                    border: '1px solid rgba(200, 159, 83, 0.45)',
                    flexShrink: 0,
                  }}
                />
              ) : (
                <span
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 9999,
                    background: '#13261E',
                    border: '1px dashed #27332D',
                    flexShrink: 0,
                  }}
                />
              )}
              <span
                style={{
                  fontSize: '0.8rem',
                  fontWeight: isHuman || isWinner ? 600 : 500,
                  color: isWinner ? '#E5C375' : '#FAF6EE',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {playerName}
              </span>
            </div>
            <span style={{ fontSize: '0.7rem', color: isWinner ? '#C89F53' : '#A1AEA6' }}>
              {isWinner ? 'Победа' : isLoser ? 'Выбыл' : ''}
            </span>
          </div>
        );
      })}
    </div>
  );
};

export const SitGoTournamentModal: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const { state, enterSitGo, playSitGoMatch, resetSitGo } = useEconomy();
  const [selectedBuyIn, setSelectedBuyIn] = useState<number>(2500);
  const [notice, setNotice] = useState<string | null>(null);
  const [duelCards, setDuelCards] = useState<{ player: Card[]; opp: Card[]; oppName: string; resultText: string } | null>(null);

  const sg = state.sitGo;
  const activeBuyIn = sg.active ? sg.buyInRub : selectedBuyIn;
  const activePrizePool = sg.active ? sg.prizePoolRub : Math.round(selectedBuyIn * 7.2);

  const currentOpponent =
    sg.stage === 'qf'
      ? sg.qf[0].p2
      : sg.stage === 'sf'
        ? sg.sf[0].p2
        : sg.stage === 'final'
          ? sg.finalMatch.p2
          : null;

  const stageLabel =
    sg.stage === 'qf'
      ? 'Четвертьфинал'
      : sg.stage === 'sf'
        ? 'Полуфинал'
        : sg.stage === 'final'
          ? 'Финал 1 на 1'
          : sg.stage === 'champion'
            ? 'Чемпион Кубка!'
            : sg.stage === 'eliminated'
              ? 'Турнир завершён'
              : 'Готов к старту';

  const runLiveDuel = () => {
    if (!sg.active || !currentOpponent) return;
    foley.shuffle();
    const deck = shuffleCards(createDeck('52'));
    const pCards = [deck[0], deck[1]];
    const oCards = [deck[2], deck[3]];

    // Authentic 2-card showdown scoring (Pair beats high card, then highest rank sum)
    const score = (c: Card[]) => {
      const pair = c[0].rank === c[1].rank ? 100 + c[0].rank * 3 : 0;
      const suited = c[0].suit === c[1].suit ? 4 : 0;
      return pair + suited + Math.max(c[0].rank, c[1].rank) * 2 + Math.min(c[0].rank, c[1].rank);
    };

    const pScore = score(pCards);
    const oScore = score(oCards);
    const won = pScore >= oScore;
    const summary = won
      ? `${stageLabel}: вы обыграли ${currentOpponent} (${getCardFullNameRu(pCards[0])} + ${getCardFullNameRu(pCards[1])})`
      : `${stageLabel}: ${currentOpponent} взял банк (${getCardFullNameRu(oCards[0])} + ${getCardFullNameRu(oCards[1])})`;

    setDuelCards({
      player: pCards,
      opp: oCards,
      oppName: currentOpponent,
      resultText: won ? 'Победа в раунде!' : `${currentOpponent} проходит дальше`,
    });

    if (won) foley.winChime();
    else foley.cardSnap();
    playSitGoMatch(won, summary);
  };

  const hasGoldCup = state.cupsWon >= 1;
  const hasGrandMasterBack = state.ownedBacks.includes('obsidian-gold');
  const hasVipKey = state.ownedAssets.includes('vip-key');

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 230,
            background: 'var(--material-scrim)',
            backdropFilter: 'blur(14px)',
            WebkitBackdropFilter: 'blur(14px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.2rem',
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: 30, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98, transition: { duration: 0.16 } }}
            transition={SPRING_SHEET}
            onClick={(e) => e.stopPropagation()}
            className="apple-sheet club-dialog cup-dialog"
            role="dialog" aria-modal="true" aria-label="Кубок Carta" tabIndex={-1}
            style={{
              width: '100%',
              maxWidth: 1080,
              maxHeight: '93vh',
              borderRadius: 24,
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              background: 'rgba(12, 24, 19, 0.96)',
              border: '1px solid rgba(200, 159, 83, 0.3)',
            }}
          >
            {/* Header matching Stitch carta_sit_go */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.85rem',
                padding: '1.1rem 1.7rem',
                borderBottom: '1px solid #27332D',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <h2 className="font-display" style={{ margin: 0, fontSize: '1.48rem', fontWeight: 600, color: '#FAF6EE' }}>
                    Кубок Carta • Sit & Go
                  </h2>
                  <span
                    style={{
                      padding: '2px 10px',
                      borderRadius: 9999,
                      background: '#13261E',
                      border: '1px solid #27332D',
                      fontSize: '0.72rem',
                      color: '#A1AEA6',
                    }}
                  >
                    8 игроков
                  </span>
                </div>
                <div style={{ fontSize: '0.78rem', color: '#A1AEA6', marginTop: 2 }}>
                  Олимпийская сетка на выбывание в три раунда • Трофеев выиграно: {state.cupsWon}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                <div className="apple-segmented">
                  {BUY_INS.map((b) => (
                    <button
                      key={b}
                      type="button"
                      disabled={sg.active}
                      className="apple-segment"
                      data-active={activeBuyIn === b}
                      onClick={() => {
                        foley.tap();
                        setSelectedBuyIn(b);
                      }}
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: '0.76rem',
                        background: activeBuyIn === b ? '#C89F53' : 'transparent',
                        color: activeBuyIn === b ? '#16171A' : '#A1AEA6',
                        fontWeight: activeBuyIn === b ? 700 : 500,
                      }}
                    >
                      {b.toLocaleString('ru-RU')} ₽
                    </button>
                  ))}
                </div>

                <span
                  className="font-mono tabular"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '0.38rem 0.95rem',
                    borderRadius: 9999,
                    background: '#C89F53',
                    color: '#16171A',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                  }}
                >
                  <IconTrophy size={14} color="#16171A" />
                  <span>Призовой фонд: {formatMoney(activePrizePool, 'real_rub')}</span>
                </span>

                <button
                  type="button"
                  className="apple-btn"
                  onClick={onClose}
                  style={{ width: 34, height: 34, padding: 0 }}
                  aria-label="Закрыть"
                >
                  <IconClose size={15} />
                </button>
              </div>
            </div>

            {/* Bracket & Live Duel Stage */}
            <div style={{ padding: '1.15rem 1.7rem 1.4rem', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
              {notice && (
                <div
                  style={{
                    padding: '0.5rem 0.95rem',
                    borderRadius: 12,
                    background: 'rgba(200, 159, 83, 0.16)',
                    border: '1px solid rgba(200, 159, 83, 0.45)',
                    color: '#FAF6EE',
                    fontSize: '0.82rem',
                  }}
                >
                  {notice}
                </div>
              )}

              {/* 3-Column Horizontal Knockout Bracket */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 0.95fr 1.05fr',
                  gap: '1.25rem',
                  alignItems: 'center',
                }}
              >
                {/* Quarterfinals */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                  <div style={{ fontSize: '0.72rem', letterSpacing: '0.09em', color: '#A1AEA6', fontWeight: 600 }}>
                    ЧЕТВЕРТЬФИНАЛ
                  </div>
                  {sg.qf.map((m, idx) => (
                    <MatchCard key={idx} match={m} highlight={idx === 0 && sg.stage === 'qf'} />
                  ))}
                </div>

                {/* Semifinals */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.8rem' }}>
                  <div style={{ fontSize: '0.72rem', letterSpacing: '0.09em', color: '#A1AEA6', fontWeight: 600, marginBottom: '-1.1rem' }}>
                    ПОЛУФИНАЛ
                  </div>
                  {sg.sf.map((m, idx) => (
                    <MatchCard key={idx} match={m} highlight={idx === 0 && sg.stage === 'sf'} />
                  ))}
                </div>

                {/* Final + Photorealistic Gold Trophy Cup */}
                <div
                  style={{
                    padding: '1.1rem',
                    borderRadius: 18,
                    background: 'rgba(14, 31, 24, 0.85)',
                    border: '1px solid rgba(200, 159, 83, 0.45)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '0.8rem',
                  }}
                >
                  <div style={{ fontSize: '0.74rem', letterSpacing: '0.1em', color: '#C89F53', fontWeight: 700 }}>
                    ФИНАЛ • 1 НА 1
                  </div>

                  <div
                    style={{
                      width: 112,
                      height: 112,
                      borderRadius: 9999,
                      overflow: 'hidden',
                      border: '1.5px solid rgba(200, 159, 83, 0.55)',
                      boxShadow: '0 14px 32px rgba(0, 0, 0, 0.65)',
                    }}
                  >
                    <img
                      src="./v3/ui/trophy-cup.jpg"
                      alt="Золотой кубок Кубка Carta"
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    />
                  </div>

                  <div style={{ width: '100%' }}>
                    <MatchCard match={sg.finalMatch} highlight={sg.stage === 'final' || sg.stage === 'champion'} />
                  </div>

                  {/* Quick Live Showdown Result Preview */}
                  {duelCards && (
                    <div
                      style={{
                        width: '100%',
                        padding: '0.65rem 0.8rem',
                        borderRadius: 12,
                        background: 'rgba(12, 24, 19, 0.8)',
                        border: '1px solid #27332D',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '0.45rem',
                      }}
                    >
                      <div style={{ fontSize: '0.76rem', fontWeight: 600, color: '#C89F53' }}>{duelCards.resultText}</div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center' }}>
                          {duelCards.player.map((c, i) => (
                            <div key={c.id} style={{ marginLeft: i === 0 ? 0 : -14 }}>
                              <PlayingCard card={c} faceUp size="xs" dealFrom="none" locale={state.indexLocale} />
                            </div>
                          ))}
                        </div>
                        <span style={{ fontSize: '0.72rem', color: '#A1AEA6' }}>VS</span>
                        <div style={{ display: 'flex', alignItems: 'center' }}>
                          {duelCards.opp.map((c, i) => (
                            <div key={c.id} style={{ marginLeft: i === 0 ? 0 : -14 }}>
                              <PlayingCard card={c} faceUp size="xs" dealFrom="none" locale={state.indexLocale} />
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {sg.lastSummary && (
                    <div style={{ fontSize: '0.74rem', color: '#A1AEA6', textAlign: 'center', lineHeight: 1.35 }}>
                      {sg.lastSummary}
                    </div>
                  )}
                </div>
              </div>

              {/* Bottom Trophy Shelf & Exclusive Tournament Rewards + CTA */}
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.9rem',
                  paddingTop: '0.9rem',
                  borderTop: '1px solid #27332D',
                }}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem', flex: 1 }}>
                  {[
                    {
                      img: './v3/ui/trophy-cup.jpg',
                      title: 'Золотой Кубок',
                      sub: hasGoldCup ? `Получен (${state.cupsWon})` : '1 победа в турнире',
                      unlocked: hasGoldCup,
                    },
                    {
                      img: './v3/ui/reward-back.jpg',
                      title: 'Рубашка Гранд-Мастер',
                      sub: hasGrandMasterBack ? 'В вашей колоде' : 'Награда чемпиона',
                      unlocked: hasGrandMasterBack,
                    },
                    {
                      img: './v3/ui/reward-key.jpg',
                      title: 'VIP-ключ Привата',
                      sub: hasVipKey ? 'Открыта Лига IV' : '2 победы в Кубке',
                      unlocked: hasVipKey,
                    },
                  ].map((r) => (
                    <div
                      key={r.title}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.6rem',
                        padding: '0.48rem 0.75rem',
                        borderRadius: 14,
                        background: '#0E1F18',
                        border: r.unlocked ? '1px solid rgba(200, 159, 83, 0.55)' : '1px solid #27332D',
                        minWidth: 205,
                      }}
                    >
                      <img
                        src={r.img}
                        alt={r.title}
                        style={{
                          width: 38,
                          height: 38,
                          borderRadius: 9,
                          objectFit: 'cover',
                          filter: r.unlocked ? 'none' : 'grayscale(0.75) brightness(0.7)',
                        }}
                      />
                      <div>
                        <div style={{ fontSize: '0.8rem', fontWeight: 600, color: r.unlocked ? '#E5C375' : '#FAF6EE' }}>
                          {r.title}
                        </div>
                        <div style={{ fontSize: '0.7rem', color: '#A1AEA6' }}>{r.sub}</div>
                      </div>
                    </div>
                  ))}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  {!sg.active ? (
                    <button
                      type="button"
                      className="apple-btn apple-btn-brass"
                      style={{ padding: '0.65rem 1.75rem', fontSize: '0.86rem' }}
                      onClick={() => {
                        setDuelCards(null);
                        if (sg.stage !== 'idle') resetSitGo();
                        const res = enterSitGo(selectedBuyIn);
                        if (!res.ok) setNotice(res.reason ?? 'Недостаточно средств');
                        else setNotice(null);
                      }}
                    >
                      {sg.stage === 'idle' ? `Войти в турнир (${selectedBuyIn.toLocaleString('ru-RU')} ₽)` : `Новый турнир (${selectedBuyIn.toLocaleString('ru-RU')} ₽)`}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="apple-btn apple-btn-brass"
                      style={{ padding: '0.65rem 1.75rem', fontSize: '0.86rem' }}
                      onClick={runLiveDuel}
                    >
                      Сыграть: {stageLabel} vs {currentOpponent}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

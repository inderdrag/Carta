import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AccountMode,
  CLUB_ASSETS,
  STAKES_LEAGUES,
  formatMoney,
  useEconomy,
} from '../../core/economy';
import { SPRING_SHEET } from '../../core/springs';
import {
  IconArrowDownLeft,
  IconArrowUpRight,
  IconCheck,
  IconClose,
  IconFaceId,
  IconVault,
  SuitPip,
} from '../icons/Icons';

/**
 * Stitch Screen 9 (`carta_wallet`): Кошелёк клуба
 */
export const CartaWalletModal: React.FC<{
  open: boolean;
  accountLocked?: boolean;
  onClose: () => void;
}> = ({ open, onClose, accountLocked }) => {
  const {
    state,
    vipTier,
    playerLevel,
    activeLeague,
    creditLimitRub,
    remainingDailyCardRub,
    sharePriceRub,
    setAccountMode,
    setSelectedLeague,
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
  } = useEconomy();

  const [tab, setTab] = useState<'career' | 'invest' | 'bank' | 'ledger'>('career');
  const [faceIdAnim, setFaceIdAnim] = useState<{ label: string; done: boolean } | null>(null);
  const [fxFrom, setFxFrom] = useState<AccountMode>('real_rub');
  const [fxTo, setFxTo] = useState<AccountMode>('real_usd');
  const [fxAmount, setFxAmount] = useState<string>('2500');
  const [withdrawAmount, setWithdrawAmount] = useState<string>('2000');
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  };

  const triggerApplePayDeposit = (amount: number, currency: 'RUB' | 'USD') => {
    const sym = currency === 'USD' ? `$${amount}` : `${amount.toLocaleString('ru-RU')} ₽`;
    setFaceIdAnim({ label: `Apple Pay • ${sym}`, done: false });
    setTimeout(() => {
      const res = depositReal(amount, currency);
      if (res.ok) {
        setFaceIdAnim({ label: `Зачислено ${sym}`, done: true });
      } else {
        setFaceIdAnim(null);
        if (res.reason) showToast(res.reason);
        return;
      }
      setTimeout(() => setFaceIdAnim(null), 800);
    }, 520);
  };

  const today = new Date().toISOString().slice(0, 10);
  const dailyAvailable = state.lastDailyClaimDate !== today;
  const xpPct = Math.min(100, Math.round((playerLevel.currentXp / Math.max(1, playerLevel.nextLevelXp)) * 100));
  const prevRate = state.usdRateHistory[state.usdRateHistory.length - 2] ?? state.usdRate;
  const rateDelta = Math.round((state.usdRate - prevRate) * 100) / 100;

  // Build SVG polyline points for live USD/RUB chart
  const ratePoints = (() => {
    const hist = state.usdRateHistory.length >= 2 ? state.usdRateHistory : [91.8, 92.1, 92.4];
    const min = Math.min(...hist) - 0.3;
    const max = Math.max(...hist) + 0.3;
    return hist
      .map((v, i) => {
        const x = Math.round((i / (hist.length - 1)) * 92) + 4;
        const y = Math.round(28 - ((v - min) / Math.max(0.1, max - min)) * 22);
        return `${x},${y}`;
      })
      .join(' ');
  })();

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
            background: 'var(--material-scrim)',
            backdropFilter: 'blur(12px)',
            zIndex: 200,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.25rem',
          }}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Кошелёк клуба"
            initial={{ opacity: 0, y: 30, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98, transition: { duration: 0.16 } }}
            transition={SPRING_SHEET}
            onClick={(e) => e.stopPropagation()}
            className="apple-sheet club-dialog wallet-dialog"
            tabIndex={-1}
            style={{
              width: '100%',
              maxWidth: 1060,
              maxHeight: '92vh',
              borderRadius: 28,
              padding: '1.6rem 1.85rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.25rem',
              overflowY: 'auto',
              position: 'relative',
            }}
          >
            {/* Header */}
            <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                <SuitPip suit="spades" size={19} colorOverride="#C8232C" />
                <h2 className="font-display" style={{ margin: 0, fontSize: '1.25rem', fontWeight: 600 }}>
                  Кошелёк клуба
                </h2>
              </div>

              <button type="button" className="apple-btn" onClick={onClose} style={{ padding: '0.34rem 0.85rem', color: 'var(--fg-secondary)' }}>
                <IconClose size={14} />
                <span>Закрыть</span>
              </button>
            </header>

            {/* Face ID Overlay */}
            <AnimatePresence>
              {faceIdAnim && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    zIndex: 40,
                    background: 'rgba(12, 24, 19, 0.88)',
                    backdropFilter: 'blur(16px)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.75rem',
                    color: '#FAF6EE',
                  }}
                >
                  <div
                    style={{
                      width: 68,
                      height: 68,
                      borderRadius: 20,
                      background: faceIdAnim.done ? 'rgba(46, 125, 91, 0.3)' : 'rgba(255,255,255,0.08)',
                      border: `1.5px solid ${faceIdAnim.done ? '#3AC486' : 'rgba(255,255,255,0.28)'}`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {faceIdAnim.done ? <IconCheck size={32} color="#3AC486" /> : <IconFaceId size={34} color="#FAF6EE" />}
                  </div>
                  <div className="type-title">{faceIdAnim.label}</div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Top Section: Brushed Dark Carta Titanium Card (4 cols) + 3 Balance Tiles & Level Bar (8 cols) */}
            <section
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
                gap: '1.2rem',
                alignItems: 'stretch',
              }}
            >
              {/* Sleek Brushed Titanium 3D Club Card */}
              <div
                className="titanium-card"
                style={{
                  borderRadius: 18,
                  padding: '1.25rem 1.35rem',
                  border: '1px solid rgba(250, 246, 238, 0.15)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  minHeight: 168,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    <SuitPip suit="spades" size={16} colorOverride="#C8232C" />
                    <span className="font-display" style={{ fontSize: '1.06rem', color: '#FAF6EE', fontWeight: 600 }}>
                      Carta Titanium
                    </span>
                  </div>
                  <div
                    style={{
                      width: 32,
                      height: 23,
                      borderRadius: 5,
                      border: '1px solid rgba(200, 159, 83, 0.5)',
                      background: 'rgba(200, 159, 83, 0.14)',
                    }}
                  />
                </div>

                <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', paddingTop: '1.5rem' }}>
                  <div>
                    <div style={{ fontSize: '0.73rem', color: '#A1AEA6' }}>Привилегия клуба</div>
                    <div className="font-mono tabular" style={{ fontSize: '0.84rem', color: '#FAF6EE', letterSpacing: '0.08em', marginTop: 2 }}>
                      •••• 4092
                    </div>
                  </div>
                  <span style={{ fontSize: '0.76rem', fontWeight: 600, color: '#C89F53' }}>
                    Ур. {playerLevel.level} • {vipTier.name}
                  </span>
                </div>
              </div>

              {/* Right Column: 3 Balance Tiles + Level/XP Progress Hairline */}
              <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.85rem', gridColumn: 'span 1' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.7rem' }}>
                  {(
                    [
                      { mode: 'real_rub' as AccountMode, label: 'Карьера', val: state.rub, gold: false },
                      { mode: 'real_usd' as AccountMode, label: 'Валюта', val: state.usd, gold: false },
                      { mode: 'virtual' as AccountMode, label: 'Фишки', val: state.chips, gold: true },
                    ] as const
                  ).map((acc) => {
                    const active = state.accountMode === acc.mode;
                    return (
                      <button
                        key={acc.mode}
                        type="button"
                        onClick={() => setAccountMode(acc.mode)}
                        disabled={accountLocked}
                        title={accountLocked ? 'Сменить счёт можно в меню игр' : undefined}
                        style={{
                          textAlign: 'left',
                          padding: '0.85rem 1rem',
                          borderRadius: 16,
                          background: 'rgba(19, 38, 30, 0.85)',
                          border: active ? '1.5px solid #C89F53' : '1px solid var(--border-subtle)',
                          cursor: accountLocked ? 'default' : 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                          gap: '0.45rem',
                        }}
                      >
                        <span style={{ fontSize: '0.74rem', color: 'var(--fg-secondary)' }}>{acc.label}</span>
                        <span
                          className="font-mono tabular"
                          style={{
                            fontSize: '1.18rem',
                            fontWeight: 600,
                            color: acc.gold ? '#C89F53' : '#FAF6EE',
                          }}
                        >
                          {formatMoney(acc.val, acc.mode)}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Level/XP Progress Hairline */}
                <div
                  style={{
                    borderRadius: 16,
                    padding: '0.75rem 1rem',
                    background: 'rgba(19, 38, 30, 0.72)',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.45rem',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                      Уровень {playerLevel.level} • {vipTier.name}
                    </span>
                    <span className="font-mono tabular" style={{ fontSize: '0.76rem', color: 'var(--fg-secondary)' }}>
                      {playerLevel.currentXp.toLocaleString('ru-RU')} / {playerLevel.nextLevelXp.toLocaleString('ru-RU')} XP
                    </span>
                  </div>
                  <div style={{ height: 5, borderRadius: 999, background: 'rgba(250,246,238,0.1)', overflow: 'hidden' }}>
                    <div style={{ width: `${xpPct}%`, height: '100%', background: '#C89F53', borderRadius: 999 }} />
                  </div>
                </div>
              </div>
            </section>

            {/* 4-Segment Tab Bar */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.65rem' }}>
              <div className="apple-segmented">
                <button type="button" className="apple-segment" data-active={tab === 'career'} onClick={() => setTab('career')}>
                  Карьера и Лиги
                </button>
                <button type="button" className="apple-segment" data-active={tab === 'invest'} onClick={() => setTab('invest')}>
                  Биржа и Активы
                </button>
                <button type="button" className="apple-segment" data-active={tab === 'bank'} onClick={() => setTab('bank')}>
                  Банк и Кредит
                </button>
                <button type="button" className="apple-segment" data-active={tab === 'ledger'} onClick={() => setTab('ledger')}>
                  История
                </button>
              </div>

              {dailyAvailable && (
                <button
                  type="button"
                  className="apple-btn apple-btn-brass"
                  onClick={() => {
                    if (claimDailyGrant()) showToast('Ежедневная стипендия зачислена');
                  }}
                >
                  Стипендия дня
                </button>
              )}
            </div>

            {toast && (
              <div
                style={{
                  padding: '0.55rem 0.95rem',
                  borderRadius: 12,
                  background: 'var(--accent-brass-soft)',
                  border: '1px solid var(--accent-brass)',
                  fontSize: '0.82rem',
                }}
              >
                {toast}
              </div>
            )}

            {/* TAB 1: Stitch 2-Column Career Layout (Left: 2x2 Leagues + Cup 1-2-3 | Right: Contracts + USD/RUB Sparkline) */}
            {tab === 'career' && (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
                  gap: '1.15rem',
                  alignItems: 'start',
                }}
              >
                {/* Left: 4 Stakes Leagues + Knockout Cup 1-2-3 */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.65rem' }}>
                    {STAKES_LEAGUES.map((lg) => {
                      const active = activeLeague.id === lg.id;
                      const unlocked =
                        state.ownedAssets.includes('vip-key') ||
                        playerLevel.level >= lg.minPlayerLevel ||
                        state.rub >= lg.minRubBankroll;
                      return (
                        <button
                          key={lg.id}
                          type="button"
                          onClick={() => {
                            const res = setSelectedLeague(lg.id);
                            if (!res.ok && res.reason) showToast(res.reason);
                          }}
                          style={{
                            padding: '0.85rem 1rem',
                            borderRadius: 16,
                            background: 'rgba(19, 38, 30, 0.65)',
                            border: active ? '1.5px solid #C89F53' : '1px solid var(--border-subtle)',
                            textAlign: 'left',
                            cursor: 'pointer',
                            opacity: unlocked ? 1 : 0.58,
                            color: 'var(--fg-primary)',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                            <span style={{ fontWeight: 600, fontSize: '0.86rem' }}>
                              {lg.name.replace(/^Лига [IVX]+ • /, '')}
                            </span>
                            {active ? (
                              <span style={{ fontSize: '0.68rem', color: '#C89F53', fontWeight: 600 }}>Активна</span>
                            ) : unlocked ? (
                              <span
                                style={{
                                  padding: '1px 7px',
                                  borderRadius: 999,
                                  background: '#2E7D5B',
                                  color: '#FAF6EE',
                                  fontSize: '0.66rem',
                                  fontWeight: 600,
                                }}
                              >
                                Открыто
                              </span>
                            ) : (
                              <span style={{ fontSize: '0.68rem', color: 'var(--fg-secondary)' }}>Ур. {lg.minPlayerLevel}</span>
                            )}
                          </div>
                          <div className="font-mono tabular" style={{ fontSize: '0.75rem', color: 'var(--fg-secondary)', marginTop: 6 }}>
                            {lg.stakesRub[0].toLocaleString('ru-RU')} – {lg.stakesRub[3].toLocaleString('ru-RU')} ₽
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Knockout Cup Step Tracker (1 - 2 - 3) */}
                  <div
                    style={{
                      borderRadius: 16,
                      padding: '0.9rem 1.1rem',
                      background: 'rgba(19, 38, 30, 0.65)',
                      border: '1px solid var(--border-subtle)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.9rem',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>
                        Кубок ×4.8 • {state.cupRun.active ? `${state.cupRun.wins}/3 побед` : `Трофеев: ${state.cupsWon}`}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--fg-secondary)', marginTop: 2 }}>
                        {state.cupRun.active
                          ? 'Серия побед до двух поражений'
                          : 'Выиграйте 3 партии для множителя куша ×4.8'}
                      </div>
                    </div>

                    {state.cupRun.active ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        {[1, 2, 3].map((step) => {
                          const done = state.cupRun.wins >= step;
                          return (
                            <React.Fragment key={step}>
                              {step > 1 && <div style={{ width: 12, height: 1, background: 'var(--border-subtle)' }} />}
                              <span
                                className="font-mono"
                                style={{
                                  width: 26,
                                  height: 26,
                                  borderRadius: 999,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  fontSize: '0.74rem',
                                  fontWeight: 700,
                                  background: done ? '#C89F53' : 'rgba(255,255,255,0.06)',
                                  color: done ? '#16171A' : 'var(--fg-secondary)',
                                }}
                              >
                                {step}
                              </span>
                            </React.Fragment>
                          );
                        })}
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="apple-btn apple-btn-brass"
                        style={{ padding: '0.36rem 0.85rem', fontSize: '0.78rem' }}
                        onClick={() => {
                          const buyIn = state.accountMode === 'real_usd' ? 10 : 500;
                          const res = startCupRun(buyIn);
                          if (res.ok) showToast('Кубок начался!');
                          else if (res.reason) showToast(res.reason);
                        }}
                      >
                        Старт ({state.accountMode === 'real_usd' ? '$10' : state.accountMode === 'virtual' ? '500 ◈' : '500 ₽'})
                      </button>
                    )}
                  </div>
                </div>

                {/* Right: Contracts Box + Live USD/RUB Ticker Box */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                  <div
                    style={{
                      borderRadius: 18,
                      padding: '0.95rem 1.15rem',
                      background: 'rgba(19, 38, 30, 0.65)',
                      border: '1px solid var(--border-subtle)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.65rem',
                    }}
                  >
                    <div style={{ fontSize: '0.72rem', fontWeight: 600, letterSpacing: '0.06em', color: 'var(--fg-secondary)' }}>
                      КОНТРАКТЫ ДНЯ
                    </div>
                    {state.contracts.map((c, idx) => {
                      const ready = !c.claimed && c.progress >= c.target;
                      return (
                        <div
                          key={c.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '0.75rem',
                            paddingTop: idx > 0 ? '0.55rem' : 0,
                            borderTop: idx > 0 ? '1px solid var(--border-subtle)' : 'none',
                          }}
                        >
                          <div>
                            <div style={{ fontSize: '0.85rem', fontWeight: 500 }}>{c.title}</div>
                            <div className="font-mono tabular" style={{ fontSize: '0.74rem', color: '#C89F53', marginTop: 2 }}>
                              +{c.rewardRub.toLocaleString('ru-RU')} ₽ • +{c.rewardChips} ◈
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={!ready}
                            className={ready ? 'apple-btn apple-btn-emerald' : 'apple-btn'}
                            style={{ padding: '0.32rem 0.82rem', fontSize: '0.76rem' }}
                            onClick={() => {
                              claimContract(c.id);
                              showToast('Награда контракта зачислена');
                            }}
                          >
                            {c.claimed ? 'Готово' : ready ? 'Забрать' : `${c.progress}/${c.target}`}
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {/* Live USD/RUB & House Shares Mini Widget */}
                  <div
                    onClick={() => setTab('invest')}
                    role="button"
                    tabIndex={0}
                    style={{
                      borderRadius: 16,
                      padding: '0.85rem 1.15rem',
                      background: 'rgba(19, 38, 30, 0.65)',
                      border: '1px solid var(--border-subtle)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      cursor: 'pointer',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--fg-secondary)' }}>
                        USD / RUB • Доли Дома ({state.houseShares} шт.)
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
                        <span className="font-mono tabular" style={{ fontSize: '1rem', fontWeight: 600 }}>
                          {state.usdRate.toFixed(2)} ₽
                        </span>
                        <span
                          className="font-mono tabular"
                          style={{
                            padding: '1px 7px',
                            borderRadius: 999,
                            fontSize: '0.72rem',
                            background: rateDelta >= 0 ? 'rgba(46,125,91,0.28)' : 'rgba(200,35,44,0.24)',
                            color: rateDelta >= 0 ? '#7CE0B3' : '#F28B91',
                          }}
                        >
                          {rateDelta >= 0 ? '+' : ''}
                          {rateDelta.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    <svg width="98" height="32" viewBox="0 0 100 32" fill="none" aria-hidden="true">
                      <polyline
                        points={ratePoints}
                        stroke="#2E7D5B"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: FX Market, Dividend Shares & Club Assets */}
            {tab === 'invest' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
                <div className="apple-surface" style={{ borderRadius: 18, padding: '1rem 1.15rem' }}>
                  <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>
                    Валютная биржа • $1 = {state.usdRate.toFixed(2)} ₽
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center', marginTop: '0.75rem' }}>
                    <select
                      value={fxFrom}
                      onChange={(e) => setFxFrom(e.target.value as AccountMode)}
                      style={{ padding: '0.42rem 0.7rem', borderRadius: 11, background: 'var(--bg-elevated)', color: 'var(--fg-primary)', border: '1px solid var(--border-subtle)' }}
                    >
                      <option value="real_rub">Из Рублей (₽)</option>
                      <option value="real_usd">Из Долларов ($)</option>
                      <option value="virtual">Из Фишек (◈ сверх 2000)</option>
                    </select>
                    <span>→</span>
                    <select
                      value={fxTo}
                      onChange={(e) => setFxTo(e.target.value as AccountMode)}
                      style={{ padding: '0.42rem 0.7rem', borderRadius: 11, background: 'var(--bg-elevated)', color: 'var(--fg-primary)', border: '1px solid var(--border-subtle)' }}
                    >
                      <option value="real_usd">В Доллары ($)</option>
                      <option value="real_rub">В Рубли (₽)</option>
                      <option value="virtual">В Фишки (◈)</option>
                    </select>
                    <input
                      type="number"
                      min={1}
                      value={fxAmount}
                      onChange={(e) => setFxAmount(e.target.value)}
                      className="font-mono"
                      style={{ width: 100, padding: '0.42rem 0.68rem', borderRadius: 11, background: 'var(--bg-elevated)', color: 'var(--fg-primary)', border: '1px solid var(--border-subtle)' }}
                    />
                    <button
                      type="button"
                      className="apple-btn apple-btn-emerald"
                      onClick={() => {
                        if (exchangeCurrency(fxFrom, fxTo, Number(fxAmount))) showToast('Обмен выполнен');
                        else showToast('Проверьте сумму и резерв');
                      }}
                    >
                      Обменять
                    </button>
                  </div>
                </div>

                <div className="apple-surface" style={{ borderRadius: 18, padding: '1rem 1.15rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.8rem' }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>Доли Карточного Дома: {state.houseShares} шт.</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--fg-secondary)', marginTop: 2 }}>
                      +75 ₽ дивидендов за каждую раздачу • Накоплено: <strong className="font-mono">{state.unclaimedDividendsRub.toLocaleString('ru-RU')} ₽</strong>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '0.45rem' }}>
                    {state.unclaimedDividendsRub > 0 && (
                      <button type="button" className="apple-btn apple-btn-emerald" onClick={claimDividends}>
                        Забрать {state.unclaimedDividendsRub.toLocaleString('ru-RU')} ₽
                      </button>
                    )}
                    <button
                      type="button"
                      className="apple-btn apple-btn-brass"
                      onClick={() => {
                        const res = buyHouseShare();
                        if (res.ok) showToast('Куплена +1 Доля Дома');
                        else if (res.reason) showToast(res.reason);
                      }}
                    >
                      Купить долю ({sharePriceRub.toLocaleString('ru-RU')} ₽)
                    </button>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.65rem' }}>
                  {CLUB_ASSETS.map((asset) => {
                    const owned = state.ownedAssets.includes(asset.id);
                    return (
                      <div key={asset.id} className="apple-surface" style={{ borderRadius: 16, padding: '0.85rem 1rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.6rem' }}>
                        <div>
                          <div style={{ fontSize: '0.86rem', fontWeight: 600 }}>{asset.name}</div>
                          <div style={{ fontSize: '0.76rem', color: 'var(--fg-secondary)', marginTop: 3 }}>{asset.effectLabel}</div>
                        </div>
                        <button
                          type="button"
                          disabled={owned}
                          className={owned ? 'apple-btn' : 'apple-btn apple-btn-brass'}
                          style={{ alignSelf: 'flex-start', padding: '0.3rem 0.8rem', fontSize: '0.76rem' }}
                          onClick={() => {
                            const res = buyClubAsset(asset.id);
                            if (res.ok) showToast(`Приобретено: ${asset.name}`);
                            else if (res.reason) showToast(res.reason);
                          }}
                        >
                          {owned ? 'Активно' : `${asset.priceRub.toLocaleString('ru-RU')} ₽`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 3: Bank, Safe & Credit Line */}
            {tab === 'bank' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                <div className="apple-surface" style={{ borderRadius: 18, padding: '1rem 1.15rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>Сейф (+1% / 3 игры) и Кэшбэк</div>
                    <div className="font-mono tabular" style={{ fontSize: '0.78rem', color: 'var(--fg-secondary)', marginTop: 3 }}>
                      Сейф: {state.vaultRub.toLocaleString('ru-RU')} ₽ • Кэшбэк: {state.rakebackRub.toLocaleString('ru-RU')} ₽ / {state.rakebackChips} ◈
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                    <button type="button" className="apple-btn" onClick={() => moveVault('to_vault', 'real_rub', 1000)}>
                      <IconVault size={14} /> +1 000 ₽ в сейф
                    </button>
                    <button type="button" className="apple-btn" onClick={() => moveVault('from_vault', 'real_rub', 1000)}>
                      Снять 1 000 ₽
                    </button>
                    {(state.rakebackRub > 0 || state.rakebackChips > 0) && (
                      <button type="button" className="apple-btn apple-btn-emerald" onClick={claimRakeback}>
                        Забрать кэшбэк
                      </button>
                    )}
                  </div>
                </div>

                <div className="apple-surface" style={{ borderRadius: 18, padding: '1rem 1.15rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>
                      Кредитная линия Дома • Лимит {creditLimitRub.toLocaleString('ru-RU')} ₽
                    </div>
                    <div style={{ fontSize: '0.78rem', color: state.debtRub > 0 ? '#E87C82' : 'var(--fg-secondary)', marginTop: 2 }}>
                      {state.debtRub > 0
                        ? `Долг: ${state.debtRub.toLocaleString('ru-RU')} ₽ (автопогашение 20% с выигрышей)`
                        : 'Ставка 10% • Мгновенное пополнение оборотного банкролла'}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '0.45rem' }}>
                    <button
                      type="button"
                      className="apple-btn"
                      onClick={() => {
                        const res = takeCredit(2500);
                        if (res.ok) showToast('Кредит +2 500 ₽ зачислен');
                        else if (res.reason) showToast(res.reason);
                      }}
                    >
                      Взять 2 500 ₽
                    </button>
                    {state.debtRub > 0 && (
                      <button type="button" className="apple-btn apple-btn-emerald" onClick={() => repayCredit(state.debtRub)}>
                        Погасить долг
                      </button>
                    )}
                  </div>
                </div>

                <div className="apple-surface" style={{ borderRadius: 18, padding: '1rem 1.15rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>Carta Titanium •••• 4092 (Apple Pay)</div>
                    <div className="font-mono tabular" style={{ fontSize: '0.76rem', color: 'var(--fg-secondary)', marginTop: 2 }}>
                      Дневной лимит пополнения: {remainingDailyCardRub.toLocaleString('ru-RU')} ₽
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
                    <button type="button" className="apple-btn" disabled={remainingDailyCardRub < 1000} onClick={() => triggerApplePayDeposit(1000, 'RUB')}>
                      +1 000 ₽
                    </button>
                    <button type="button" className="apple-btn" disabled={remainingDailyCardRub < 2500} onClick={() => triggerApplePayDeposit(2500, 'RUB')}>
                      +2 500 ₽
                    </button>
                    {state.rub < 100 && state.chips < 100 && (
                      <button type="button" className="apple-btn apple-btn-brass" onClick={() => claimRecoveryGrant()}>
                        Поддержка 500 ₽
                      </button>
                    )}
                    <input
                      type="number"
                      min={100}
                      value={withdrawAmount}
                      onChange={(e) => setWithdrawAmount(e.target.value)}
                      className="font-mono"
                      style={{ width: 92, padding: '0.36rem 0.6rem', borderRadius: 10, border: '1px solid var(--border-subtle)', background: 'var(--bg-elevated)', color: 'var(--fg-primary)' }}
                    />
                    <button
                      type="button"
                      className="apple-btn"
                      disabled={state.debtRub > 0}
                      onClick={() => {
                        if (withdrawReal(Number(withdrawAmount), 'RUB')) showToast('Выведено на карту •••• 4092');
                        else showToast('Проверьте баланс');
                      }}
                    >
                      <IconArrowUpRight size={14} /> Вывести
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: Ledger */}
            {tab === 'ledger' && (
              <div className="apple-surface" style={{ borderRadius: 18, overflow: 'hidden' }}>
                {state.ledger.map((item, idx) => {
                  const pos = item.amount >= 0;
                  return (
                    <div
                      key={item.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '0.68rem 1.05rem',
                        borderBottom: idx < state.ledger.length - 1 ? '1px solid var(--border-subtle)' : 'none',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                        {pos ? <IconArrowDownLeft size={15} color="#2E7D5B" /> : <IconArrowUpRight size={15} color="#A1AEA6" />}
                        <div>
                          <div style={{ fontSize: '0.85rem', fontWeight: 500 }}>{item.title}</div>
                          <div style={{ fontSize: '0.74rem', color: 'var(--fg-secondary)' }}>{item.subtitle}</div>
                        </div>
                      </div>
                      <span className="font-mono tabular" style={{ fontSize: '0.85rem', fontWeight: 600, color: pos ? '#6CD4A6' : '#FAF6EE' }}>
                        {pos ? '+' : ''}
                        {formatMoney(item.amount, item.account)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

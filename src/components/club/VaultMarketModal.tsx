import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CLUB_DAILY_EVENTS, formatMoney, useEconomy } from '../../core/economy';
import { foley } from '../../core/audio';
import { SPRING_SHEET } from '../../core/springs';
import { IconClose } from '../icons/Icons';

export const VaultMarketModal: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const {
    state,
    moveVault,
    toggleAutoVault,
    claimVaultDailyYield,
    placeAuctionBid,
    setSelectedLeague,
  } = useEconomy();

  const [amount, setAmount] = useState(1000);
  const [notice, setNotice] = useState<string | null>(null);
  const [countdownSec, setCountdownSec] = useState(4 * 3600 + 18 * 60 + 22);

  useEffect(() => {
    if (!open) return;
    const t = window.setInterval(() => setCountdownSec((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => window.clearInterval(t);
  }, [open]);

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 3200);
  };

  const hh = String(Math.floor(countdownSec / 3600)).padStart(2, '0');
  const mm = String(Math.floor((countdownSec % 3600) / 60)).padStart(2, '0');
  const ss = String(countdownSec % 60).padStart(2, '0');

  const maxSlider = Math.max(500, Math.min(50000, Math.max(state.rub, state.vaultRub)));
  const safeAmount = Math.min(amount, maxSlider);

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
            padding: '1.25rem',
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: 30, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98, transition: { duration: 0.16 } }}
            transition={SPRING_SHEET}
            onClick={(e) => e.stopPropagation()}
            className="apple-sheet club-dialog vault-dialog"
            role="dialog" aria-modal="true" aria-label="Сейф и рынок" tabIndex={-1}
            style={{
              width: '100%',
              maxWidth: 1020,
              maxHeight: '92vh',
              borderRadius: 24,
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              background: 'rgba(12, 24, 19, 0.96)',
              border: '1px solid rgba(200, 159, 83, 0.28)',
            }}
          >
            {/* Header matching Stitch Vault Screen */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '1rem',
                padding: '1.15rem 1.75rem',
                borderBottom: '1px solid var(--border-subtle)',
              }}
            >
              <div>
                <h2 className="font-display" style={{ margin: 0, fontSize: '1.5rem', fontWeight: 600, color: '#FAF6EE' }}>
                  Сейф и рынок клуба
                </h2>
                <div style={{ fontSize: '0.8rem', color: '#A1AEA6', marginTop: 2 }}>
                  Карточный клуб Carta • Защита от тильта, события дня и закрытый аукцион
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <div
                  className="font-mono tabular"
                  style={{
                    padding: '0.35rem 0.95rem',
                    borderRadius: 9999,
                    background: '#13261E',
                    border: '1px solid #27332D',
                    fontSize: '0.8rem',
                    color: '#FAF6EE',
                  }}
                >
                  Касса стола: {formatMoney(state.rub, 'real_rub')}
                </div>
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

            {notice && (
              <div
                style={{
                  margin: '0.75rem 1.75rem 0',
                  padding: '0.52rem 1rem',
                  borderRadius: 12,
                  background: 'rgba(200, 159, 83, 0.16)',
                  border: '1px solid rgba(200, 159, 83, 0.48)',
                  color: '#FAF6EE',
                  fontSize: '0.82rem',
                  fontWeight: 500,
                }}
              >
                {notice}
              </div>
            )}

            {/* Two-Column Stitch Body */}
            <div
              style={{
                padding: '1.35rem 1.75rem 1.65rem',
                overflowY: 'auto',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
                gap: '1.4rem',
              }}
            >
              {/* LEFT COLUMN: Bankroll Vault (Защита от тильта) */}
              <div
                style={{
                  padding: '1.25rem',
                  borderRadius: 20,
                  background: '#0E1F18',
                  border: '1px solid #27332D',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '1.1rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                  <span style={{ fontSize: '1.02rem', fontWeight: 600, color: '#FAF6EE' }}>
                    Клубный Сейф • Защита от тильта
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const res = claimVaultDailyYield();
                      flash(res.ok ? `Начислено +${res.amount} ₽ процентов по сейфу` : res.reason ?? '');
                    }}
                    style={{
                      padding: '4px 12px',
                      borderRadius: 9999,
                      background: '#2E7D5B',
                      border: 'none',
                      color: '#FAF6EE',
                      fontFamily: 'var(--font-mono)',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                    title="Забрать ежедневный процент +1.5%"
                  >
                    +1.5% / день
                  </button>
                </div>

                {/* Machined Gunmetal & Brass Safe Dial Card */}
                <div
                  style={{
                    padding: '1.1rem',
                    borderRadius: 16,
                    background: 'rgba(12, 24, 19, 0.72)',
                    border: '1px solid #27332D',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '1.15rem',
                  }}
                >
                  <div
                    style={{
                      width: 108,
                      height: 108,
                      borderRadius: 9999,
                      overflow: 'hidden',
                      border: '1.5px solid rgba(200, 159, 83, 0.55)',
                      boxShadow: '0 10px 24px rgba(0, 0, 0, 0.6)',
                      flexShrink: 0,
                    }}
                  >
                    <img
                      src="./v3/ui/safe-dial.jpg"
                      alt="Механический замок сейфа"
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    />
                  </div>
                  <div>
                    <div style={{ fontSize: '0.72rem', letterSpacing: '0.08em', color: '#A1AEA6', fontWeight: 600 }}>
                      ЗАЩИЩЁННЫЙ БАЛАНС
                    </div>
                    <div
                      className="font-mono tabular"
                      style={{ fontSize: '1.95rem', fontWeight: 700, color: '#FAF6EE', lineHeight: 1.15, marginTop: 4 }}
                    >
                      ₽ {Math.round(state.vaultRub).toLocaleString('ru-RU')}
                    </div>
                    <div style={{ fontSize: '0.74rem', color: '#A1AEA6', marginTop: 6, lineHeight: 1.35 }}>
                      Средства защищены от случайных ставок и приносят сложный процент.
                    </div>
                  </div>
                </div>

                {/* Amount Slider + Deposit / Withdraw Pills */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem' }}>
                    <span style={{ color: '#A1AEA6' }}>Сумма перевода</span>
                    <span className="font-mono tabular" style={{ color: '#C89F53', fontWeight: 600 }}>
                      {safeAmount.toLocaleString('ru-RU')} ₽
                    </span>
                  </div>
                  <input
                    type="range"
                    className="raise-slider"
                    min={100}
                    max={maxSlider}
                    step={100}
                    value={safeAmount}
                    onChange={(e) => setAmount(Number(e.target.value))}
                    style={{ width: '100%' }}
                  />
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
                    <button
                      type="button"
                      className="apple-btn apple-btn-brass"
                      style={{ padding: '0.62rem 1rem' }}
                      onClick={() => {
                        foley.vaultLock();
                        const ok = moveVault('to_vault', 'real_rub', safeAmount);
                        flash(ok ? `Убрано в сейф ${safeAmount.toLocaleString('ru-RU')} ₽` : 'Недостаточно средств в кассе');
                      }}
                    >
                      Убрать в сейф
                    </button>
                    <button
                      type="button"
                      className="apple-btn"
                      style={{ padding: '0.62rem 1rem', background: '#13261E' }}
                      onClick={() => {
                        const ok = moveVault('from_vault', 'real_rub', safeAmount);
                        flash(ok ? `Возвращено в кассу ${safeAmount.toLocaleString('ru-RU')} ₽` : 'В сейфе меньше указанной суммы');
                      }}
                    >
                      Забрать
                    </button>
                  </div>
                </div>

                {/* Apple Toggle: Auto-Vault 20% of Winnings */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.8rem',
                    paddingTop: '0.8rem',
                    borderTop: '1px solid #27332D',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '0.86rem', fontWeight: 600, color: '#FAF6EE' }}>
                      Авто-сейф 20% от выигрыша
                    </div>
                    <div style={{ fontSize: '0.74rem', color: '#A1AEA6' }}>
                      Автоматически фиксирует прибыль после каждой крупной раздачи
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={state.autoVaultEnabled}
                    onClick={toggleAutoVault}
                    style={{
                      width: 48,
                      height: 28,
                      borderRadius: 9999,
                      border: 'none',
                      padding: 3,
                      background: state.autoVaultEnabled ? '#2E7D5B' : '#27332D',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: state.autoVaultEnabled ? 'flex-end' : 'flex-start',
                      transition: 'background 160ms ease',
                      flexShrink: 0,
                    }}
                  >
                    <span
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: 9999,
                        background: '#FAF6EE',
                        boxShadow: '0 2px 5px rgba(0,0,0,0.4)',
                      }}
                    />
                  </button>
                </div>
              </div>

              {/* RIGHT COLUMN: Live Club Events + Rare Card Back Auction */}
              <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '1rem' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  <div style={{ fontSize: '1.02rem', fontWeight: 600, color: '#FAF6EE' }}>
                    События дня и Аукцион
                  </div>

                  {CLUB_DAILY_EVENTS.map((ev) => (
                    <div
                      key={ev.id}
                      onClick={() => {
                        if (ev.id === 'hermitage-open') {
                          const res = setSelectedLeague('club');
                          flash(res.ok ? 'Вы вошли в Салон «Эрмитаж» (Лига II)!' : res.reason ?? '');
                        }
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.75rem',
                        padding: '0.8rem 1rem',
                        borderRadius: 14,
                        background: '#0E1F18',
                        border: '1px solid #27332D',
                        borderLeft: `3px solid ${ev.accent}`,
                        cursor: ev.id === 'hermitage-open' ? 'pointer' : 'default',
                      }}
                    >
                      <span style={{ fontSize: '0.84rem', color: '#FAF6EE', fontWeight: 500 }}>{ev.title}</span>
                      <span
                        className="font-mono"
                        style={{ fontSize: '0.76rem', color: ev.accent, fontWeight: 600, whiteSpace: 'nowrap' }}
                      >
                        {ev.badge}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Rare Collector Card Back Auction */}
                <div
                  style={{
                    padding: '1.15rem',
                    borderRadius: 18,
                    background: '#0E1F18',
                    border: '1px solid rgba(200, 159, 83, 0.42)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.9rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                    <div>
                      <div style={{ fontSize: '0.96rem', fontWeight: 600, color: '#FAF6EE' }}>
                        Аукцион редкой рубашки дня
                      </div>
                      <div style={{ fontSize: '0.74rem', color: '#A1AEA6' }}>
                        Коллекционное издание «{state.dailyAuction.itemTitle}»
                      </div>
                    </div>
                    <span
                      className="font-mono tabular"
                      style={{
                        padding: '4px 10px',
                        borderRadius: 9999,
                        background: '#13261E',
                        border: '1px solid #27332D',
                        fontSize: '0.76rem',
                        color: '#FAF6EE',
                      }}
                    >
                      {hh}:{mm}:{ss}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '1.1rem', flexWrap: 'wrap' }}>
                    <div
                      style={{
                        width: 158,
                        height: 116,
                        borderRadius: 12,
                        overflow: 'hidden',
                        border: '1px solid rgba(200, 159, 83, 0.35)',
                        flexShrink: 0,
                      }}
                    >
                      <img
                        src="./v3/ui/auction-back.jpg"
                        alt="Редкая рубашка дня"
                        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                      />
                    </div>

                    <div style={{ flex: 1, minWidth: 160, display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                      <div style={{ fontSize: '0.7rem', letterSpacing: '0.07em', color: '#A1AEA6' }}>
                        {state.dailyAuction.won ? 'ЛОТ ВЫКУПЛЕН' : 'ТЕКУЩАЯ СТАВКА'}
                      </div>
                      <div className="font-mono tabular" style={{ fontSize: '1.45rem', fontWeight: 700, color: '#C89F53' }}>
                        {state.dailyAuction.currentBidRub.toLocaleString('ru-RU')} ₽
                      </div>
                      <div style={{ fontSize: '0.73rem', color: '#A1AEA6' }}>Шаг аукциона: +500 ₽</div>
                      <button
                        type="button"
                        className="apple-btn apple-btn-brass"
                        disabled={state.dailyAuction.won}
                        style={{ marginTop: 4, width: '100%' }}
                        onClick={() => {
                          const res = placeAuctionBid();
                          flash(res.message);
                        }}
                      >
                        {state.dailyAuction.won
                          ? 'В вашей коллекции'
                          : `Сделать ставку (${(state.dailyAuction.currentBidRub + 500).toLocaleString('ru-RU')} ₽)`}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

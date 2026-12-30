import React, { useEffect } from 'react';
import { formatMoney, useEconomy } from '../../core/economy';
import { foley } from '../../core/audio';
import { IconTrophy } from '../icons/Icons';

/**
 * Stitch 40px Whisper-Quiet Stake Bar (matches carta_5, carta_21, carta_1000).
 */
export const TableStakeBar: React.FC<{
  stake: number;
  onChangeStake: (next: number) => void;
  locked?: boolean;
  potLabel?: string;
  potAmount?: number;
  onOpenWallet: () => void;
  chips?: number[];
  leftSlot?: React.ReactNode;
  action?: React.ReactNode;
}> = ({
  stake,
  onChangeStake,
  locked = false,
  potLabel,
  potAmount,
  onOpenWallet,
  chips,
  leftSlot,
  action,
}) => {
  const { state, activeBalance, activeLeague, leagueStakes } = useEconomy();
  const options = chips ?? leagueStakes;

  useEffect(() => {
    if (!locked && options.length > 0 && !options.includes(stake)) {
      onChangeStake(options[0]);
    }
  }, [options, locked, stake, onChangeStake]);

  const readyContracts = state.contracts.filter((c) => !c.claimed && c.progress >= c.target).length;

  return (
    <div className="stake-bar"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '0.75rem',
        minHeight: 40,
        padding: '0.32rem 0.25rem 0.45rem',
        borderBottom: '1px solid var(--border-subtle)',
        marginBottom: '0.25rem',
      }}
    >
      {/* Left: Custom Mode Switcher OR League Label */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
        {leftSlot ?? (
          <button
            type="button"
            onClick={onOpenWallet}
            style={{
              border: 'none',
              background: 'transparent',
              color: 'var(--fg-secondary)',
              fontSize: '0.78rem',
              fontWeight: 500,
              cursor: 'pointer',
              padding: 0,
            }}
          >
            {activeLeague.name}
          </button>
        )}

        {state.cupRun.active && (
          <button
            type="button"
            onClick={onOpenWallet}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              border: '1px solid rgba(200,159,83,0.45)',
              background: 'rgba(200,159,83,0.12)',
              color: '#C89F53',
              borderRadius: 999,
              padding: '2px 9px',
              fontSize: '0.72rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <IconTrophy size={12} color="#C89F53" />
            Кубок {state.cupRun.wins}/3
          </button>
        )}

        {readyContracts > 0 && (
          <button
            type="button"
            onClick={onOpenWallet}
            style={{
              border: '1px solid rgba(46,125,91,0.6)',
              background: 'rgba(46,125,91,0.2)',
              color: '#FAF6EE',
              borderRadius: 999,
              padding: '2px 9px',
              fontSize: '0.72rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Контракт готов ({readyContracts})
          </button>
        )}
      </div>

      {/* Right: Stitch Gold-Bordered Stake Radio Pills */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
        {!locked ? (
          options.map((val) => {
            const active = stake === val;
            const disabled = activeBalance < val && !active;
            return (
              <button
                key={val}
                aria-pressed={active}
                type="button"
                disabled={disabled}
                onClick={() => {
                  foley.tap();
                  onChangeStake(val);
                }}
                className="font-mono tabular"
                style={{
                  padding: '0.26rem 0.72rem',
                  borderRadius: 9999,
                  fontSize: '0.76rem',
                  fontWeight: 500,
                  cursor: disabled ? 'not-allowed' : 'pointer',
                  opacity: disabled ? 0.35 : 1,
                  background: active ? 'var(--bg-elevated)' : 'transparent',
                  color: active ? '#C89F53' : 'var(--fg-secondary)',
                  border: active ? '1px solid rgba(200, 159, 83, 0.55)' : '1px solid transparent',
                  transition: 'all 120ms ease',
                }}
              >
                {formatMoney(val, state.accountMode)}
              </button>
            );
          })
        ) : (
          <span className="font-mono tabular" style={{ fontSize: '0.78rem', color: '#C89F53' }}>
            {potLabel ?? 'На кону'}: {formatMoney(potAmount ?? stake, state.accountMode)}
          </span>
        )}
        {!locked && action}
      </div>
    </div>
  );
};

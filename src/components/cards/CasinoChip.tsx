import React from 'react';

export interface ChipDenomSpec {
  value: number;
  body: string;
  stripe: string;
  ring: string;
  labelColor: string;
}

export const CHIP_SPECS: ChipDenomSpec[] = [
  { value: 10, body: '#E8E3D8', stripe: '#265899', ring: '#B5AEA0', labelColor: '#1B222C' },
  { value: 25, body: '#1F6E48', stripe: '#F5F0E4', ring: '#8CC9A8', labelColor: '#183D2B' },
  { value: 100, body: '#B8252E', stripe: '#FAF5E8', ring: '#E8A5A9', labelColor: '#7A161C' },
  { value: 500, body: '#23252A', stripe: '#D4AB5C', ring: '#D4AB5C', labelColor: '#18191C' },
  { value: 1000, body: '#4D1D3B', stripe: '#EDD196', ring: '#DFB86C', labelColor: '#3A132C' },
  { value: 5000, body: '#B88D3E', stripe: '#1B1A18', ring: '#F4DFB0', labelColor: '#4A3510' },
];

export function getChipSpec(value: number): ChipDenomSpec {
  for (let i = CHIP_SPECS.length - 1; i >= 0; i--) {
    if (value >= CHIP_SPECS[i].value) return CHIP_SPECS[i];
  }
  return CHIP_SPECS[0];
}

export const CasinoChip: React.FC<{
  value: number;
  currencySymbol?: string;
  size?: number;
  selected?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}> = ({ value, currencySymbol = '', size = 52, selected = false, disabled = false, onClick }) => {
  const spec = getChipSpec(value);
  const label = value >= 1000 ? `${value / 1000}K` : String(value);

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={`Фишка ${value} ${currencySymbol}`}
      style={{
        position: 'relative',
        width: size,
        height: size,
        padding: 0,
        border: 'none',
        background: 'transparent',
        cursor: disabled ? 'not-allowed' : onClick ? 'pointer' : 'default',
        opacity: disabled ? 0.36 : 1,
        transform: selected ? 'translateY(-5px) scale(1.06)' : 'none',
        transition: 'transform 130ms cubic-bezier(0.2, 0, 0, 1), opacity 140ms ease',
        flexShrink: 0,
      }}
      className="apple-chip-btn"
    >
      <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
        {/* Drop shadow */}
        <circle cx="32" cy="34.5" r="28" fill="rgba(0,0,0,0.38)" />
        {/* Main Clay Body */}
        <circle cx="32" cy="31" r="27.5" fill={spec.body} stroke="rgba(255,255,255,0.28)" strokeWidth="1" />
        {/* 6 Dual Edge Spots */}
        {[0, 60, 120, 180, 240, 300].map((angle) => (
          <g key={angle} transform={`rotate(${angle} 32 31)`}>
            <rect x="28.2" y="3.8" width="7.6" height="5.5" rx="1.4" fill={spec.stripe} />
          </g>
        ))}
        {/* Molded Recessed Brass/Ivory Ring */}
        <circle
          cx="32"
          cy="31"
          r="20.2"
          fill="none"
          stroke={spec.ring}
          strokeWidth="1.4"
          strokeDasharray="4 2.5"
        />
        {/* Ivory Inlay Medallion */}
        <circle cx="32" cy="31" r="15.8" fill="#FAF6EC" stroke={spec.ring} strokeWidth="1.2" />
        <text
          x="32"
          y={currencySymbol ? '31.5' : '35'}
          textAnchor="middle"
          fill={spec.labelColor}
          fontSize={label.length >= 3 ? '10.5' : '12.5'}
          fontWeight="800"
          fontFamily="-apple-system, BlinkMacSystemFont, system-ui, sans-serif"
        >
          {label}
        </text>
        {currencySymbol && (
          <text
            x="32"
            y="40.5"
            textAnchor="middle"
            fill={spec.labelColor}
            fontSize="7.5"
            fontWeight="700"
            opacity="0.78"
          >
            {currencySymbol}
          </text>
        )}
      </svg>
    </button>
  );
};

/**
 * Engraved Vector Banknote for Real-Account Vault & High-Stakes Salon (₽ & $)
 */
export const EngravedBanknote: React.FC<{
  amount: number;
  currency: 'RUB' | 'USD';
  onClick?: () => void;
}> = ({ amount, currency, onClick }) => {
  const isUsd = currency === 'USD';
  const baseBg = isUsd
    ? amount >= 100 ? '#274535' : '#2E4F3D'
    : amount >= 5000 ? '#7D2824' : amount >= 1000 ? '#1F4B5C' : '#3C543A';
  const ink = isUsd ? '#D9E5D8' : '#F4ECE0';
  const foil = '#DEC07C';
  const sym = isUsd ? '$' : '₽';

  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        padding: 0,
        border: 'none',
        background: 'transparent',
        cursor: onClick ? 'pointer' : 'default',
        transition: 'transform 110ms cubic-bezier(0.2, 0, 0, 1)',
      }}
      onPointerDown={(e) => {
        if (onClick) e.currentTarget.style.transform = 'scale(0.965)';
      }}
      onPointerUp={(e) => {
        e.currentTarget.style.transform = 'scale(1)';
      }}
      onPointerLeave={(e) => {
        e.currentTarget.style.transform = 'scale(1)';
      }}
    >
      <svg width="144" height="68" viewBox="0 0 180 85" aria-label={`Купюра ${amount} ${sym}`}>
        <rect x="2" y="3" width="176" height="79" rx="8" fill="#FAF6ED" stroke="#C9BFA9" strokeWidth="1.2" />
        <rect x="7" y="8" width="166" height="69" rx="5" fill={baseBg} />
        {/* Guilloché wave lines */}
        <path d="M10 26 Q55 12 90 26 T170 26" fill="none" stroke={ink} strokeWidth="0.6" opacity="0.24" />
        <path d="M10 58 Q55 44 90 58 T170 58" fill="none" stroke={ink} strokeWidth="0.6" opacity="0.24" />
        <rect x="11" y="12" width="158" height="61" rx="3.5" fill="none" stroke={foil} strokeWidth="1.1" opacity="0.7" />
        {/* Holographic Security Strip */}
        <rect x="128" y="8" width="8" height="69" fill={foil} opacity="0.32" />
        {/* Center Portrait Medallion */}
        <ellipse cx="90" cy="42.5" rx="22" ry="25" fill="rgba(0,0,0,0.22)" stroke={foil} strokeWidth="1.2" />
        <circle cx="90" cy="42.5" r="14" fill="none" stroke={ink} strokeWidth="0.8" strokeDasharray="2 2" opacity="0.6" />
        <text x="90" y="47" textAnchor="middle" fill={foil} fontSize="15" fontWeight="700" fontFamily="Georgia, serif">
          {sym}
        </text>
        {/* Corner Denominations */}
        <text x="17" y="27" fill={ink} fontSize="12.5" fontWeight="800" fontFamily="Georgia, serif">
          {isUsd ? `${sym}${amount}` : `${amount} ${sym}`}
        </text>
        <text x="163" y="67" textAnchor="end" fill={ink} fontSize="11.5" fontWeight="800" fontFamily="Georgia, serif">
          {isUsd ? `${sym}${amount}` : `${amount} ${sym}`}
        </text>
        <text x="17" y="66" fill={foil} fontSize="6.8" letterSpacing="1.4" fontFamily="Georgia, serif">
          CARTA TREASURY
        </text>
      </svg>
    </button>
  );
};

import React from 'react';
import { Suit, getSuitHex } from '../../core/cards';

interface IconProps {
  size?: number;
  className?: string;
  color?: string;
  strokeWidth?: number;
}

/**
 * Precision Satin Playing-Card Suit Pip (Spades, Hearts, Diamonds, Clubs)
 */
export const SuitPip: React.FC<{
  suit: Suit;
  size?: number;
  fourColor?: boolean;
  ornate?: boolean;
  colorOverride?: string;
  className?: string;
}> = ({ suit, size = 20, fourColor = false, ornate = false, colorOverride, className }) => {
  const fill = colorOverride ?? getSuitHex(suit, fourColor);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      aria-hidden="true"
      style={{ display: 'inline-block', verticalAlign: 'middle', flexShrink: 0 }}
    >
      {suit === 'spades' && (
        <>
          <path
            d="M16 2.6C11.4 8.7 4.2 13.2 4.2 19.3C4.2 23.1 7.2 25.8 10.8 25.8C13.1 25.8 14.8 24.5 15.6 23.1C15.3 26.2 13.9 28.4 11.2 29.6H20.8C18.1 28.4 16.7 26.2 16.4 23.1C17.2 24.5 18.9 25.8 21.2 25.8C24.8 25.8 27.8 23.1 27.8 19.3C27.8 13.2 20.6 8.7 16 2.6Z"
            fill={fill}
          />
          {ornate && (
            <path
              d="M16 6.8C12.8 11.2 7.6 14.6 7.6 19.1C7.6 21.4 9.3 23 11.4 23"
              stroke="rgba(255,250,240,0.34)"
              strokeWidth="1.1"
              strokeLinecap="round"
            />
          )}
        </>
      )}
      {suit === 'hearts' && (
        <>
          <path
            d="M16 28.8C10.5 23.8 3.8 18.9 3.8 11.7C3.8 7.3 7.2 4.1 11.2 4.1C13.7 4.1 15.3 5.5 16 7.2C16.7 5.5 18.3 4.1 20.8 4.1C24.8 4.1 28.2 7.3 28.2 11.7C28.2 18.9 21.5 23.8 16 28.8Z"
            fill={fill}
          />
          {ornate && (
            <path
              d="M11.3 6.9C8.7 6.9 6.8 8.9 6.8 11.6C6.8 15.1 9.6 18.4 13.1 21.6"
              stroke="rgba(255,250,240,0.38)"
              strokeWidth="1.1"
              strokeLinecap="round"
            />
          )}
        </>
      )}
      {suit === 'diamonds' && (
        <>
          <path
            d="M16 2.4C18.9 7.8 23.2 12.6 27.6 16C23.2 19.4 18.9 24.2 16 29.6C13.1 24.2 8.8 19.4 4.4 16C8.8 12.6 13.1 7.8 16 2.4Z"
            fill={fill}
          />
          {ornate && (
            <path
              d="M16 6.8L23.2 16L16 25.2L8.8 16L16 6.8Z"
              stroke="rgba(255,250,240,0.34)"
              strokeWidth="1"
            />
          )}
        </>
      )}
      {suit === 'clubs' && (
        <>
          <path
            d="M16 3.2C12.7 3.2 10.2 5.7 10.2 8.9C10.2 10.8 11.1 12.3 12.4 13.3C11.5 13 10.5 12.8 9.5 12.8C6.2 12.8 3.6 15.4 3.6 18.6C3.6 21.8 6.2 24.4 9.5 24.4C12 24.4 14.1 22.9 15.1 20.8C14.9 24.6 13.6 27.4 10.9 29.2H21.1C18.4 27.4 17.1 24.6 16.9 20.8C17.9 22.9 20 24.4 22.5 24.4C25.8 24.4 28.4 21.8 28.4 18.6C28.4 15.4 25.8 12.8 22.5 12.8C21.5 12.8 20.5 13 19.6 13.3C20.9 12.3 21.8 10.8 21.8 8.9C21.8 5.7 19.3 3.2 16 3.2Z"
            fill={fill}
          />
          {ornate && (
            <circle cx="16" cy="8.9" r="3.2" stroke="rgba(255,250,240,0.3)" strokeWidth="1" />
          )}
        </>
      )}
    </svg>
  );
};

/* ==========================================================================
   SF-Symbols-Inspired Geometric UI Icon Suite (1.7px optical stroke)
   ========================================================================== */

const BaseSvg: React.FC<IconProps & { children: React.ReactNode }> = ({
  size = 18,
  className,
  color = 'currentColor',
  strokeWidth = 1.7,
  children,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
    style={{ flexShrink: 0 }}
  >
    {children}
  </svg>
);

export const IconWallet: React.FC<IconProps> = (p) => (
  <BaseSvg {...p}>
    <rect x="2.5" y="5" width="19" height="14" rx="3.2" />
    <path d="M2.5 9.5H21.5" />
    <path d="M16 14H18.5" />
  </BaseSvg>
);

export const IconChip: React.FC<IconProps> = (p) => (
  <BaseSvg {...p}>
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="5.2" />
    <path d="M12 3V6.8M12 17.2V21M3 12H6.8M17.2 12H21M5.6 5.6L8.3 8.3M15.7 15.7L18.4 18.4M18.4 5.6L15.7 8.3M8.3 15.7L5.6 18.4" />
  </BaseSvg>
);

export const IconBanknote: React.FC<IconProps> = (p) => (
  <BaseSvg {...p}>
    <rect x="2.5" y="5.5" width="19" height="13" rx="2.6" />
    <circle cx="12" cy="12" r="3" />
    <path d="M6 9V9.01M18 15V15.01" />
  </BaseSvg>
);

export const IconDeck: React.FC<IconProps> = (p) => (
  <BaseSvg {...p}>
    <rect x="7" y="3" width="12" height="17" rx="2.4" />
    <path d="M5 6.5L3.6 17.8C3.4 19.1 4.3 20.3 5.6 20.5L14 21.5" />
    <path d="M13 9.5L14.8 11.5L13 13.5L11.2 11.5L13 9.5Z" />
  </BaseSvg>
);

export const IconCrown: React.FC<IconProps> = (p) => (
  <BaseSvg {...p}>
    <path d="M3.5 18.5H20.5L21.5 7.5L16.5 11.5L12 5.5L7.5 11.5L2.5 7.5L3.5 18.5Z" />
    <path d="M4 21H20" />
  </BaseSvg>
);

export const IconAtelier: React.FC<IconProps> = (p) => (
  <BaseSvg {...p}>
    <path d="M12 3L14.4 8.6L20.5 9.3L15.9 13.4L17.2 19.5L12 16.3L6.8 19.5L8.1 13.4L3.5 9.3L9.6 8.6L12 3Z" />
  </BaseSvg>
);

export const IconBook: React.FC<IconProps> = (p) => (
  <BaseSvg {...p}>
    <path d="M4 4.5C4 3.7 4.7 3 5.5 3H19.5V19.5H5.5C4.7 19.5 4 20.2 4 21V4.5Z" />
    <path d="M4 19.5C4 18.7 4.7 18 5.5 18H19.5" />
    <path d="M8.5 7.5H15.5M8.5 11H13.5" />
  </BaseSvg>
);

export const IconVolumeOn: React.FC<IconProps> = (p) => (
  <BaseSvg {...p}>
    <path d="M11 5L6.5 8.8H3.5V15.2H6.5L11 19V5Z" />
    <path d="M15.2 8.8C16.3 9.7 17 10.8 17 12C17 13.2 16.3 14.3 15.2 15.2" />
    <path d="M18.2 6.2C20 7.7 21 9.8 21 12C21 14.2 20 16.3 18.2 17.8" />
  </BaseSvg>
);

export const IconVolumeOff: React.FC<IconProps> = (p) => (
  <BaseSvg {...p}>
    <path d="M11 5L6.5 8.8H3.5V15.2H6.5L11 19V5Z" />
    <path d="M21 9.5L16 14.5M16 9.5L21 14.5" />
  </BaseSvg>
);

export const IconUndo: React.FC<IconProps> = (p) => (
  <BaseSvg {...p}>
    <path d="M8 7L3.5 11.5L8 16" />
    <path d="M4 11.5H14.5C17.8 11.5 20.5 14.2 20.5 17.5V18" />
  </BaseSvg>
);

export const IconRefresh: React.FC<IconProps> = (p) => (
  <BaseSvg {...p}>
    <path d="M20 11A8 8 0 0 0 6.3 6.3L4 8.5" />
    <path d="M4 4.5V8.5H8" />
    <path d="M4 13A8 8 0 0 0 17.7 17.7L20 15.5" />
    <path d="M20 19.5V15.5H16" />
  </BaseSvg>
);

export const IconChevronLeft: React.FC<IconProps> = (p) => (
  <BaseSvg {...p}>
    <path d="M14.5 5.5L8 12L14.5 18.5" />
  </BaseSvg>
);

export const IconChevronRight: React.FC<IconProps> = (p) => (
  <BaseSvg {...p}>
    <path d="M9.5 5.5L16 12L9.5 18.5" />
  </BaseSvg>
);

export const IconClose: React.FC<IconProps> = (p) => (
  <BaseSvg {...p}>
    <path d="M6.5 6.5L17.5 17.5M17.5 6.5L6.5 17.5" />
  </BaseSvg>
);

export const IconCheck: React.FC<IconProps> = (p) => (
  <BaseSvg {...p}>
    <path d="M4.5 12.5L9.5 17.5L19.5 6.5" />
  </BaseSvg>
);

export const IconPlus: React.FC<IconProps> = (p) => (
  <BaseSvg {...p}>
    <path d="M12 5V19M5 12H19" />
  </BaseSvg>
);

export const IconMinus: React.FC<IconProps> = (p) => (
  <BaseSvg {...p}>
    <path d="M5 12H19" />
  </BaseSvg>
);

export const IconFaceId: React.FC<IconProps> = (p) => (
  <BaseSvg {...p}>
    <path d="M8 3.5H5.8C4.5 3.5 3.5 4.5 3.5 5.8V8" />
    <path d="M16 3.5H18.2C19.5 3.5 20.5 4.5 20.5 5.8V8" />
    <path d="M8 20.5H5.8C4.5 20.5 3.5 19.5 3.5 18.2V16" />
    <path d="M16 20.5H18.2C19.5 20.5 20.5 19.5 20.5 18.2V16" />
    <path d="M9 9.5V10.8M15 9.5V10.8" />
    <path d="M12 9.5V13H10.8" />
    <path d="M9.2 15.6C10 16.5 11 17 12 17C13 17 14 16.5 14.8 15.6" />
  </BaseSvg>
);

export const IconVault: React.FC<IconProps> = (p) => (
  <BaseSvg {...p}>
    <rect x="3.5" y="4" width="17" height="16" rx="2.8" />
    <circle cx="12" cy="12" r="4" />
    <path d="M12 8V10M12 14V16M8 12H10M14 12H16" />
  </BaseSvg>
);

export const IconShield: React.FC<IconProps> = (p) => (
  <BaseSvg {...p}>
    <path d="M12 3L19.5 6.2V11.8C19.5 16.4 16.3 19.8 12 21.2C7.7 19.8 4.5 16.4 4.5 11.8V6.2L12 3Z" />
  </BaseSvg>
);

export const IconTrophy: React.FC<IconProps> = (p) => (
  <BaseSvg {...p}>
    <path d="M7 4H17V10C17 12.8 14.8 15 12 15C9.2 15 7 12.8 7 10V4Z" />
    <path d="M7 6H4V8.5C4 10.2 5.3 11.5 7 11.5" />
    <path d="M17 6H20V8.5C20 10.2 18.7 11.5 17 11.5" />
    <path d="M12 15V19.5M8.5 19.5H15.5" />
  </BaseSvg>
);

export const IconSearch: React.FC<IconProps> = (p) => (
  <BaseSvg {...p}>
    <circle cx="11" cy="11" r="6.8" />
    <path d="M16 16L20.5 20.5" />
  </BaseSvg>
);

export const IconSun: React.FC<IconProps> = (p) => (
  <BaseSvg {...p}>
    <circle cx="12" cy="12" r="4.2" />
    <path d="M12 2.8V5M12 19V21.2M2.8 12H5M19 12H21.2M5.5 5.5L7.1 7.1M16.9 16.9L18.5 18.5M18.5 5.5L16.9 7.1M7.1 16.9L5.5 18.5" />
  </BaseSvg>
);

export const IconMoon: React.FC<IconProps> = (p) => (
  <BaseSvg {...p}>
    <path d="M19.5 14.6A7.8 7.8 0 0 1 9.4 4.5A7.9 7.9 0 1 0 19.5 14.6Z" />
  </BaseSvg>
);

export const IconArrowUpRight: React.FC<IconProps> = (p) => (
  <BaseSvg {...p}>
    <path d="M7 17L17 7M9.5 7H17V14.5" />
  </BaseSvg>
);

export const IconArrowDownLeft: React.FC<IconProps> = (p) => (
  <BaseSvg {...p}>
    <path d="M17 7L7 17M14.5 17H7V9.5" />
  </BaseSvg>
);

export const IconLayers: React.FC<IconProps> = (p) => (
  <BaseSvg {...p}>
    <path d="M12 3.5L21 8.2L12 12.9L3 8.2L12 3.5Z" />
    <path d="M3 12.4L12 17.1L21 12.4" />
    <path d="M3 16.3L12 21L21 16.3" />
  </BaseSvg>
);

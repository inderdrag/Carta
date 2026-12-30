import React, { useEffect, useId, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Card,
  CardBackId,
  IndexLocale,
  formatRankIndex,
  getCardFullNameRu,
  getSuitHex,
} from '../../core/cards';
import {
  createVelocityTracker,
  projectMomentum,
} from '../../core/springs';
import { useEffects } from '../Effects';
import { CardFaceArtwork } from './CardArt';

export type CardSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const BASE_SIZE_DIMS: Record<CardSize, { w: number; h: number; radius: number; ruPatchFont: number }> = {
  xs: { w: 58, h: 81, radius: 6, ruPatchFont: 10 },
  sm: { w: 78, h: 109, radius: 8, ruPatchFont: 13 },
  md: { w: 106, h: 148, radius: 10, ruPatchFont: 17 },
  lg: { w: 132, h: 185, radius: 12, ruPatchFont: 21 },
  xl: { w: 224, h: 314, radius: 16, ruPatchFont: 31 },
};

function computeViewportCardScale(): number {
  if (typeof window === 'undefined') return 1;
  const wScale = window.innerWidth / 1520;
  const hScale = window.innerHeight / 920;
  const raw = Math.min(wScale, hScale);
  return Math.max(0.8, Math.min(1.16, raw));
}

export function useCardViewportScale(): number {
  const [scale, setScale] = useState<number>(() => computeViewportCardScale());
  useEffect(() => {
    const onResize = () => setScale(computeViewportCardScale());
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return scale;
}

export function getScaledCardDims(size: CardSize, scale: number) {
  const base = BASE_SIZE_DIMS[size];
  // Scale smoothly on desktop monitors so cards command the table at 1080p/1440p/4K
  const effective = size === 'xs' || size === 'sm' ? Math.max(0.92, Math.min(1.16, scale)) : scale;
  return {
    w: Math.round(base.w * effective),
    h: Math.round(base.h * effective),
    radius: Math.max(6, Math.round(base.radius * effective)),
    ruPatchFont: Math.round(base.ruPatchFont * effective),
  };
}

const FLIGHT_SPRING = {
  type: 'spring' as const,
  stiffness: 305,
  damping: 25,
  mass: 0.86,
};

const FLIP_SPRING = {
  type: 'spring' as const,
  stiffness: 245,
  damping: 23,
  mass: 0.85,
};

export interface PlayingCardProps {
  card: Card;
  faceUp?: boolean;
  backId?: CardBackId;
  locale?: IndexLocale;
  fourColor?: boolean;
  size?: CardSize;
  selected?: boolean;
  highlighted?: boolean;
  dimmed?: boolean;
  playable?: boolean;
  flickToPlay?: boolean;
  /** Free pointer drag-and-drop onto any DOM element marked with data-drop-zone="..." */
  draggableZone?: boolean;
  onDragStartCard?: () => void;
  onDropOnZone?: (zoneId: string) => void;
  layoutScope?: string;
  dealIndex?: number;
  dealFrom?: 'deck' | 'top' | 'bottom' | 'none';
  onClick?: () => void;
  style?: React.CSSProperties;
  className?: string;
  badge?: string;
}

export const PlayingCard: React.FC<PlayingCardProps> = ({
  card,
  faceUp = card.faceUp ?? true,
  backId = 'imperial-crimson',
  locale = 'intl',
  fourColor = false,
  size = 'md',
  selected = false,
  highlighted = false,
  dimmed = false,
  playable = false,
  flickToPlay = false,
  draggableZone = false,
  onDragStartCard,
  onDropOnZone,
  layoutScope,
  dealIndex = 0,
  dealFrom = 'deck',
  onClick,
  style,
  className,
  badge,
}) => {
  const { enabled } = useEffects();
  const suppressClick = useRef(false);
  const uid = useId().replace(/:/g, '');
  const vpScale = useCardViewportScale();
  const dims = getScaledCardDims(size, vpScale);

  const [dragOffset, setDragOffset] = useState<{ x: number; y: number } | null>(null);
  const [isHovered, setIsHovered] = useState(false);
  const [tilt, setTilt] = useState<{ rx: number; ry: number; glareX: number; glareY: number }>({
    rx: 0,
    ry: 0,
    glareX: 50,
    glareY: 30,
  });
  const [isPressed, setIsPressed] = useState(false);

  const grabStartRef = useRef<{ startX: number; startY: number; moved: boolean } | null>(null);
  const hoveredZoneRef = useRef<HTMLElement | null>(null);
  const velocityRef = useRef(createVelocityTracker());

  const canDrag = Boolean((flickToPlay && onClick) || (draggableZone && onDropOnZone));
  const interactive = Boolean(onClick) || playable || canDrag;

  const clearHoveredZone = () => {
    if (hoveredZoneRef.current) {
      hoveredZoneRef.current.removeAttribute('data-drop-hover');
      hoveredZoneRef.current = null;
    }
  };

  useEffect(() => () => {
    hoveredZoneRef.current?.removeAttribute('data-drop-hover');
  }, []);

  const findDropZoneUnder = (clientX: number, clientY: number): HTMLElement | null => {
    const stack = document.elementsFromPoint(clientX, clientY);
    for (const el of stack) {
      const zone = (el as HTMLElement).closest?.('[data-drop-zone]') as HTMLElement | null;
      if (zone) return zone;
    }
    return null;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive || !e.isPrimary || e.button !== 0) return;
    suppressClick.current = false;
    setIsPressed(true);
    if (canDrag) {
      e.currentTarget.setPointerCapture(e.pointerId);
      grabStartRef.current = { startX: e.clientX, startY: e.clientY, moved: false };
      velocityRef.current.reset(e.clientX, e.clientY);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive || !e.isPrimary) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / Math.max(rect.width, 1);
    const relY = (e.clientY - rect.top) / Math.max(rect.height, 1);

    if (grabStartRef.current && canDrag) {
      const dx = e.clientX - grabStartRef.current.startX;
      const dy = e.clientY - grabStartRef.current.startY;
      velocityRef.current.push(e.clientX, e.clientY);

      if (!grabStartRef.current.moved && Math.hypot(dx, dy) > 7) {
        grabStartRef.current.moved = true;
        suppressClick.current = true;
        onDragStartCard?.();
      }
      if (grabStartRef.current.moved) {
        setDragOffset({ x: dx, y: dy });
        const { vx, vy } = velocityRef.current.getVelocity();
        setTilt({
          rx: enabled ? Math.max(-18, Math.min(18, -vy * 0.016)) : 0,
          ry: enabled ? Math.max(-22, Math.min(22, vx * 0.016)) : 0,
          glareX: Math.round(relX * 100),
          glareY: Math.round(relY * 100),
        });
        if (draggableZone && onDropOnZone) {
          const hit = findDropZoneUnder(e.clientX, e.clientY);
          if (hit !== hoveredZoneRef.current) {
            clearHoveredZone();
            if (hit) {
              hit.setAttribute('data-drop-hover', 'true');
              hoveredZoneRef.current = hit;
            }
          }
        }
        return;
      }
    }

    if (interactive && enabled) {
      setTilt({
        rx: (0.5 - relY) * 10,
        ry: (relX - 0.5) * 12,
        glareX: Math.round(relX * 100),
        glareY: Math.round(relY * 100),
      });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!e.isPrimary || e.button !== 0) return;
    setIsPressed(false);
    if (grabStartRef.current) {
      const { moved, startY, startX } = grabStartRef.current;
      const dy = e.clientY - startY;
      const dx = e.clientX - startX;
      const { vy, speed } = velocityRef.current.getVelocity();
      grabStartRef.current = null;
      const droppedZone = moved && draggableZone ? findDropZoneUnder(e.clientX, e.clientY) : null;
      clearHoveredZone();
      setDragOffset(null);
      setTilt({ rx: 0, ry: 0, glareX: 50, glareY: 30 });

      if (moved) {
        if (draggableZone && onDropOnZone && droppedZone) {
          const zoneId = droppedZone.getAttribute('data-drop-zone');
          if (zoneId) {
            onDropOnZone(zoneId);
            return;
          }
        }
        if (flickToPlay && onClick) {
          const projectedY = dy + projectMomentum(vy, 0.994);
          const projectedDist = Math.hypot(dx, dy) + speed * 0.12;
          if (projectedY < -56 || dy < -44 || (projectedDist > 88 && dy < -18)) {
            onClick();
          }
        }
        return;
      }
    }
    setTilt({ rx: 0, ry: 0, glareX: 50, glareY: 30 });
  };

  const handlePointerEnter = () => {
    if (interactive) setIsHovered(true);
  };

  const handlePointerLeave = () => {
    setIsHovered(false);
    if (!grabStartRef.current) {
      setIsPressed(false);
      setTilt({ rx: 0, ry: 0, glareX: 50, glareY: 30 });
    }
  };

  const handleClick = (event: React.MouseEvent) => {
    if (suppressClick.current) {
      event.stopPropagation();
      suppressClick.current = false;
      return;
    }
    if (!interactive || !onClick) return;
    onClick();
  };

  const yLift = selected ? -18 : enabled && isHovered && interactive ? -18 : playable ? -5 : dimmed ? 4 : 0;
  const hoverScale = !enabled ? 1 : isPressed ? 0.965 : isHovered && interactive ? 1.055 : 1;

  const initialAnim =
    !enabled || dealFrom === 'none'
      ? false
      : dealFrom === 'top'
        ? { opacity: 0, x: 180, y: -110, scale: 0.78, rotate: -14 }
        : dealFrom === 'bottom'
          ? { opacity: 0, x: 52, y: 120, scale: 0.87, rotate: 11 }
          : { opacity: 0, x: 210, y: -120, scale: 0.78, rotate: -12 };

  const sharedLayoutId = layoutScope ? `${layoutScope}-${card.id}` : undefined;
  // Hybrid Precision Print:
  // - Aces (14) and Court Cards (11, 12, 13): 600x840 lossless High-DPI copperplate PNGs
  // - Number Cards (2..10) & Jokers (15): Infinite-resolution copperplate vector SVG
  const isHdPortraitCard = card.rank >= 11 && card.rank <= 14;
  const faceSrc = isHdPortraitCard ? `./cards/faces/${card.suit}-${card.rank}.png` : null;
  const backSrc = `./cards/backs/${backId}.png`;

  // Optional Cyrillic letter patch when Russian locale ('ru') is explicitly chosen on J/Q/K/A
  const showRuLetterPatch = locale === 'ru' && card.rank >= 11 && card.rank <= 14;
  const ruLetter = formatRankIndex(card.rank, 'ru');
  const suitColor = getSuitHex(card.suit, fourColor);

  return (
    <motion.div
      layout={Boolean(sharedLayoutId)}
      layoutId={sharedLayoutId}
      initial={initialAnim}
      animate={{ opacity: 1, x: 0, y: 0, scale: 1, rotate: 0 }}
      exit={{ opacity: 0, scale: 0.8, y: -30, transition: { duration: 0.18 } }}
      transition={{
        ...FLIGHT_SPRING,
        delay: initialAnim && dealIndex > 0 ? Math.min(dealIndex * 0.06, 0.48) : 0,
        layout: FLIGHT_SPRING,
      }}
      data-playable={playable || undefined}
      className={`playing-card ${className ?? ''}`}
      style={{
        position: 'relative',
        width: dims.w,
        height: dims.h,
        flexShrink: 0,
        isolation: 'isolate',
        zIndex: dragOffset ? 240 : selected ? 45 : isHovered && interactive ? 35 : undefined,
        pointerEvents: dragOffset ? 'none' : undefined,
        ...style,
      }}
    >
      <div
        className="card-grip"
        data-grabbed={Boolean(dragOffset)}
        onPointerEnter={handlePointerEnter}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          grabStartRef.current = null;
          setTilt({ rx: 0, ry: 0, glareX: 50, glareY: 30 });
          clearHoveredZone();
          setDragOffset(null);
          setIsPressed(false);
          setIsHovered(false);
        }}
        onPointerLeave={handlePointerLeave}
        onClick={handleClick}
        role={interactive ? 'button' : 'img'}
        tabIndex={interactive ? 0 : undefined}
        aria-label={faceUp ? getCardFullNameRu(card) : 'Закрытая карта'}
        onKeyDown={(e) => {
          if (!e.repeat && interactive && onClick && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            onClick();
          }
        }}
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          userSelect: 'none',
          WebkitUserSelect: 'none',
          touchAction: canDrag ? 'none' : 'manipulation',
          cursor: interactive ? (dragOffset ? 'grabbing' : canDrag ? 'grab' : 'pointer') : 'default',
          perspective: 850,
          pointerEvents: dragOffset ? 'none' : 'auto',
          transform: dragOffset
            ? `perspective(920px) translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) rotate(${Math.max(-14, Math.min(14, tilt.ry * 0.65))}deg) scale(1.07)`
            : `perspective(920px) translate3d(0, ${yLift}px, 0) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(${hoverScale})`,
          transition: dragOffset ? 'none' : 'transform 280ms cubic-bezier(0.18, 1.24, 0.32, 1)',
        }}
      >
        <motion.div
          aria-hidden="true"
          initial={false}
          animate={{ rotateY: faceUp ? 0 : 180 }}
          transition={FLIP_SPRING}
          style={{
            position: 'relative',
            width: '100%',
            height: '100%',
            borderRadius: dims.radius,
            transformStyle: 'preserve-3d',
            boxShadow: dragOffset
              ? `${8 - tilt.ry * 0.7}px ${28 + tilt.rx * 0.4}px 36px -7px #020705a8, 2px 9px 16px -5px #02070575`
              : selected || (isHovered && interactive)
                ? `${5 - tilt.ry}px ${16 + tilt.rx}px 23px -6px #020805b0, 1px 5px 10px -3px #02080587, 0 0 0 2px #e6bf77`
                : highlighted
                  ? '0 0 0 2px rgba(200, 159, 83, 0.92), 0 14px 28px -4px rgba(200, 159, 83, 0.28), 0 8px 18px -4px rgba(3, 9, 6, 0.62)'
                  : playable
                    ? '0 0 0 2px rgba(200, 159, 83, 0.8), 0 14px 26px -6px rgba(3, 9, 6, 0.68)'
                    : '0 6px 14px -3px rgba(3, 9, 6, 0.58), 0 2px 5px -1px rgba(3, 9, 6, 0.36)',
            transition: 'box-shadow 180ms cubic-bezier(0.2, 0.9, 0.3, 1)',
          }}
        >
          {/* PHYSICAL 3D CARDSTOCK THICKNESS CORE (exact center Z=0 between front Z=+1 and back Z=-1) */}
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              borderRadius: dims.radius,
              background: '#DED5C2',
              border: '1px solid #C8BFA8',
              transform: 'translateZ(0px)',
              pointerEvents: 'none',
            }}
          />

          {/* FRONT FACE — Luxury Copperplate Engraved Card */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              borderRadius: dims.radius,
              backgroundColor: '#FAF6EE',
              border: '1px solid rgba(200, 159, 83, 0.42)',
              transform: 'translateZ(1px)',
              backfaceVisibility: 'hidden',
              WebkitBackfaceVisibility: 'hidden',
              overflow: 'hidden',
              isolation: 'isolate',
            }}
          >
            {faceSrc ? (
              <img
                src={faceSrc}
                alt={getCardFullNameRu(card)}
                draggable={false}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  display: 'block',
                  pointerEvents: 'none',
                  filter: fourColor && card.suit === 'diamonds'
                    ? 'hue-rotate(205deg) saturate(1.15)'
                    : fourColor && card.suit === 'clubs'
                      ? 'sepia(0.5) hue-rotate(95deg) saturate(2.1)'
                      : undefined,
                }}
              />
            ) : (
              <CardFaceArtwork
                rank={card.rank}
                suit={card.suit}
                fourColor={fourColor}
                jokerColor={card.jokerColor}
                uid={uid}
              />
            )}

            {/* Seamless Cyrillic letter overlay when user chooses В/Д/К/Т in Atelier */}
            {showRuLetterPatch && (
              <>
                <span
                  style={{
                    position: 'absolute',
                    top: '2.8%',
                    left: '4.2%',
                    width: '13.5%',
                    height: '13%',
                    background: '#F7F2E7',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: suitColor,
                    fontFamily: 'var(--font-display)',
                    fontWeight: 700,
                    fontSize: dims.ruPatchFont,
                    lineHeight: 1,
                    pointerEvents: 'none',
                  }}
                >
                  {ruLetter}
                </span>
                <span
                  style={{
                    position: 'absolute',
                    bottom: '2.8%',
                    right: '4.2%',
                    width: '13.5%',
                    height: '13%',
                    background: '#F7F2E7',
                    transform: 'rotate(180deg)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: suitColor,
                    fontFamily: 'var(--font-display)',
                    fontWeight: 700,
                    fontSize: dims.ruPatchFont,
                    lineHeight: 1,
                    pointerEvents: 'none',
                  }}
                >
                  {ruLetter}
                </span>
              </>
            )}

            {/* Subtle opaque parchment dim for unplayable cards — stays bright & razor-readable! */}
            {dimmed && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  background: 'rgba(18, 28, 23, 0.16)',
                  zIndex: 5,
                  pointerEvents: 'none',
                }}
              />
            )}

            {/* Microscopic Air-Cushion Linen Cotton Paper Grain */}
            <div
              className="card-linen-grain"
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                pointerEvents: 'none',
                zIndex: 3,
              }}
            />

            {/* Dynamic Anisotropic Gold Foil Sheen (reacts to pointer tilt & hover) */}
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                pointerEvents: 'none',
                zIndex: 4,
                opacity: isHovered || dragOffset || highlighted ? (isHdPortraitCard ? 0.92 : 0.65) : 0.24,
                mixBlendMode: 'soft-light',
                background: `linear-gradient(${112 + tilt.ry * 2.2}deg, transparent ${Math.max(4, tilt.glareX - 28)}%, rgba(255, 224, 138, 0.48) ${Math.max(12, tilt.glareX - 6)}%, rgba(255, 252, 236, 0.85) ${tilt.glareX}%, rgba(214, 168, 76, 0.42) ${Math.min(88, tilt.glareX + 7)}%, transparent ${Math.min(98, tilt.glareX + 28)}%)`,
                transition: dragOffset ? 'none' : 'opacity 180ms ease',
              }}
            />

            {/* Subtle warm overhead paper highlight */}
            {interactive && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  pointerEvents: 'none',
                  zIndex: 4,
                  background: `radial-gradient(circle at ${tilt.glareX}% ${tilt.glareY}%, rgba(255,250,235,0.28) 0%, rgba(255,255,255,0) 56%)`,
                }}
              />
            )}
          </div>

          {/* BACK FACE — Luxury Guilloché Card Back with Linen & Metallic Foil Sheen */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              borderRadius: dims.radius,
              backgroundColor: '#FAF6EE',
              border: '1px solid rgba(200, 159, 83, 0.42)',
              transform: 'rotateY(180deg) translateZ(1px)',
              backfaceVisibility: 'hidden',
              WebkitBackfaceVisibility: 'hidden',
              overflow: 'hidden',
              isolation: 'isolate',
            }}
          >
            <img
              src={backSrc}
              alt="Рубашка карты"
              draggable={false}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                display: 'block',
                pointerEvents: 'none',
              }}
            />
            <div
              className="card-linen-grain"
              aria-hidden="true"
              style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
            />
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                pointerEvents: 'none',
                opacity: isHovered || dragOffset ? 0.88 : 0.28,
                mixBlendMode: 'soft-light',
                background: `linear-gradient(${115 + tilt.ry * 2.4}deg, transparent ${Math.max(4, tilt.glareX - 26)}%, rgba(255, 224, 138, 0.52) ${Math.max(12, tilt.glareX - 5)}%, rgba(255, 250, 225, 0.85) ${tilt.glareX}%, rgba(210, 162, 72, 0.45) ${Math.min(88, tilt.glareX + 6)}%, transparent ${Math.min(98, tilt.glareX + 26)}%)`,
                transition: dragOffset ? 'none' : 'opacity 180ms ease',
              }}
            />
          </div>
        </motion.div>

        {badge && (
          <div
            style={{
              position: 'absolute',
              bottom: 6,
              left: '50%',
              transform: 'translateX(-50%)',
              background: 'rgba(14, 31, 24, 0.94)',
              color: '#C89F53',
              border: '1px solid rgba(200, 159, 83, 0.55)',
              borderRadius: 999,
              padding: '1px 8px',
              fontFamily: 'var(--font-mono)',
              fontSize: 10,
              fontWeight: 600,
              letterSpacing: '0.03em',
              whiteSpace: 'nowrap',
              pointerEvents: 'none',
            }}
          >
            {badge}
          </div>
        )}
      </div>
    </motion.div>
  );
};

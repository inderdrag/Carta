import React from 'react';
import { CardBackId, CARD_BACKS, Rank, Suit, getSuitHex } from '../../core/cards';

/* ==========================================================================
   Authentic Traditional Playing-Card Pip Layouts (Ranks 2..10)
   Coordinates inside inner card frame (viewBox 0..200 x 0..280)
   ========================================================================== */

interface PipPos {
  x: number;
  y: number;
  inv?: boolean;
}

const L = 69;
const C = 100;
const R = 131;

const PIP_LAYOUTS: Record<number, PipPos[]> = {
  2: [
    { x: C, y: 60 },
    { x: C, y: 220, inv: true },
  ],
  3: [
    { x: C, y: 58 },
    { x: C, y: 140 },
    { x: C, y: 222, inv: true },
  ],
  4: [
    { x: L, y: 60 },
    { x: R, y: 60 },
    { x: L, y: 220, inv: true },
    { x: R, y: 220, inv: true },
  ],
  5: [
    { x: L, y: 60 },
    { x: R, y: 60 },
    { x: C, y: 140 },
    { x: L, y: 220, inv: true },
    { x: R, y: 220, inv: true },
  ],
  6: [
    { x: L, y: 60 },
    { x: R, y: 60 },
    { x: L, y: 140 },
    { x: R, y: 140 },
    { x: L, y: 220, inv: true },
    { x: R, y: 220, inv: true },
  ],
  7: [
    { x: L, y: 60 },
    { x: R, y: 60 },
    { x: C, y: 100 },
    { x: L, y: 140 },
    { x: R, y: 140 },
    { x: L, y: 220, inv: true },
    { x: R, y: 220, inv: true },
  ],
  8: [
    { x: L, y: 60 },
    { x: R, y: 60 },
    { x: C, y: 100 },
    { x: L, y: 140 },
    { x: R, y: 140 },
    { x: C, y: 180, inv: true },
    { x: L, y: 220, inv: true },
    { x: R, y: 220, inv: true },
  ],
  9: [
    { x: L, y: 58 },
    { x: R, y: 58 },
    { x: L, y: 112 },
    { x: R, y: 112 },
    { x: C, y: 140 },
    { x: L, y: 168, inv: true },
    { x: R, y: 168, inv: true },
    { x: L, y: 222, inv: true },
    { x: R, y: 222, inv: true },
  ],
  10: [
    { x: L, y: 58 },
    { x: R, y: 58 },
    { x: C, y: 85 },
    { x: L, y: 112 },
    { x: R, y: 112 },
    { x: L, y: 168, inv: true },
    { x: R, y: 168, inv: true },
    { x: C, y: 195, inv: true },
    { x: L, y: 222, inv: true },
    { x: R, y: 222, inv: true },
  ],
};

function SuitShape({ suit, fill, scale = 1 }: { suit: Suit; fill: string; scale?: number }) {
  return (
    <g transform={`scale(${scale}) translate(-16, -16)`}>
      {suit === 'spades' && (
        <path
          d="M16 2.5C11.3 8.7 4.2 13.2 4.2 19.3C4.2 23.1 7.2 25.8 10.8 25.8C13.1 25.8 14.8 24.5 15.6 23.1C15.3 26.2 13.9 28.4 11.2 29.6H20.8C18.1 28.4 16.7 26.2 16.4 23.1C17.2 24.5 18.9 25.8 21.2 25.8C24.8 25.8 27.8 23.1 27.8 19.3C27.8 13.2 20.7 8.7 16 2.5Z"
          fill={fill}
        />
      )}
      {suit === 'hearts' && (
        <path
          d="M16 28.8C10.5 23.8 3.8 18.9 3.8 11.7C3.8 7.3 7.2 4.1 11.2 4.1C13.7 4.1 15.3 5.5 16 7.2C16.7 5.5 18.3 4.1 20.8 4.1C24.8 4.1 28.2 7.3 28.2 11.7C28.2 18.9 21.5 23.8 16 28.8Z"
          fill={fill}
        />
      )}
      {suit === 'diamonds' && (
        <path
          d="M16 2.3C18.9 7.8 23.2 12.6 27.6 16C23.2 19.4 18.9 24.2 16 29.7C13.1 24.2 8.8 19.4 4.4 16C8.8 12.6 13.1 7.8 16 2.3Z"
          fill={fill}
        />
      )}
      {suit === 'clubs' && (
        <path
          d="M16 3.2C12.7 3.2 10.2 5.7 10.2 8.9C10.2 10.8 11.1 12.3 12.4 13.3C11.5 13 10.5 12.8 9.5 12.8C6.2 12.8 3.6 15.4 3.6 18.6C3.6 21.8 6.2 24.4 9.5 24.4C12 24.4 14.1 22.9 15.1 20.8C14.9 24.6 13.6 27.4 10.9 29.2H21.1C18.4 27.4 17.1 24.6 16.9 20.8C17.9 22.9 20 24.4 22.5 24.4C25.8 24.4 28.4 21.8 28.4 18.6C28.4 15.4 25.8 12.8 22.5 12.8C21.5 12.8 20.5 13 19.6 13.3C20.9 12.3 21.8 10.8 21.8 8.9C21.8 5.7 19.3 3.2 16 3.2Z"
          fill={fill}
        />
      )}
    </g>
  );
}

/* ==========================================================================
   Double-Headed Engraved Court Figures (Валет / Jack, Дама / Queen, Король / King)
   Drawn in printmaker line-and-hatch technique with translucent royal washes
   ========================================================================== */

const CourtHalfFigure: React.FC<{
  rank: 11 | 12 | 13;
  suit: Suit;
  suitColor: string;
  hatchId: string;
}> = ({ rank, suit, suitColor, hatchId }) => {
  const brass = '#C69A48';
  const brassLight = '#EAD19A';
  const ink = '#19191C';
  const ivory = '#FBF7EE';
  const crimsonWash = 'rgba(200, 35, 44, 0.86)';
  const cobaltWash = '#1F3F73';

  return (
    <g>
      {/* Background heraldic watermark suit inside court box */}
      <g transform="translate(59, 64)" opacity="0.14">
        <SuitShape suit={suit} fill={suitColor} scale={0.78} />
      </g>

      {/* ================== ВАЛЕТ / JACK (11) ================== */}
      {rank === 11 && (
        <g>
          {/* Suit-specific Royal Weapon / Emblem */}
          {suit === 'spades' && (
            <g stroke={ink} strokeWidth="1.4" fill="none">
              <line x1="137" y1="45" x2="137" y2="138" strokeWidth="2" />
              <path d="M137 50 C147 54 149 65 137 72 L132 60 Z" fill={brassLight} />
              <path d="M137 44 L134 53 L140 53 Z" fill={suitColor} />
            </g>
          )}
          {suit === 'hearts' && (
            <g transform="translate(135, 76)">
              <line x1="0" y1="6" x2="0" y2="48" stroke="#1E5B3A" strokeWidth="1.8" />
              <path d="M0 22 C8 18 11 23 4 27" fill="#2A724B" />
              <circle cx="0" cy="2" r="8" fill={crimsonWash} stroke={ink} strokeWidth="1.2" />
              <circle cx="0" cy="2" r="4" fill={brassLight} stroke={ink} strokeWidth="1" />
            </g>
          )}
          {suit === 'diamonds' && (
            <g stroke={ink} strokeWidth="1.4">
              <line x1="138" y1="46" x2="138" y2="138" strokeWidth="2" />
              <polygon points="138,42 145,58 138,70 131,58" fill={brassLight} />
              <polygon points="138,47 142,58 138,65" fill={crimsonWash} stroke="none" />
            </g>
          )}
          {suit === 'clubs' && (
            <g stroke={ink} strokeWidth="1.4">
              <path d="M128 72 H147 V94 C147 104 137.5 110 137.5 110 C137.5 110 128 104 128 94 Z" fill={brassLight} />
              <path d="M137.5 76 V105 M131 88 H144" stroke={ink} strokeWidth="1.2" />
            </g>
          )}

          {/* Tunic / Doublet Shoulders */}
          <path
            d="M54 140 C56 109 72 96 100 96 C128 96 144 109 146 140 Z"
            fill={suit === 'hearts' || suit === 'diamonds' ? cobaltWash : crimsonWash}
            stroke={ink}
            strokeWidth="1.6"
          />
          {/* Engraved Hatching Overlay on Doublet */}
          <path
            d="M54 140 C56 109 72 96 100 96 C128 96 144 109 146 140 Z"
            fill={`url(#${hatchId})`}
            opacity="0.34"
          />
          {/* Gold Sash & Geometric Collar */}
          <path d="M74 99 L100 132 L126 99 L116 96 L100 116 L84 96 Z" fill={brass} stroke={ink} strokeWidth="1.3" />
          <path d="M66 112 L88 140 M134 112 L112 140" stroke={brassLight} strokeWidth="2.4" />
          <circle cx="100" cy="123" r="3.2" fill={ivory} stroke={ink} strokeWidth="1.1" />

          {/* Neck & Noble Youth Head */}
          <rect x="93" y="84" width="14" height="14" rx="4" fill={ivory} stroke={ink} strokeWidth="1.3" />
          {/* Shoulder-length engraved curls */}
          <path
            d="M80 65 C75 74 76 87 84 91 C87 88 88 83 87 77 Z"
            fill={brassLight}
            stroke={ink}
            strokeWidth="1.3"
          />
          <path
            d="M120 65 C125 74 124 87 116 91 C113 88 112 83 113 77 Z"
            fill={brassLight}
            stroke={ink}
            strokeWidth="1.3"
          />
          <path
            d="M85 63 C85 52 115 52 115 63 L114 78 C114 86 107 91 100 91 C93 91 86 86 86 78 Z"
            fill={ivory}
            stroke={ink}
            strokeWidth="1.45"
          />
          {/* Facial Engraving (Three-quarter turn) */}
          <path d="M93 69 Q95 67.5 97 69 M104 69 Q106 67.5 108 69" stroke={ink} strokeWidth="1.3" fill="none" />
          <circle cx="95" cy="70.5" r="1.2" fill={ink} />
          <circle cx="106" cy="70.5" r="1.2" fill={ink} />
          <path d="M100.5 69.5 L99 76.5 L102 77" stroke={ink} strokeWidth="1.15" fill="none" />
          <path d="M96.5 82 Q100.5 83.8 104.5 82" stroke={ink} strokeWidth="1.2" fill="none" />

          {/* Plumed Velvet Beret */}
          <path
            d="M78 60 C77 48 93 43 108 45 C120 47 124 55 117 62 C107 59 90 59 78 60 Z"
            fill={suitColor}
            stroke={ink}
            strokeWidth="1.45"
          />
          {/* Ostrich Feather Plume */}
          <path
            d="M83 53 C71 45 67 36 75 34 C83 33 91 42 93 49"
            fill={brassLight}
            stroke={ink}
            strokeWidth="1.25"
          />
          <path d="M75 37 C80 41 85 45 89 49" stroke={ink} strokeWidth="0.9" fill="none" />
          <rect x="83" y="57" width="34" height="4.2" rx="2" fill={brass} stroke={ink} strokeWidth="1.1" />
        </g>
      )}

      {/* ================== ДАМА / QUEEN (12) ================== */}
      {rank === 12 && (
        <g>
          {/* Royal Rose / Scepter in hand */}
          <g transform="translate(134, 72)">
            <line x1="0" y1="10" x2="-4" y2="58" stroke={ink} strokeWidth="1.8" />
            <circle cx="0" cy="4" r="9.5" fill={crimsonWash} stroke={ink} strokeWidth="1.35" />
            <path d="M-5 4 C-2 -1 2 -1 5 4 C2 8 -2 8 -5 4 Z" fill={brassLight} stroke={ink} strokeWidth="1" />
            <circle cx="0" cy="4" r="2.2" fill={ivory} />
          </g>

          {/* Flowing Engraved Veil behind shoulders */}
          <path
            d="M76 54 C65 72 62 96 60 132 L140 132 C138 96 135 72 124 54 Z"
            fill={ivory}
            stroke={ink}
            strokeWidth="1.35"
          />
          <path
            d="M76 54 C65 72 62 96 60 132 L140 132 C138 96 135 72 124 54 Z"
            fill={`url(#${hatchId})`}
            opacity="0.2"
          />

          {/* Royal Gown & Embroidered Bodice */}
          <path
            d="M55 140 C59 109 74 97 100 97 C126 97 141 109 145 140 Z"
            fill={crimsonWash}
            stroke={ink}
            strokeWidth="1.6"
          />
          <path
            d="M72 99 C82 118 118 118 128 99 L120 140 H80 Z"
            fill={cobaltWash}
            stroke={ink}
            strokeWidth="1.3"
          />
          {/* Pearl & Brass Lace Collar */}
          <path
            d="M77 97 C85 111 115 111 123 97"
            fill="none"
            stroke={brassLight}
            strokeWidth="3.5"
          />
          <path
            d="M77 97 C85 111 115 111 123 97"
            fill="none"
            stroke={ink}
            strokeWidth="1.2"
            strokeDasharray="2.5 2.5"
          />
          {/* Brooch with Suit Pip */}
          <circle cx="100" cy="117" r="7.5" fill={ivory} stroke={brass} strokeWidth="1.8" />
          <g transform="translate(100, 117)">
            <SuitShape suit={suit} fill={suitColor} scale={0.32} />
          </g>

          {/* Neck & Serene Queen Face */}
          <rect x="94" y="85" width="12" height="13" rx="4" fill={ivory} stroke={ink} strokeWidth="1.25" />
          {/* Braided Hair Framing Cheekbones */}
          <path
            d="M83 59 C78 66 79 80 86 86 L87 64 Z"
            fill={brass}
            stroke={ink}
            strokeWidth="1.3"
          />
          <path
            d="M117 59 C122 66 121 80 114 86 L113 64 Z"
            fill={brass}
            stroke={ink}
            strokeWidth="1.3"
          />
          <path
            d="M86 62 C86 52 114 52 114 62 L113 77 C113 85 107 90 100 90 C93 90 87 85 87 77 Z"
            fill={ivory}
            stroke={ink}
            strokeWidth="1.45"
          />
          <path d="M92.5 68.5 Q95 66.8 97.5 68.5 M102.5 68.5 Q105 66.8 107.5 68.5" stroke={ink} strokeWidth="1.2" fill="none" />
          <circle cx="95" cy="70.2" r="1.2" fill={ink} />
          <circle cx="105" cy="70.2" r="1.2" fill={ink} />
          <path d="M100 69.5 L98.8 76 L101.4 76.5" stroke={ink} strokeWidth="1.1" fill="none" />
          <path d="M96.8 81.2 Q100 83.2 103.2 81.2" stroke={crimsonWash} strokeWidth="1.5" fill="none" />

          {/* Five-Pointed Coronet Crown */}
          <path
            d="M82 58 L80 44 L90 51 L100 39 L110 51 L120 44 L118 58 Z"
            fill={brass}
            stroke={ink}
            strokeWidth="1.4"
          />
          <rect x="82" y="56" width="36" height="4.5" rx="1.8" fill={brassLight} stroke={ink} strokeWidth="1.2" />
          <circle cx="100" cy="51" r="2.2" fill={suitColor} />
          <circle cx="89" cy="53" r="1.6" fill={ivory} />
          <circle cx="111" cy="53" r="1.6" fill={ivory} />
        </g>
      )}

      {/* ================== КОРОЛЬ / KING (13) ================== */}
      {rank === 13 && (
        <g>
          {/* Historical Suit Attributes:
              Spades: Broadsword upright | Hearts: Sword behind head | Diamonds: Battle Axe | Clubs: Sovereign Orb */}
          {suit === 'spades' && (
            <g stroke={ink} strokeWidth="1.4">
              <rect x="136" y="44" width="4.2" height="72" fill={ivory} />
              <line x1="138.1" y1="46" x2="138.1" y2="112" stroke={ink} strokeWidth="0.8" />
              <rect x="129" y="108" width="18" height="4.5" rx="2" fill={brass} />
              <polygon points="136,44 138.1,36 140.2,44" fill={ivory} />
            </g>
          )}
          {suit === 'hearts' && (
            <g stroke={ink} strokeWidth="1.35">
              {/* Classic King of Hearts sword angled behind crown */}
              <line x1="62" y1="42" x2="142" y2="66" stroke={ivory} strokeWidth="4.2" />
              <line x1="62" y1="42" x2="142" y2="66" stroke={ink} strokeWidth="1.4" />
              <line x1="132" y1="56" x2="128" y2="70" stroke={brass} strokeWidth="3.2" />
            </g>
          )}
          {suit === 'diamonds' && (
            <g stroke={ink} strokeWidth="1.4">
              <line x1="137" y1="42" x2="137" y2="136" strokeWidth="2.2" />
              <path d="M137 48 C149 44 151 66 137 62 Z" fill={brassLight} />
              <path d="M137 51 C128 49 128 59 137 58 Z" fill={crimsonWash} />
            </g>
          )}
          {suit === 'clubs' && (
            <g transform="translate(136, 84)" stroke={ink} strokeWidth="1.3">
              <circle cx="0" cy="4" r="10.5" fill={brass} />
              <path d="M-10.5 4 H10.5 M0 -6.5 V14.5" stroke={ivory} strokeWidth="1.8" />
              <path d="M0 -13 V-6.5 M-3.5 -10 H3.5" stroke={brass} strokeWidth="2" />
            </g>
          )}

          {/* Ermine & Velvet Sovereign Mantle */}
          <path
            d="M49 140 C52 105 70 93 100 93 C130 93 148 105 151 140 Z"
            fill={suit === 'spades' || suit === 'clubs' ? crimsonWash : cobaltWash}
            stroke={ink}
            strokeWidth="1.65"
          />
          <path
            d="M49 140 C52 105 70 93 100 93 C130 93 148 105 151 140 Z"
            fill={`url(#${hatchId})`}
            opacity="0.32"
          />
          {/* Ermine Fur Lapels */}
          <path
            d="M71 95 L92 140 H108 L129 95 L117 93 L100 128 L83 93 Z"
            fill={ivory}
            stroke={ink}
            strokeWidth="1.4"
          />
          {/* Ermine tail spots */}
          <circle cx="82" cy="108" r="1.4" fill={ink} />
          <circle cx="88" cy="121" r="1.4" fill={ink} />
          <circle cx="118" cy="108" r="1.4" fill={ink} />
          <circle cx="112" cy="121" r="1.4" fill={ink} />
          {/* Chain of Office */}
          <path d="M64 106 Q100 132 136 106" fill="none" stroke={brass} strokeWidth="3.2" />
          <circle cx="100" cy="121" r="5" fill={brassLight} stroke={ink} strokeWidth="1.2" />

          {/* Monarch Face & Engraved Curled Beard */}
          <path
            d="M84 60 C84 50 116 50 116 60 L116 80 C116 91 108 98 100 98 C92 98 84 91 84 80 Z"
            fill={ivory}
            stroke={ink}
            strokeWidth="1.45"
          />
          {/* Side Hair Rolls */}
          <path d="M84 60 C77 64 77 78 84 82 Z" fill={brassLight} stroke={ink} strokeWidth="1.3" />
          <path d="M116 60 C123 64 123 78 116 82 Z" fill={brassLight} stroke={ink} strokeWidth="1.3" />

          {/* Eyes & Brow */}
          <path d="M90.5 66.5 L97.5 67.5 M109.5 66.5 L102.5 67.5" stroke={ink} strokeWidth="1.4" />
          <circle cx="94.5" cy="70" r="1.25" fill={ink} />
          <circle cx="105.5" cy="70" r="1.25" fill={ink} />
          <path d="M100 68.5 L98.8 75.5 L101.5 76" stroke={ink} strokeWidth="1.2" fill="none" />

          {/* Full Royal Mustache & Engraved Beard */}
          <path
            d="M84 78 C84 92 92 101 100 101 C108 101 116 92 116 78 C111 81 105 80 100 78 C95 80 89 81 84 78 Z"
            fill={brassLight}
            stroke={ink}
            strokeWidth="1.35"
          />
          <path d="M90 83 Q94 94 96 98 M100 81 V99 M110 83 Q106 94 104 98" stroke={ink} strokeWidth="0.95" fill="none" />

          {/* Grand Imperial Crown */}
          <path
            d="M78 57 L76 40 L89 48 L100 35 L111 48 L124 40 L122 57 Z"
            fill={brass}
            stroke={ink}
            strokeWidth="1.45"
          />
          <rect x="78" y="54.5" width="44" height="5.5" rx="2" fill={brassLight} stroke={ink} strokeWidth="1.25" />
          <circle cx="100" cy="48" r="2.5" fill={crimsonWash} />
          <circle cx="87" cy="50.5" r="1.8" fill={cobaltWash} />
          <circle cx="113" cy="50.5" r="1.8" fill={cobaltWash} />
        </g>
      )}
    </g>
  );
};

/* ==========================================================================
   Main Card Face SVG Artwork (viewBox 0 0 200 280)
   ========================================================================== */

export const CardFaceArtwork: React.FC<{
  rank: Rank;
  suit: Suit;
  fourColor?: boolean;
  jokerColor?: 'red' | 'black';
  uid: string;
}> = ({ rank, suit, fourColor = false, jokerColor, uid }) => {
  const suitColor = rank === 15
    ? jokerColor === 'red' ? '#C8232C' : '#16171A'
    : getSuitHex(suit, fourColor);

  const hatchId = `hatch-${uid}`;
  const courtClipTop = `clip-top-${uid}`;
  const brass = '#C69A48';

  // Numbered cards 2..10 — High-Contrast Museum Copperplate Vector SVG (Ultra-Legible at Every Size)
  if (rank >= 2 && rank <= 10) {
    const pips = PIP_LAYOUTS[rank] ?? [];
    const rankStr = String(rank);
    const pipScale = rank >= 9 ? 0.94 : rank >= 7 ? 1.0 : 1.1;

    return (
      <svg viewBox="0 0 200 280" width="100%" height="100%" aria-hidden="true" style={{ display: 'block' }}>
        {/* Pure Warm Ivory Cotton Paper */}
        <rect x="0" y="0" width="200" height="280" fill="#FAF6EE" />

        {/* Ornate Antique-Gold Engraved Filigree Frame with Generous Corner Index Cutaways */}
        <path
          d="M 52 12 H 184 A 4 4 0 0 1 188 16 V 192 H 154 A 6 6 0 0 0 148 198 V 268 H 16 A 4 4 0 0 1 12 264 V 88 H 46 A 6 6 0 0 0 52 82 Z"
          fill="none"
          stroke={brass}
          strokeWidth="1.5"
          opacity="0.88"
        />
        <path
          d="M 56 16 H 180 A 3 3 0 0 1 183 19 V 188 H 151 A 7 7 0 0 0 144 195 V 264 H 20 A 3 3 0 0 1 17 261 V 92 H 49 A 7 7 0 0 0 56 85 Z"
          fill="none"
          stroke="#19191C"
          strokeWidth="0.65"
          opacity="0.3"
        />

        {/* Delicate Brass Corner Rosette Filigree (Top-Right & Bottom-Left) */}
        <g stroke={brass} fill="none" strokeWidth="1.2" opacity="0.8">
          <path d="M 166 16 Q 183 16 183 33" />
          <circle cx="177" cy="22" r="2.3" fill={brass} />
          <path d="M 34 264 Q 17 264 17 247" />
          <circle cx="23" cy="258" r="2.3" fill={brass} />
        </g>

        {/* Top-Left Bold High-Contrast Serif Index & Suit Pip (100% legible in Solitaire cascades!) */}
        <g transform="translate(27, 41)">
          <text
            x="0"
            y="0"
            textAnchor="middle"
            fill={suitColor}
            fontFamily="Gelasio, Georgia, serif"
            fontWeight="800"
            fontSize={rank === 10 ? '31' : '35'}
            letterSpacing={rank === 10 ? '-2.2' : '0'}
          >
            {rankStr}
          </text>
          <g transform="translate(0, 23)">
            <SuitShape suit={suit} fill={suitColor} scale={0.82} />
          </g>
        </g>

        {/* Bottom-Right 180° Inverted Index & Suit Pip */}
        <g transform="translate(173, 239) rotate(180)">
          <text
            x="0"
            y="0"
            textAnchor="middle"
            fill={suitColor}
            fontFamily="Gelasio, Georgia, serif"
            fontWeight="800"
            fontSize={rank === 10 ? '31' : '35'}
            letterSpacing={rank === 10 ? '-2.2' : '0'}
          >
            {rankStr}
          </text>
          <g transform="translate(0, 23)">
            <SuitShape suit={suit} fill={suitColor} scale={0.82} />
          </g>
        </g>

        {/* Sculpted Symmetrical Center Pips with Subtle Gold Engraved Detail */}
        {pips.map((p, idx) => (
          <g
            key={idx}
            transform={`translate(${p.x}, ${p.y}) ${p.inv ? 'rotate(180)' : ''}`}
          >
            <SuitShape suit={suit} fill={suitColor} scale={pipScale} />
            <g opacity="0.2">
              <SuitShape suit={suit} fill="#EAD19A" scale={pipScale * 0.38} />
            </g>
          </g>
        ))}
      </svg>
    );
  }

  // Ornate Aces (Туз — 14)
  if (rank === 14) {
    const isSpadeAce = suit === 'spades';
    return (
      <svg viewBox="0 0 200 280" width="100%" height="100%" aria-hidden="true">
        {/* Guilloché Medallion Ring */}
        <circle
          cx="100"
          cy="140"
          r={isSpadeAce ? 58 : 46}
          fill="none"
          stroke={brass}
          strokeWidth="1.1"
          strokeDasharray="3 2.5"
          opacity="0.72"
        />
        {isSpadeAce && (
          <>
            <circle cx="100" cy="140" r="65" fill="none" stroke={suitColor} strokeWidth="0.8" opacity="0.28" />
            <circle cx="100" cy="140" r="50" fill="none" stroke={brass} strokeWidth="0.9" opacity="0.55" />
          </>
        )}
        <g transform="translate(100, 138)">
          <SuitShape suit={suit} fill={suitColor} scale={isSpadeAce ? 2.65 : 2.15} />
          {/* Inner engraved filigree highlight */}
          <circle cx="0" cy={suit === 'hearts' ? -3 : 2} r="8" fill="none" stroke="rgba(251,248,241,0.42)" strokeWidth="1.2" />
        </g>
        {isSpadeAce && (
          <text
            x="100"
            y="224"
            textAnchor="middle"
            fill="#5A5347"
            fontSize="7.5"
            fontFamily="Georgia, serif"
            letterSpacing="2.4"
          >
            ATELIER CARTA
          </text>
        )}
      </svg>
    );
  }

  // Joker (Джокер — 15)
  if (rank === 15) {
    return (
      <svg viewBox="0 0 200 280" width="100%" height="100%" aria-hidden="true">
        <rect x="38" y="34" width="124" height="212" rx="8" fill="none" stroke={brass} strokeWidth="1.3" />
        <g transform="translate(100, 136)">
          {/* Three-Pointed Jester Crown */}
          <path
            d="M-38 14 C-40 -14 -24 -34 -44 -42 C-22 -42 -10 -26 -6 -10 C-4 -30 0 -46 0 -50 C0 -46 4 -30 6 -10 C10 -26 22 -42 44 -42 C24 -34 40 -14 38 14 Z"
            fill={suitColor}
            stroke="#19191C"
            strokeWidth="1.6"
          />
          <circle cx="-45" cy="-42" r="5" fill={brass} stroke="#19191C" strokeWidth="1.2" />
          <circle cx="0" cy="-52" r="5.5" fill={brass} stroke="#19191C" strokeWidth="1.2" />
          <circle cx="45" cy="-42" r="5" fill={brass} stroke="#19191C" strokeWidth="1.2" />
          {/* Harlequin Diamond Collar */}
          <polygon points="-32,14 -16,34 0,14" fill={brass} stroke="#19191C" strokeWidth="1.3" />
          <polygon points="0,14 16,34 32,14" fill="#19191C" stroke="#19191C" strokeWidth="1.3" />
          <polygon points="-16,14 0,38 16,14" fill="#FBF8F1" stroke="#19191C" strokeWidth="1.3" />
        </g>
        <text
          x="100"
          y="214"
          textAnchor="middle"
          fill={suitColor}
          fontSize="13"
          fontWeight="700"
          fontFamily="Georgia, serif"
          letterSpacing="3"
        >
          JOKER
        </text>
      </svg>
    );
  }

  // Double-Headed Court Cards: Валет (11), Дама (12), Король (13)
  const courtRank = rank as 11 | 12 | 13;
  return (
    <svg viewBox="0 0 200 280" width="100%" height="100%" aria-hidden="true">
      <defs>
        <pattern id={hatchId} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(38)">
          <line x1="0" y1="0" x2="0" y2="5" stroke="#151518" strokeWidth="1.15" />
        </pattern>
        <clipPath id={courtClipTop}>
          <rect x="42" y="32" width="116" height="108" />
        </clipPath>
      </defs>

      {/* Ornate Inner Royal Cartouche Frame */}
      <rect x="40" y="30" width="120" height="220" rx="5" fill="#F6F0E2" stroke={brass} strokeWidth="1.6" />
      <rect x="43" y="33" width="114" height="214" rx="3.5" fill="none" stroke="#19191C" strokeWidth="0.75" opacity="0.55" />

      {/* Top Upright Half */}
      <g clipPath={`url(#${courtClipTop})`}>
        <CourtHalfFigure rank={courtRank} suit={suit} suitColor={suitColor} hatchId={hatchId} />
      </g>

      {/* Bottom 180-Degree Mirrored Half */}
      <g transform="rotate(180 100 140)">
        <g clipPath={`url(#${courtClipTop})`}>
          <CourtHalfFigure rank={courtRank} suit={suit} suitColor={suitColor} hatchId={hatchId} />
        </g>
      </g>

      {/* Diagonal Sash Divider Across Waist */}
      <line x1="41" y1="143" x2="159" y2="137" stroke={brass} strokeWidth="3.4" />
      <line x1="41" y1="143" x2="159" y2="137" stroke="#19191C" strokeWidth="1" />
      <circle cx="100" cy="140" r="4.2" fill={brass} stroke="#19191C" strokeWidth="1.1" />
    </svg>
  );
};

/* ==========================================================================
   8 Bespoke Guilloché & Ornamental Card Backs (Все рубашки карт)
   ========================================================================== */

export const CardBackArtwork: React.FC<{
  backId: CardBackId;
  uid: string;
}> = ({ backId, uid }) => {
  const spec = CARD_BACKS.find((b) => b.id === backId) ?? CARD_BACKS[0];
  const patId = `back-pat-${backId}-${uid}`;

  return (
    <svg viewBox="0 0 200 280" width="100%" height="100%" aria-hidden="true">
      <defs>
        {backId === 'imperial-crimson' && (
          <pattern id={patId} width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M10 0 L20 10 L10 20 L0 10 Z" fill="none" stroke={spec.foil} strokeWidth="0.75" opacity="0.42" />
            <circle cx="10" cy="10" r="3" fill="none" stroke={spec.foil} strokeWidth="0.7" opacity="0.45" />
          </pattern>
        )}
        {backId === 'russian-satin' && (
          <pattern id={patId} width="24" height="24" patternUnits="userSpaceOnUse">
            <polygon points="12,1 23,12 12,23 1,12" fill="none" stroke={spec.foil} strokeWidth="1" opacity="0.65" />
            <polygon points="12,6 18,12 12,18 6,12" fill={spec.secondary} opacity="0.75" />
            <circle cx="12" cy="12" r="2" fill={spec.foil} />
          </pattern>
        )}
        {backId === 'venetian-cobalt' && (
          <pattern id={patId} width="22" height="22" patternUnits="userSpaceOnUse">
            <circle cx="11" cy="11" r="9.5" fill="none" stroke={spec.foil} strokeWidth="0.8" opacity="0.42" />
            <circle cx="0" cy="0" r="9.5" fill="none" stroke={spec.foil} strokeWidth="0.8" opacity="0.35" />
            <circle cx="22" cy="22" r="9.5" fill="none" stroke={spec.foil} strokeWidth="0.8" opacity="0.35" />
          </pattern>
        )}
        {backId === 'monte-carlo-emerald' && (
          <pattern id={patId} width="18" height="26" patternUnits="userSpaceOnUse">
            <path d="M9 0 L18 13 L9 26 L0 13 Z" fill="none" stroke={spec.foil} strokeWidth="0.9" opacity="0.48" />
            <line x1="9" y1="3" x2="9" y2="23" stroke={spec.foil} strokeWidth="0.6" opacity="0.35" />
          </pattern>
        )}
        {backId === 'cupertino-silver' && (
          <pattern id={patId} width="12" height="12" patternUnits="userSpaceOnUse">
            <circle cx="6" cy="6" r="0.95" fill={spec.foil} opacity="0.28" />
          </pattern>
        )}
        {backId === 'obsidian-gold' && (
          <pattern id={patId} width="26" height="26" patternUnits="userSpaceOnUse">
            <path d="M0 13 H26 M13 0 V26" stroke={spec.foil} strokeWidth="0.45" opacity="0.26" />
            <circle cx="13" cy="13" r="6" fill="none" stroke={spec.foil} strokeWidth="0.65" opacity="0.38" />
          </pattern>
        )}
        {backId === 'kyoto-vermilion' && (
          <pattern id={patId} width="28" height="16" patternUnits="userSpaceOnUse">
            <path d="M0 16 A14 14 0 0 1 28 16" fill="none" stroke={spec.foil} strokeWidth="0.95" opacity="0.52" />
            <path d="M4 16 A10 10 0 0 1 24 16" fill="none" stroke={spec.foil} strokeWidth="0.75" opacity="0.4" />
            <path d="M8 16 A6 6 0 0 1 20 16" fill="none" stroke={spec.foil} strokeWidth="0.75" opacity="0.4" />
          </pattern>
        )}
        {backId === 'royal-bordeaux' && (
          <pattern id={patId} width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M0 10 Q10 0 20 10 Q10 20 0 10 Z" fill="none" stroke={spec.foil} strokeWidth="0.85" opacity="0.45" />
            <circle cx="10" cy="10" r="1.8" fill={spec.foil} opacity="0.55" />
          </pattern>
        )}
      </defs>

      {/* Ivory Paper Margin */}
      <rect x="0" y="0" width="200" height="280" rx="14" fill="#FAF6EE" />

      {/* Main Colored Back Field */}
      <rect x="11" y="11" width="178" height="258" rx="9" fill={spec.primary} />
      <rect x="15" y="15" width="170" height="250" rx="7" fill={`url(#${patId})`} />

      {/* Double Filigree Frame */}
      <rect x="15" y="15" width="170" height="250" rx="7" fill="none" stroke={spec.foil} strokeWidth="1.5" />
      <rect x="20" y="20" width="160" height="240" rx="5" fill="none" stroke={spec.foil} strokeWidth="0.75" strokeDasharray="3 2" />

      {/* Corner Ornaments */}
      {[
        [27, 27],
        [173, 27],
        [27, 253],
        [173, 253],
      ].map(([cx, cy], idx) => (
        <g key={idx} transform={`translate(${cx}, ${cy})`}>
          <circle r="5.5" fill={spec.secondary} stroke={spec.foil} strokeWidth="1.1" />
          <circle r="2" fill={spec.foil} />
        </g>
      ))}

      {/* Central Guilloché Rosette Crest */}
      <g transform="translate(100, 140)">
        {backId === 'cupertino-silver' ? (
          <>
            <circle r="28" fill="#F5F3EE" stroke={spec.foil} strokeWidth="1.1" opacity="0.88" />
            <path d="M0 -14 C5 -5 13 -1 13 6 C13 10 9.5 13 6 13 C3.5 13 1.5 11.5 0.7 10 C1 13.5 2.5 16 5 17.5 H-5 C-2.5 16 -1 13.5 -0.7 10 C-1.5 11.5 -3.5 13 -6 13 C-9.5 13 -13 10 -13 6 C-13 -1 -5 -5 0 -14 Z" fill={spec.foil} />
          </>
        ) : (
          <>
            <ellipse rx="36" ry="48" fill={spec.secondary} stroke={spec.foil} strokeWidth="1.5" />
            <ellipse rx="30" ry="42" fill="none" stroke={spec.foil} strokeWidth="0.8" strokeDasharray="2.5 2" />
            {[0, 30, 60, 90, 120, 150].map((deg) => (
              <ellipse
                key={deg}
                rx="22"
                ry="8"
                fill="none"
                stroke={spec.foil}
                strokeWidth="0.85"
                opacity="0.78"
                transform={`rotate(${deg})`}
              />
            ))}
            <circle r="8.5" fill={spec.primary} stroke={spec.foil} strokeWidth="1.3" />
            <polygon points="0,-5 4.5,0 0,5 -4.5,0" fill={spec.foil} />
          </>
        )}
      </g>
    </svg>
  );
};

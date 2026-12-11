import React from 'react';
import type { CharacterId, EnemyKind } from '../game/types';

/**
 * Custom inline SVG vector emblem & display lockup for NEON SIEGE.
 */
export const NeonLogo: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  return (
    <div className="flex flex-col items-center select-none">
      <svg
        viewBox="0 0 540 116"
        className={compact ? 'w-[280px] sm:w-[360px] h-auto' : 'w-[300px] sm:w-[460px] md:w-[520px] h-auto'}
        role="img"
        aria-label="NEON SIEGE"
      >
        {/* Outer geometric cyber frame brackets */}
        <path
          d="M 28 18 L 12 18 L 12 40 M 12 76 L 12 98 L 28 98"
          fill="none"
          stroke="#00F0FF"
          strokeWidth="2.5"
          opacity="0.85"
        />
        <path
          d="M 512 18 L 528 18 L 528 40 M 528 76 L 528 98 L 512 98"
          fill="none"
          stroke="#FF1E8A"
          strokeWidth="2.5"
          opacity="0.85"
        />

        {/* Subtle horizon line */}
        <line x1="42" y1="92" x2="215" y2="92" stroke="#00F0FF" strokeWidth="1.5" opacity="0.45" />
        <line x1="325" y1="92" x2="498" y2="92" stroke="#FF1E8A" strokeWidth="1.5" opacity="0.45" />

        {/* Central emblem diamond */}
        <polygon
          points="270,82 282,92 270,102 258,92"
          fill="#050711"
          stroke="#FFE600"
          strokeWidth="2"
        />
        <circle cx="270" cy="92" r="2.6" fill="#FFE600" />

        {/* Soft Vector Glow Underlayer (compositor-fast, zero feGaussianBlur stall) */}
        <text
          x="138"
          y="72"
          textAnchor="middle"
          fill="none"
          stroke="#00F0FF"
          strokeWidth="10"
          opacity="0.22"
          fontFamily="Chakra Petch, sans-serif"
          fontWeight="700"
          fontSize="60"
          letterSpacing="6"
          aria-hidden="true"
        >
          NEON
        </text>
        <text
          x="388"
          y="72"
          textAnchor="middle"
          fill="none"
          stroke="#FF1E8A"
          strokeWidth="10"
          opacity="0.22"
          fontFamily="Chakra Petch, sans-serif"
          fontWeight="700"
          fontSize="60"
          letterSpacing="6"
          aria-hidden="true"
        >
          SIEGE
        </text>

        {/* Primary Display Wordmark */}
        <text
          x="138"
          y="72"
          textAnchor="middle"
          fill="#00F0FF"
          stroke="#050711"
          strokeWidth="3.5"
          paintOrder="stroke fill"
          fontFamily="Chakra Petch, sans-serif"
          fontWeight="700"
          fontSize="60"
          letterSpacing="6"
        >
          NEON
        </text>
        <text
          x="388"
          y="72"
          textAnchor="middle"
          fill="#FF1E8A"
          stroke="#050711"
          strokeWidth="3.5"
          paintOrder="stroke fill"
          fontFamily="Chakra Petch, sans-serif"
          fontWeight="700"
          fontSize="60"
          letterSpacing="6"
        >
          SIEGE
        </text>

        {/* Crosshair reticle between words */}
        <g transform="translate(263, 52)">
          <circle cx="0" cy="0" r="11" fill="none" stroke="#FFE600" strokeWidth="1.8" opacity="0.9" />
          <line x1="0" y1="-16" x2="0" y2="-8" stroke="#FFE600" strokeWidth="1.8" />
          <line x1="0" y1="8" x2="0" y2="16" stroke="#FFE600" strokeWidth="1.8" />
          <line x1="-16" y1="0" x2="-8" y2="0" stroke="#FFE600" strokeWidth="1.8" />
          <line x1="8" y1="0" x2="16" y2="0" stroke="#FFE600" strokeWidth="1.8" />
          <circle cx="0" cy="0" r="2.4" fill="#FFFFFF" />
        </g>
      </svg>
    </div>
  );
};

/** Code-authored vector hull icon matching each playable ship 1-to-1 with Canvas2D */
export const ShipIcon: React.FC<{ characterId: CharacterId; className?: string }> = ({
  characterId,
  className = 'w-11 h-11',
}) => {
  if (characterId === 'strider') {
    return (
      <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
        <polygon
          points="42,24 19,8 7,14 14,24 7,34 19,40"
          fill="#081022"
          stroke="#00F0FF"
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <polygon points="31,24 21,18 18,24 21,30" fill="#38BDF8" />
        <polygon points="10,20 3,24 10,28" fill="#00F0FF" opacity="0.8" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <polygon
        points="40,17 40,31 26,41 8,36 12,24 8,12 26,7"
        fill="#13091E"
        stroke="#FF1E8A"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <polygon points="32,24 22,18 18,24 22,30" fill="#FFE600" />
      <line x1="34" y1="15" x2="44" y2="15" stroke="#FFE600" strokeWidth="2.4" />
      <line x1="34" y1="33" x2="44" y2="33" stroke="#FFE600" strokeWidth="2.4" />
    </svg>
  );
};

/** Code-authored enemy silhouettes matching Canvas2D geometry */
export const EnemyIcon: React.FC<{ kind: EnemyKind; className?: string }> = ({
  kind,
  className = 'w-9 h-9',
}) => {
  if (kind === 'chaser') {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <polygon points="35,20 10,8 16,20 10,32" fill="#0B0F22" stroke="#FF1E8A" strokeWidth="2.4" />
        <circle cx="22" cy="20" r="3" fill="#FFE600" />
      </svg>
    );
  }
  if (kind === 'shooter') {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <polygon
          points="30,20 25,29 15,29 10,20 15,11 25,11"
          fill="#0B0F22"
          stroke="#D946EF"
          strokeWidth="2.4"
        />
        <line x1="25" y1="16" x2="36" y2="16" stroke="#00F0FF" strokeWidth="2.4" />
        <line x1="25" y1="24" x2="36" y2="24" stroke="#00F0FF" strokeWidth="2.4" />
        <circle cx="20" cy="20" r="3.5" fill="#FF1E8A" />
      </svg>
    );
  }
  if (kind === 'dasher') {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <polygon
          points="37,20 19,11 7,15 12,20 7,25 19,29"
          fill="#0B0F22"
          stroke="#FFE600"
          strokeWidth="2.4"
        />
        <line x1="15" y1="20" x2="30" y2="20" stroke="#FFFFFF" strokeWidth="1.6" />
      </svg>
    );
  }
  if (kind === 'brute') {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
        <polygon
          points="26,7 33,14 33,26 26,33 14,33 7,26 7,14 14,7"
          fill="#0B0F22"
          stroke="#FF5500"
          strokeWidth="2.4"
        />
        <circle cx="20" cy="20" r="7" fill="none" stroke="#FFE600" strokeWidth="2" />
        <circle cx="20" cy="20" r="3.5" fill="#FF1E8A" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <polygon
        points="20,4 26,11 36,11 31,20 36,29 26,29 20,36 14,29 4,29 9,20 4,11 14,11"
        fill="#0B0F22"
        stroke="#FFE600"
        strokeWidth="2.2"
      />
      <circle cx="20" cy="20" r="6" fill="none" stroke="#00F0FF" strokeWidth="2" />
      <circle cx="20" cy="20" r="3" fill="#FF1E8A" />
    </svg>
  );
};

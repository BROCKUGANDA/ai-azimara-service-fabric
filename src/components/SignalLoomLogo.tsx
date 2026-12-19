import React from 'react';

interface LogoProps {
  variant?: 'primary' | 'glyph' | 'mono' | 'loading';
  tone?: 'dark' | 'light';
  size?: number;
  className?: string;
}

/**
 * Original "THE SIGNAL LOOM" SVG brand mark for AI Azimara Service Fabric.
 * Interlocking warp-and-weft architectural bridge — no stock AI brains, robots, or hexagons.
 */
export const SignalLoomLogo: React.FC<LogoProps> = ({
  variant = 'glyph',
  tone = 'dark',
  size = 28,
  className = '',
}) => {
  const primary =
    variant === 'mono'
      ? 'currentColor'
      : tone === 'dark'
        ? '#51E0BE'
        : '#0E8A6E';
  const secondary =
    variant === 'mono'
      ? 'currentColor'
      : tone === 'dark'
        ? '#83AFFF'
        : '#2463EB';
  const ink =
    variant === 'mono'
      ? 'currentColor'
      : tone === 'dark'
        ? '#EFF2ED'
        : '#0E1B24';
  const frame =
    variant === 'mono'
      ? 'currentColor'
      : tone === 'dark'
        ? 'rgba(154,173,176,0.28)'
        : 'rgba(14,27,36,0.18)';

  const glyph = (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={variant === 'loading' ? `animate-pulse ${className}` : className}
    >
      <rect x="1" y="1" width="34" height="34" rx="5" stroke={frame} strokeWidth="1.25" />
      {/* Vertical warp threads */}
      <line x1="11" y1="7" x2="11" y2="29" stroke={ink} strokeOpacity="0.28" strokeWidth="1.5" />
      <line x1="18" y1="7" x2="18" y2="29" stroke={ink} strokeOpacity="0.28" strokeWidth="1.5" />
      <line x1="25" y1="7" x2="25" y2="29" stroke={ink} strokeOpacity="0.28" strokeWidth="1.5" />
      {/* Ascending A-frame loom arch (woven over/under) */}
      <path d="M7.5 27.5L18 8.5L28.5 27.5" stroke={primary} strokeWidth="2.4" strokeLinecap="square" strokeLinejoin="miter" />
      {/* Interlocking weft crossbar */}
      <path d="M9.5 19.5H26.5" stroke={secondary} strokeWidth="2.1" strokeLinecap="square" />
      {/* Inner verification chevron */}
      <path d="M13 27.5L18 18.5L23 27.5" stroke={ink} strokeWidth="1.9" strokeLinecap="square" strokeLinejoin="miter" />
      {/* Center verified keystone node */}
      <rect x="16.2" y="17.7" width="3.6" height="3.6" fill={primary} />
    </svg>
  );

  if (variant === 'glyph' || variant === 'mono' || variant === 'loading') {
    return glyph;
  }

  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}>
      {glyph}
      <span
        className={`font-display font-semibold tracking-tight text-[15px] whitespace-nowrap ${
          tone === 'dark' ? 'text-[#EFF2ED]' : 'text-[#0E1B24]'
        }`}
      >
        AI Azimara
      </span>
    </span>
  );
};

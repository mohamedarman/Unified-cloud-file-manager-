import React from 'react';

export const DriveHubLogo: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Flat precision twin-plate Drive mark in currentColor + Archival Cobalt cut */}
    <path
      d="M6 19.5L13.2 7H19.4L12.2 19.5H6Z"
      fill="#16181D"
      className="dark:fill-[#EEF0F4]"
    />
    <path
      d="M14.2 12.5L19.4 21.5H26L20.8 12.5H14.2Z"
      fill="#1E4DD8"
      className="dark:fill-[#5B8DEF]"
    />
    <path
      d="M8.5 21.5L11.6 26.5H23.2L26 21.5H8.5Z"
      fill="#16181D"
      className="dark:fill-[#EEF0F4]"
      fillOpacity="0.82"
    />
  </svg>
);

export const GoogleDriveGlyph: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
    <path d="M29.6 8H18.4L6 29.5L11.6 39.2L24 17.7L29.6 8Z" fill="#00AC47" />
    <path d="M29.6 8L42 29.5L36.4 39.2H24L18.4 29.5H30.8L24 17.7L29.6 8Z" fill="#FFBA00" />
    <path d="M11.6 39.2L17.2 29.5H42L36.4 39.2H11.6Z" fill="#2684FC" />
  </svg>
);

export const EmptyDriveIllustration: React.FC<{ className?: string }> = ({
  className = 'w-44 h-32',
}) => (
  <svg viewBox="0 0 240 160" fill="none" className={className} aria-hidden="true">
    {/* Layered architectural archival drive plates */}
    <rect
      x="56"
      y="20"
      width="128"
      height="92"
      rx="10"
      fill="currentColor"
      fillOpacity="0.05"
      stroke="currentColor"
      strokeOpacity="0.14"
      strokeWidth="1.25"
    />
    <rect
      x="44"
      y="34"
      width="152"
      height="98"
      rx="12"
      fill="#FFFFFF"
      className="dark:fill-[#121928]"
      stroke="currentColor"
      strokeOpacity="0.16"
      strokeWidth="1.25"
    />
    <path
      d="M44 46C44 39.373 49.373 34 56 34H104L114 45H184C190.627 45 196 50.373 196 57V120C196 126.627 190.627 132 184 132H56C49.373 132 44 126.627 44 120V46Z"
      fill="currentColor"
      fillOpacity="0.03"
      stroke="currentColor"
      strokeOpacity="0.14"
      strokeWidth="1.25"
    />
    <rect x="68" y="64" width="104" height="40" rx="8" fill="currentColor" fillOpacity="0.04" stroke="currentColor" strokeOpacity="0.12" strokeWidth="1" />
    <circle cx="88" cy="84" r="5" fill="#1E4DD8" />
    <circle cx="120" cy="84" r="5" fill="#0E7C7B" />
    <circle cx="152" cy="84" r="5" fill="#B7791F" />
  </svg>
);

export const SecurityVaultIllustration: React.FC<{ className?: string }> = ({
  className = 'w-20 h-20',
}) => (
  <svg viewBox="0 0 96 96" fill="none" className={className} aria-hidden="true">
    <rect
      x="10"
      y="10"
      width="76"
      height="76"
      rx="16"
      fill="#121928"
      stroke="#27272a"
      strokeWidth="1.5"
    />
    <circle cx="48" cy="48" r="24" stroke="#27272a" strokeWidth="1.5" />
    <path
      d="M40 44V39C40 34.582 43.582 31 48 31C52.418 31 56 34.582 56 39V44"
      stroke="#EEF0F4"
      strokeWidth="2"
      strokeLinecap="round"
    />
    <rect x="37" y="44" width="22" height="17" rx="4" fill="#1E4DD8" />
    <circle cx="48" cy="52" r="2" fill="#ffffff" />
  </svg>
);

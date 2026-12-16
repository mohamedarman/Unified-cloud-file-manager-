import React from 'react';

export const DriveHubLogo: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg
    viewBox="0 0 1024 1024"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Brand mark: obsidian rounded square badge with navy & royal-blue interlocking links */}
    <rect
      x="12"
      y="12"
      width="1000"
      height="1000"
      rx="220"
      fill="#000000"
      stroke="transparent"
      strokeWidth="24"
      className="dark:stroke-[#222C42]"
    />
    <g transform="translate(-30, -8)">
      <path
        d="M542 460V254A102 102 0 0 0 440 152H277A102 102 0 0 0 175 254V785A102 102 0 0 0 277 887H440A102 102 0 0 0 542 785V579"
        stroke="#131D36"
        strokeWidth="70"
        strokeLinecap="butt"
        fill="none"
      />
      <path
        d="M602 283H794.5A115 115 0 0 1 909.5 398V640.5A115 115 0 0 1 794.5 755.5H602"
        stroke="#1C4BD7"
        strokeWidth="70"
        strokeLinecap="butt"
        fill="none"
      />
      <path
        d="M482 283A63 63 0 0 0 419 346V409A110 110 0 0 0 529 519H555.5A110 110 0 0 0 665.5 409V390"
        stroke="#1C4BD7"
        strokeWidth="70"
        strokeLinecap="butt"
        fill="none"
      />
      <path
        d="M482 755.5A63 63 0 0 1 419 692.5V629A110 110 0 0 1 529 519H555.5A110 110 0 0 1 665.5 629V649"
        stroke="#1C4BD7"
        strokeWidth="70"
        strokeLinecap="butt"
        fill="none"
      />
    </g>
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

import React from 'react';
import { ExternalLink } from 'lucide-react';
import type { SlideTheme } from '../../data/presentationSlides';

export function SlideTextureLayer({
  theme,
  blueprintGrid = false,
  contours = false,
}: {
  theme: SlideTheme;
  blueprintGrid?: boolean;
  contours?: boolean;
}) {
  const isDark = theme === 'dark' || theme === 'forest';
  const gridColor = isDark ? 'rgba(184, 201, 181, 0.045)' : 'rgba(18, 61, 48, 0.045)';
  const contourStroke = isDark ? 'rgba(197, 171, 124, 0.07)' : 'rgba(18, 61, 48, 0.07)';

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden select-none" aria-hidden="true">
      {/* Soft directional architectural studio illumination */}
      <div
        className="absolute inset-0"
        style={{
          background:
            theme === 'dark'
              ? 'radial-gradient(ellipse 70% 60% at 72% 28%, rgba(18, 61, 48, 0.42) 0%, rgba(11, 24, 20, 0) 70%), radial-gradient(ellipse 45% 45% at 18% 85%, rgba(197, 171, 124, 0.05) 0%, transparent 70%)'
              : theme === 'forest'
              ? 'radial-gradient(ellipse 75% 65% at 80% 20%, rgba(197, 171, 124, 0.07) 0%, transparent 65%), radial-gradient(ellipse 60% 60% at 12% 85%, rgba(11, 24, 20, 0.45) 0%, transparent 70%)'
              : 'radial-gradient(ellipse 65% 55% at 82% 18%, rgba(184, 201, 181, 0.22) 0%, transparent 70%), radial-gradient(ellipse 50% 50% at 15% 88%, rgba(197, 171, 124, 0.08) 0%, transparent 68%)',
        }}
      />

      {/* Delicate architectural blueprint grid (2–4% contrast) */}
      {blueprintGrid ? (
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `linear-gradient(to right, ${gridColor} 1px, transparent 1px), linear-gradient(to bottom, ${gridColor} 1px, transparent 1px)`,
            backgroundSize: '48px 48px',
          }}
        />
      ) : null}

      {/* Minimal engraved topographic contour arcs */}
      {contours ? (
        <svg
          className="absolute inset-0 w-full h-full"
          viewBox="0 0 1600 900"
          preserveAspectRatio="none"
          fill="none"
        >
          <circle cx="1320" cy="450" r="240" stroke={contourStroke} strokeWidth="0.9" />
          <circle cx="1320" cy="450" r="380" stroke={contourStroke} strokeWidth="0.8" />
          <circle cx="1320" cy="450" r="520" stroke={contourStroke} strokeWidth="0.65" strokeDasharray="4 6" />
          <path
            d="M-80 760 C 280 620, 520 820, 920 690 C 1200 600, 1400 740, 1680 610"
            stroke={contourStroke}
            strokeWidth="0.8"
          />
        </svg>
      ) : null}

      {/* Subtle 3.5% film & paper grain via inline SVG turbulence */}
      <svg className="absolute inset-0 w-full h-full opacity-[0.035] mix-blend-overlay">
        <filter id={`aura-grain-${theme}`}>
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.82"
            numOctaves="3"
            stitchTiles="stitch"
          />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#aura-grain-${theme})`} />
      </svg>
    </div>
  );
}

export function AuraWaveform({
  className = '',
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  return (
    <div className={`relative select-none pointer-events-none ${className}`} aria-hidden="true">
      {/* Subtle luminous focal core */}
      <div
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-56 h-56 rounded-full blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(197, 171, 124, 0.22) 0%, rgba(184, 201, 181, 0.08) 45%, transparent 72%)',
        }}
      />
      <svg
        viewBox="0 0 1200 220"
        fill="none"
        className="w-full h-full overflow-visible"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="champagneWave" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#C5AB7C" stopOpacity="0.05" />
            <stop offset="30%" stopColor="#C5AB7C" stopOpacity="0.85" />
            <stop offset="52%" stopColor="#F3F0E7" stopOpacity="0.95" />
            <stop offset="72%" stopColor="#C5AB7C" stopOpacity="0.78" />
            <stop offset="100%" stopColor="#C5AB7C" stopOpacity="0.05" />
          </linearGradient>
          <linearGradient id="sageWave" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#B8C9B5" stopOpacity="0.04" />
            <stop offset="45%" stopColor="#B8C9B5" stopOpacity="0.58" />
            <stop offset="100%" stopColor="#B8C9B5" stopOpacity="0.04" />
          </linearGradient>
        </defs>

        {/* Baseline axis */}
        <line x1="0" y1="110" x2="1200" y2="110" stroke="#C5AB7C" strokeOpacity="0.18" strokeWidth="0.75" />

        {/* Multi-harmonic acoustic lines */}
        <path
          d="M0 110 C 140 110, 210 92, 310 110 C 390 124, 440 36, 515 110 C 575 170, 625 26, 685 110 C 745 190, 810 68, 895 110 C 970 148, 1050 100, 1200 110"
          stroke="url(#champagneWave)"
          strokeWidth={compact ? '1.35' : '1.6'}
          className="aura-wave-path"
        />
        <path
          d="M0 110 C 170 110, 240 128, 345 110 C 430 96, 480 164, 550 110 C 610 60, 650 176, 725 110 C 790 52, 855 138, 940 110 C 1020 84, 1090 115, 1200 110"
          stroke="url(#sageWave)"
          strokeWidth="1.1"
          className="aura-wave-path"
          style={{ animationDelay: '-2.1s' }}
        />
        <path
          d="M0 110 C 180 110, 290 78, 395 110 C 470 132, 520 72, 595 110 C 660 144, 715 58, 785 110 C 860 162, 920 96, 1030 110 C 1100 118, 1140 110, 1200 110"
          stroke="#C5AB7C"
          strokeOpacity="0.28"
          strokeWidth="0.85"
          strokeDasharray="3 4"
        />

        {/* Subtle illuminated focal point on center crest */}
        <circle cx="600" cy="110" r="3.2" fill="#F3F0E7" />
        <circle cx="600" cy="110" r="9" stroke="#C5AB7C" strokeOpacity="0.65" strokeWidth="0.9" />
      </svg>
    </div>
  );
}

export function SlideCanvas({
  slideNumber,
  sectionLabel,
  theme,
  blueprintGrid = false,
  contours = false,
  hideChrome = false,
  children,
}: {
  slideNumber: string;
  sectionLabel: string;
  theme: SlideTheme;
  blueprintGrid?: boolean;
  contours?: boolean;
  hideChrome?: boolean;
  children: React.ReactNode;
}) {
  const bgClass =
    theme === 'dark'
      ? 'bg-[#0B1814] text-[#F3F0E7]'
      : theme === 'forest'
      ? 'bg-[#123D30] text-[#F3F0E7]'
      : 'bg-[#F3F0E7] text-[#232725]';

  const hairlineClass =
    theme === 'ivory' ? 'border-[#123D30]/14' : 'border-[#C5AB7C]/22';

  const kickerTextClass =
    theme === 'ivory' ? 'text-[#123D30]/75' : 'text-[#B8C9B5]/85';

  return (
    <div
      className={`relative w-full h-full overflow-hidden flex flex-col justify-between ${bgClass}`}
    >
      <SlideTextureLayer theme={theme} blueprintGrid={blueprintGrid} contours={contours} />

      {/* Top Editorial Guide Bar */}
      {!hideChrome ? (
        <div
          className={`relative z-20 flex items-center justify-between px-8 lg:px-12 pt-5 pb-3 border-b ${hairlineClass}`}
        >
          <div className="flex items-center gap-3">
            <span className="font-display text-base tracking-tight">AURA Care AI</span>
            <span className="text-[#C5AB7C] text-xs" aria-hidden="true">
              ·
            </span>
            <span className={`font-mono text-[10px] tracking-[0.18em] uppercase ${kickerTextClass}`}>
              {sectionLabel}
            </span>
          </div>
          <div className="flex items-center gap-4 font-mono text-[11px] tabular-nums">
            <span className={theme === 'ivory' ? 'text-[#232725]/60' : 'text-[#B8C9B5]/70'}>
              SYNTHETIC OPERATIONS DECK
            </span>
            <span className="text-[#C5AB7C] font-medium">{slideNumber} / 20</span>
          </div>
        </div>
      ) : null}

      {/* Main 12-Column Editorial Stage */}
      <div className="relative z-20 flex-1 min-h-0 px-8 lg:px-12 py-6 lg:py-8 flex flex-col">
        {children}
      </div>

      {/* Bottom Whisper Architectural Footnote */}
      {!hideChrome ? (
        <div
          className={`relative z-20 flex items-center justify-between px-8 lg:px-12 py-2.5 border-t ${hairlineClass} text-[10px] font-mono tracking-wider`}
        >
          <span className={theme === 'ivory' ? 'text-[#232725]/55' : 'text-[#B8C9B5]/60'}>
            CODERED ’26 · CASSETTE LABS CHALLENGE
          </span>
          <span className={theme === 'ivory' ? 'text-[#123D30]/70' : 'text-[#C5AB7C]/80'}>
            NON-DIAGNOSTIC ADMINISTRATIVE RECEPTIONIST
          </span>
        </div>
      ) : null}
    </div>
  );
}

export function renderStyledHeadline(headline: string, italicPart?: string) {
  if (!italicPart || !headline.includes(italicPart)) {
    return headline;
  }
  const idx = headline.indexOf(italicPart);
  const before = headline.slice(0, idx);
  const after = headline.slice(idx + italicPart.length);
  return (
    <>
      {before}
      <em className="italic font-normal text-[#C5AB7C]">{italicPart}</em>
      {after}
    </>
  );
}

export function EditableTextField({
  value,
  editing,
  onChange,
  multiline = false,
  className = '',
  children,
}: {
  value: string;
  editing: boolean;
  onChange: (next: string) => void;
  multiline?: boolean;
  className?: string;
  children?: React.ReactNode;
}) {
  if (!editing) {
    return <>{children ?? value}</>;
  }
  if (multiline) {
    return (
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={3}
        className={`w-full bg-black/15 border border-[#C5AB7C]/60 px-2.5 py-1.5 rounded text-inherit focus:outline-none ${className}`}
      />
    );
  }
  return (
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`w-full bg-black/15 border border-[#C5AB7C]/60 px-2.5 py-1 rounded text-inherit focus:outline-none ${className}`}
    />
  );
}

export function DesktopBrowserMockup({
  urlPath,
  title,
  theme = 'light',
  liveIframe = false,
  children,
}: {
  urlPath: string;
  title: string;
  theme?: 'light' | 'dark';
  liveIframe?: boolean;
  children: React.ReactNode;
}) {
  const isDark = theme === 'dark';
  return (
    <div
      className={`relative rounded-xl overflow-hidden border shadow-[0_24px_60px_-18px_rgba(11,24,20,0.35)] flex flex-col h-full ${
        isDark
          ? 'bg-[#0B1814] border-[#C5AB7C]/25 text-[#F3F0E7]'
          : 'bg-[#FAF8F3] border-[#123D30]/18 text-[#232725]'
      }`}
    >
      {/* Browser Top Bar */}
      <div
        className={`flex items-center justify-between px-4 py-2 border-b text-[10px] font-mono shrink-0 ${
          isDark
            ? 'bg-[#10221C] border-[#C5AB7C]/15 text-[#B8C9B5]'
            : 'bg-[#EBE7DD]/80 border-[#123D30]/12 text-[#232725]/70'
        }`}
      >
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[#C5AB7C]/60" />
          <span className="w-2 h-2 rounded-full bg-[#B8C9B5]/45" />
          <span className="w-2 h-2 rounded-full bg-[#123D30]/45" />
          <span className="ml-2 font-medium tracking-wide">{title}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 border border-current/15 rounded text-[9px] truncate max-w-[220px]">
            {urlPath}
          </span>
          <a
            href={urlPath}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 hover:underline underline-offset-2 text-[#C5AB7C]"
            title={`Open live ${urlPath}`}
          >
            <ExternalLink className="w-2.5 h-2.5" />
          </a>
        </div>
      </div>

      <div className="relative flex-1 min-h-0 overflow-hidden">
        {liveIframe ? (
          <iframe
            src={urlPath}
            title={title}
            className="border-0 origin-top-left w-[1440px] h-[860px]"
            style={{
              transform: 'scale(0.46)',
              transformOrigin: 'top left',
            }}
          />
        ) : (
          children
        )}
      </div>
    </div>
  );
}

export function MobileDeviceMockup({
  urlPath,
  label,
  children,
}: {
  urlPath: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="relative rounded-[22px] border-[3px] border-[#232725] bg-[#F5F3ED] text-[#172C28] shadow-[0_28px_50px_-14px_rgba(11,24,20,0.45)] overflow-hidden flex flex-col h-full">
      {/* Subtle Earpiece */}
      <div className="bg-[#232725] text-[#F3F0E7] px-3 py-1.5 flex items-center justify-between text-[9px] font-mono shrink-0">
        <span>9:41</span>
        <span className="w-10 h-1 rounded-full bg-white/25" />
        <span>{label}</span>
      </div>
      <div className="px-2.5 py-1 bg-[#EBE7DD]/80 border-b border-[#123D30]/12 flex items-center justify-between text-[8px] font-mono text-[#232725]/70 shrink-0">
        <span className="truncate">{urlPath}</span>
        <a href={urlPath} target="_blank" rel="noreferrer" className="text-[#123D30] ml-1">
          <ExternalLink className="w-2.5 h-2.5" />
        </a>
      </div>
      <div className="flex-1 min-h-0 overflow-hidden">{children}</div>
    </div>
  );
}

export function PrototypeQRMatrix({ seedText }: { seedText: string }) {
  // Deterministic geometric matrix representing the live URL QR layout
  const size = 21;
  const cells: boolean[] = [];
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const isFinder = (r: number, c: number) =>
    (r < 7 && c < 7) || (r < 7 && c >= size - 7) || (r >= size - 7 && c < 7);

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (isFinder(r, c)) {
        const lr = r < 7 ? r : r - (size - 7);
        const lc = c < 7 ? c : c - (size - 7);
        const border = lr === 0 || lr === 6 || lc === 0 || lc === 6;
        const inner = lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4;
        cells.push(border || inner);
      } else {
        const bit = ((hash >>> ((r * 7 + c) % 24)) ^ (r * 13 + c * 17)) & 1;
        cells.push(bit === 1);
      }
    }
  }

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full" shapeRendering="crispEdges">
      <rect width={size} height={size} fill="#F3F0E7" />
      {cells.map((on, idx) => {
        if (!on) return null;
        const r = Math.floor(idx / size);
        const c = idx % size;
        return <rect key={idx} x={c} y={r} width={1} height={1} fill="#0B1814" />;
      })}
    </svg>
  );
}

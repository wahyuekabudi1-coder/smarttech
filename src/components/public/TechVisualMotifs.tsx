import React, { useId } from 'react';

/**
 * SmartTech Digital Indonesia — Unified Technology Visual Motif System
 *
 * One cohesive enterprise IT design language anchored to HeaderTechStriping
 * (Wave Network Technology + Digital Circuit Modern), expressed through distinct,
 * non-repetitive decorative motifs tailored to each website section:
 *
 *  - Header       : Wave Network + Digital Circuit (HeaderTechStriping — untouched)
 *  - Hero         : DigitalFlow
 *  - Tentang Kami : GeometricTechAccent
 *  - Layanan      : CircuitPattern (section + distinct per-pillar card motifs + connector)
 *  - Keunggulan   : NetworkNodes (banner + editorial)
 *  - Portfolio    : PrecisionCircuitFrame (section + subtle card corner device brackets)
 *  - Pricing      : MinimalDigitalLines (light + dark, zero visual noise behind prices)
 *  - Testimoni    : SoftNetwork (light airy network + process step node rail)
 *  - CTA / Demo   : TechnologyWave (dynamic wave + circuit flow for dark & light surfaces)
 *  - Footer       : SubtleCircuitFooter (quietest expression of the technology theme)
 *
 * Brand Palette Strictly Locked:
 *   Navy: #070E26, #0B1433, #172554, #171E24
 *   Blue: #1D4ED8, #2563EB, #2F70F2, #60A5FA, #93C5FD
 *   Cyan: #00D2D3, #06B6D4, #38BDF8, #BAE6FD, #E0F2FE
 *
 * Every component is strictly decorative (aria-hidden, pointer-events-none, select-none),
 * uses unique SVG <defs> IDs via useId(), adapts composition across Desktop / Tablet / Mobile,
 * and respects prefers-reduced-motion.
 */

/* ============================================================================
   1. HERO — DigitalFlow
   Flowing thin network waves, luminous data stream, small connection nodes,
   and precision 45° corner circuit leads that frame Hero without obscuring copy.
   ============================================================================ */
export const DigitalFlow: React.FC = () => {
  const uid = useId().replace(/:/g, '');
  const gWaveA = `stFlowWaveA_${uid}`;
  const gWaveB = `stFlowWaveB_${uid}`;
  const gCircuit = `stFlowCircuit_${uid}`;
  const gPulse = `stFlowPulse_${uid}`;

  return (
    <div
      aria-hidden="true"
      data-tech-motif="hero-digital-flow"
      className="pointer-events-none select-none absolute inset-0 overflow-hidden"
    >
      {/* Desktop (lg+): Full flowing network wave & corner circuit composition */}
      <svg
        viewBox="0 0 1440 660"
        preserveAspectRatio="xMidYMid slice"
        className="hidden lg:block absolute inset-0 w-full h-full"
        fill="none"
      >
        <defs>
          <linearGradient id={gWaveA} x1="0" y1="0" x2="1" y2="0.4">
            <stop offset="0%" stopColor="#2563EB" stopOpacity="0.06" />
            <stop offset="38%" stopColor="#2F70F2" stopOpacity="0.22" />
            <stop offset="70%" stopColor="#00D2D3" stopOpacity="0.30" />
            <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.08" />
          </linearGradient>
          <linearGradient id={gWaveB} x1="0" y1="0.2" x2="1" y2="0.8">
            <stop offset="0%" stopColor="#60A5FA" stopOpacity="0.04" />
            <stop offset="45%" stopColor="#38BDF8" stopOpacity="0.18" />
            <stop offset="82%" stopColor="#2563EB" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#06B6D4" stopOpacity="0.06" />
          </linearGradient>
          <linearGradient id={gCircuit} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#2563EB" stopOpacity="0.14" />
            <stop offset="55%" stopColor="#38BDF8" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#00D2D3" stopOpacity="0.26" />
          </linearGradient>
          <linearGradient id={gPulse} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0" />
            <stop offset="50%" stopColor="#2563EB" stopOpacity="0.58" />
            <stop offset="100%" stopColor="#00D2D3" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Sweeping harmonic digital flow ribbons (anchored cleanly toward upper & right visual stage) */}
        <path
          d="M-40 155 C 210 92, 430 198, 695 148 C 945 100, 1175 196, 1480 112"
          stroke={`url(#${gWaveA})`}
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        <path
          d="M-40 185 C 250 132, 490 228, 760 174 C 1020 122, 1220 218, 1480 144"
          stroke={`url(#${gWaveB})`}
          strokeWidth="0.95"
          strokeLinecap="round"
        />
        <path
          d="M620 518 C 820 455, 1020 538, 1220 478 C 1320 448, 1405 462, 1480 444"
          stroke={`url(#${gWaveA})`}
          strokeWidth="1.15"
          strokeLinecap="round"
        />

        {/* Subtle flowing signal pulse along primary wave */}
        <path
          d="M-40 155 C 210 92, 430 198, 695 148 C 945 100, 1175 196, 1480 112"
          stroke={`url(#${gPulse})`}
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeDasharray="78 540"
          className="tech-motif-flow-slow"
        />

        {/* Upper-left minimal corner circuit detail (away from headline text) */}
        <path
          d="M0 98 H 64 L 84 118 H 148"
          stroke={`url(#${gCircuit})`}
          strokeWidth="1.05"
        />
        <circle cx="148" cy="118" r="2.6" fill="#2563EB" fillOpacity="0.45" className="tech-strip-node-a" />
        <circle cx="64" cy="98" r="2" fill="#FFFFFF" stroke="#38BDF8" strokeWidth="1" />

        {/* Lower-left quiet terminal trace */}
        <path
          d="M0 512 H 72 L 96 488 H 168"
          stroke={`url(#${gCircuit})`}
          strokeWidth="1"
          strokeOpacity="0.72"
        />
        <circle cx="168" cy="488" r="2.2" fill="#06B6D4" fillOpacity="0.48" />

        {/* Upper-right precision circuit framing hardware showcase */}
        <path
          d="M895 76 H 1045 L 1078 109 H 1264 L 1288 85 H 1440"
          stroke={`url(#${gCircuit})`}
          strokeWidth="1.2"
        />
        <path
          d="M1110 76 H 1236 L 1252 60"
          stroke="#00D2D3"
          strokeOpacity="0.32"
          strokeWidth="0.9"
        />
        <circle cx="895" cy="76" r="2.8" fill="#2F70F2" fillOpacity="0.52" className="tech-strip-node-b" />
        <circle cx="1078" cy="109" r="3" fill="#00D2D3" fillOpacity="0.62" className="tech-strip-node-c" />
        <circle cx="1264" cy="109" r="2.2" fill="#FFFFFF" stroke="#2563EB" strokeWidth="1.1" />

        {/* Lower-right circuit lead */}
        <path
          d="M1184 532 H 1296 L 1326 502 H 1440"
          stroke={`url(#${gCircuit})`}
          strokeWidth="1.15"
        />
        <circle cx="1184" cy="532" r="2.5" fill="#38BDF8" fillOpacity="0.6" className="tech-strip-node-a" />

        {/* Delicate wave intersection nodes */}
        <g>
          <circle cx="695" cy="148" r="2.5" fill="#2563EB" fillOpacity="0.42" className="tech-strip-node-b" />
          <circle cx="695" cy="148" r="5.5" stroke="#38BDF8" strokeOpacity="0.22" strokeWidth="0.8" />
          <circle cx="1220" cy="478" r="2.4" fill="#00D2D3" fillOpacity="0.52" className="tech-strip-node-c" />
          <line x1="695" y1="148" x2="760" y2="174" stroke="#60A5FA" strokeOpacity="0.24" strokeWidth="0.75" />
          <line x1="1078" y1="109" x2="1126" y2="146" stroke="#38BDF8" strokeOpacity="0.24" strokeWidth="0.75" />
          <circle cx="1126" cy="146" r="1.9" fill="#2563EB" fillOpacity="0.38" />
        </g>
      </svg>

      {/* Tablet (sm–lg): Medium density digital flow */}
      <svg
        viewBox="0 0 960 560"
        preserveAspectRatio="xMidYMid slice"
        className="hidden sm:block lg:hidden absolute inset-0 w-full h-full"
        fill="none"
      >
        <path
          d="M-20 130 C 200 84, 430 165, 680 118 C 805 94, 895 112, 980 96"
          stroke="#2563EB"
          strokeOpacity="0.16"
          strokeWidth="1.1"
        />
        <path
          d="M-20 156 C 230 112, 470 192, 720 144 C 835 122, 912 138, 980 124"
          stroke="#00D2D3"
          strokeOpacity="0.2"
          strokeWidth="0.9"
        />
        <path d="M680 68 H 812 L 836 92 H 960" stroke="#38BDF8" strokeOpacity="0.32" strokeWidth="1" />
        <circle cx="680" cy="68" r="2.4" fill="#2563EB" fillOpacity="0.48" className="tech-strip-node-a" />
        <circle cx="836" cy="92" r="2.4" fill="#00D2D3" fillOpacity="0.55" className="tech-strip-node-b" />
        <path d="M0 448 H 76 L 96 428 H 148" stroke="#2563EB" strokeOpacity="0.22" strokeWidth="0.95" />
        <circle cx="148" cy="428" r="2" fill="#38BDF8" fillOpacity="0.5" />
      </svg>

      {/* Mobile (<sm): Ultra-light single wave & 2 corner nodes, zero visual clutter */}
      <svg
        viewBox="0 0 430 320"
        preserveAspectRatio="xMidYMid slice"
        className="block sm:hidden absolute inset-0 w-full h-full"
        fill="none"
      >
        <path
          d="M-10 68 C 110 42, 225 94, 345 62 C 382 52, 412 56, 440 50"
          stroke="#2563EB"
          strokeOpacity="0.14"
          strokeWidth="1"
        />
        <path d="M270 34 H 348 L 364 50 H 430" stroke="#00D2D3" strokeOpacity="0.28" strokeWidth="0.9" />
        <circle cx="270" cy="34" r="2" fill="#2563EB" fillOpacity="0.42" />
        <circle cx="364" cy="50" r="2" fill="#00D2D3" fillOpacity="0.5" />
      </svg>
    </div>
  );
};

/* ============================================================================
   2. TENTANG KAMI — GeometricTechAccent
   Minimalist translucent geometric polygons, hairline links, and corner nodes.
   Supports light (white/ice) and dark (navy gradient hero) surfaces.
   ============================================================================ */
interface GeometricTechAccentProps {
  variant?: 'light' | 'dark';
  placement?: 'corners' | 'right' | 'left';
}

export const GeometricTechAccent: React.FC<GeometricTechAccentProps> = ({
  variant = 'light',
  placement = 'corners',
}) => {
  const uid = useId().replace(/:/g, '');
  const isDark = variant === 'dark';
  const strokePrimary = isDark ? '#38BDF8' : '#2563EB';
  const strokeSecondary = isDark ? '#00D2D3' : '#06B6D4';
  const baseOpacity = isDark ? 0.24 : 0.14;
  const nodeOpacity = isDark ? 0.65 : 0.42;

  const showRight = placement === 'corners' || placement === 'right';
  const showLeft = placement === 'corners' || placement === 'left';

  return (
    <div
      aria-hidden="true"
      data-tech-motif={`about-geometric-${variant}`}
      className="pointer-events-none select-none absolute inset-0 overflow-hidden"
    >
      {/* Top-Right Geometric Network Cluster (Desktop & Tablet) */}
      {showRight && (
        <svg
          viewBox="0 0 360 280"
          className="hidden sm:block absolute -top-4 -right-6 w-[240px] lg:w-[330px] h-auto"
          fill="none"
        >
          <defs>
            <linearGradient id={`geoR_${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={strokePrimary} stopOpacity="0.05" />
              <stop offset="55%" stopColor={strokePrimary} stopOpacity={baseOpacity * 1.4} />
              <stop offset="100%" stopColor={strokeSecondary} stopOpacity={baseOpacity * 1.6} />
            </linearGradient>
          </defs>
          {/* Translucent chamfered geometric hexagon / octagon */}
          <polygon
            points="210,34 282,34 322,74 322,146 282,186 210,186 170,146 170,74"
            stroke={`url(#geoR_${uid})`}
            strokeWidth="1.1"
            fill={strokePrimary}
            fillOpacity={isDark ? 0.04 : 0.025}
          />
          <polygon
            points="232,62 276,62 300,86 300,130 276,154 232,154 208,130 208,86"
            stroke={strokeSecondary}
            strokeOpacity={baseOpacity}
            strokeWidth="0.85"
            strokeDasharray="4 4"
          />
          {/* Minimalist network lines extending cleanly from vertices */}
          <line x1="170" y1="74" x2="86" y2="74" stroke={strokePrimary} strokeOpacity={baseOpacity} strokeWidth="0.9" />
          <line x1="170" y1="146" x2="112" y2="204" stroke={strokeSecondary} strokeOpacity={baseOpacity} strokeWidth="0.9" />
          <line x1="210" y1="186" x2="210" y2="246" stroke={strokePrimary} strokeOpacity={baseOpacity * 0.85} strokeWidth="0.85" />
          {/* Precision accent nodes */}
          <circle cx="170" cy="74" r="2.6" fill={strokePrimary} fillOpacity={nodeOpacity} className="tech-strip-node-a" />
          <circle cx="282" cy="186" r="2.8" fill={strokeSecondary} fillOpacity={nodeOpacity} className="tech-strip-node-b" />
          <circle cx="86" cy="74" r="2" fill={isDark ? '#172554' : '#FFFFFF'} stroke={strokePrimary} strokeOpacity={nodeOpacity} strokeWidth="1" />
          <circle cx="112" cy="204" r="2" fill={strokeSecondary} fillOpacity={nodeOpacity * 0.85} />
        </svg>
      )}

      {/* Bottom-Left Geometric Network Anchor (Desktop lg+ only to avoid clutter on smaller screens) */}
      {showLeft && (
        <svg
          viewBox="0 0 280 220"
          className="hidden lg:block absolute -bottom-4 -left-4 w-[240px] h-auto"
          fill="none"
        >
          <polygon
            points="28,76 84,76 116,108 116,164 84,196 28,196 -4,164 -4,108"
            stroke={strokePrimary}
            strokeOpacity={baseOpacity}
            strokeWidth="1"
            fill={strokeSecondary}
            fillOpacity={isDark ? 0.035 : 0.02}
          />
          <path
            d="M116 108 H 184 L 210 134 H 248"
            stroke={strokeSecondary}
            strokeOpacity={baseOpacity * 1.1}
            strokeWidth="0.9"
          />
          <circle cx="116" cy="108" r="2.4" fill={strokePrimary} fillOpacity={nodeOpacity} className="tech-strip-node-c" />
          <circle cx="248" cy="134" r="2.2" fill={strokeSecondary} fillOpacity={nodeOpacity} />
        </svg>
      )}

      {/* Mobile (<sm): Ultra-minimal top-right 2-line geometric corner mark */}
      <svg
        viewBox="0 0 180 72"
        className="block sm:hidden absolute top-0 right-0 w-[136px] h-auto"
        fill="none"
      >
        <path
          d="M52 18 H 126 L 146 38 H 180"
          stroke={strokePrimary}
          strokeOpacity={baseOpacity * 1.2}
          strokeWidth="0.95"
        />
        <circle cx="52" cy="18" r="2" fill={strokePrimary} fillOpacity={nodeOpacity} />
        <circle cx="146" cy="38" r="2" fill={strokeSecondary} fillOpacity={nodeOpacity} />
      </svg>
    </div>
  );
};

/* ============================================================================
   3. LAYANAN / PRODUK & SOLUSI — CircuitPattern
   Distinct PCB trace patterns for the Services section background, inter-pillar
   connector bus, and unique per-category corner accents (Web, Mobile, Marketing).
   ============================================================================ */
interface CircuitPatternProps {
  variant?: 'section' | 'connector' | 'card-web' | 'card-mobile' | 'card-marketing' | 'hero-dark';
}

export const CircuitPattern: React.FC<CircuitPatternProps> = ({ variant = 'section' }) => {
  const uid = useId().replace(/:/g, '');

  if (variant === 'connector') {
    // Visual circuit bus connecting the 3 service pillar cards on Desktop
    return (
      <div
        aria-hidden="true"
        data-tech-motif="services-circuit-connector"
        className="hidden lg:block pointer-events-none select-none w-full h-7 -mt-6 mb-4 overflow-hidden"
      >
        <svg viewBox="0 0 1200 28" preserveAspectRatio="none" className="w-full h-full" fill="none">
          <defs>
            <linearGradient id={`connBus_${uid}`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#2563EB" stopOpacity="0.18" />
              <stop offset="30%" stopColor="#2F70F2" stopOpacity="0.45" />
              <stop offset="50%" stopColor="#00D2D3" stopOpacity="0.55" />
              <stop offset="70%" stopColor="#2F70F2" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#06B6D4" stopOpacity="0.18" />
            </linearGradient>
          </defs>
          {/* Main bus linking left (16.6%), center (50%), right (83.3%) pillars */}
          <path
            d="M200 0 V 14 H 472 L 484 22 H 716 L 728 14 H 1000 V 0"
            stroke={`url(#${`connBus_${uid}`})`}
            strokeWidth="1.15"
          />
          <line x1="600" y1="0" x2="600" y2="22" stroke="#00D2D3" strokeOpacity="0.45" strokeWidth="1.15" />
          <circle cx="200" cy="14" r="2.8" fill="#FFFFFF" stroke="#2F70F2" strokeWidth="1.2" />
          <circle cx="600" cy="22" r="3.2" fill="#00D2D3" fillOpacity="0.85" className="tech-strip-node-b" />
          <circle cx="1000" cy="14" r="2.8" fill="#FFFFFF" stroke="#06B6D4" strokeWidth="1.2" />
        </svg>
      </div>
    );
  }

  if (variant === 'card-web') {
    // Pillar 01 (Website Development): Dual-rail horizontal chamfered PCB trace in top-right corner
    return (
      <svg
        aria-hidden="true"
        data-tech-motif="service-card-circuit-web"
        viewBox="0 0 180 96"
        className="pointer-events-none select-none absolute top-0 right-0 w-[132px] sm:w-[156px] h-auto opacity-85"
        fill="none"
      >
        <path d="M44 16 H 112 L 128 32 H 180" stroke="#2F70F2" strokeOpacity="0.24" strokeWidth="1.1" />
        <path d="M84 30 H 122 L 136 44 H 180" stroke="#38BDF8" strokeOpacity="0.28" strokeWidth="0.9" />
        <circle cx="44" cy="16" r="2.3" fill="#2F70F2" fillOpacity="0.45" />
        <circle cx="84" cy="30" r="2" fill="#FFFFFF" stroke="#2F70F2" strokeOpacity="0.5" strokeWidth="1" />
        <circle cx="128" cy="32" r="2" fill="#06B6D4" fillOpacity="0.5" />
      </svg>
    );
  }

  if (variant === 'card-mobile') {
    // Pillar 02 (Mobile Application — dark surface): Stepped vertical-to-horizontal cyan circuit traces
    return (
      <svg
        aria-hidden="true"
        data-tech-motif="service-card-circuit-mobile"
        viewBox="0 0 180 110"
        className="pointer-events-none select-none absolute top-0 right-0 w-[136px] sm:w-[162px] h-auto"
        fill="none"
      >
        <path d="M62 0 V 24 L 84 46 H 146 L 160 32 H 180" stroke="#00D2D3" strokeOpacity="0.34" strokeWidth="1.1" />
        <path d="M98 0 V 18 L 114 34 H 180" stroke="#38BDF8" strokeOpacity="0.24" strokeWidth="0.9" />
        <circle cx="84" cy="46" r="2.6" fill="#00D2D3" fillOpacity="0.72" className="tech-strip-node-a" />
        <circle cx="114" cy="34" r="2" fill="#171E24" stroke="#38BDF8" strokeOpacity="0.65" strokeWidth="1" />
        <circle cx="146" cy="46" r="2" fill="#60A5FA" fillOpacity="0.65" />
      </svg>
    );
  }

  if (variant === 'card-marketing') {
    // Pillar 03 (Digital Marketing): Ascending branching signal trace + terminal nodes
    return (
      <svg
        aria-hidden="true"
        data-tech-motif="service-card-circuit-marketing"
        viewBox="0 0 180 96"
        className="pointer-events-none select-none absolute top-0 right-0 w-[132px] sm:w-[156px] h-auto"
        fill="none"
      >
        <path d="M46 58 H 84 L 106 36 H 142 L 162 16 H 180" stroke="#06B6D4" strokeOpacity="0.32" strokeWidth="1.15" />
        <path d="M96 58 H 126 L 146 38 H 180" stroke="#2F70F2" strokeOpacity="0.22" strokeWidth="0.9" />
        <circle cx="46" cy="58" r="2.2" fill="#06B6D4" fillOpacity="0.52" />
        <circle cx="106" cy="36" r="2.4" fill="#FFFFFF" stroke="#06B6D4" strokeOpacity="0.68" strokeWidth="1.1" />
        <circle cx="162" cy="16" r="2.5" fill="#2F70F2" fillOpacity="0.52" />
      </svg>
    );
  }

  if (variant === 'hero-dark') {
    // ServicesCategoryPage dark hero banner circuit overlay
    return (
      <div
        aria-hidden="true"
        data-tech-motif="services-page-hero-circuit"
        className="pointer-events-none select-none absolute inset-0 overflow-hidden"
      >
        <svg
          viewBox="0 0 1440 360"
          preserveAspectRatio="xMidYMid slice"
          className="hidden sm:block absolute inset-0 w-full h-full"
          fill="none"
        >
          <path
            d="M840 44 H 1030 L 1064 78 H 1246 L 1280 44 H 1440"
            stroke="#38BDF8"
            strokeOpacity="0.26"
            strokeWidth="1.15"
          />
          <path
            d="M940 290 H 1120 L 1152 258 H 1340 L 1368 230 H 1440"
            stroke="#00D2D3"
            strokeOpacity="0.28"
            strokeWidth="1.15"
          />
          <path
            d="M0 304 H 136 L 166 274 H 284"
            stroke="#60A5FA"
            strokeOpacity="0.2"
            strokeWidth="1"
          />
          <circle cx="1064" cy="78" r="2.8" fill="#00D2D3" fillOpacity="0.72" className="tech-strip-node-a" />
          <circle cx="1152" cy="258" r="2.6" fill="#38BDF8" fillOpacity="0.7" className="tech-strip-node-b" />
          <circle cx="284" cy="274" r="2.2" fill="#60A5FA" fillOpacity="0.55" />
        </svg>
        <svg
          viewBox="0 0 430 160"
          preserveAspectRatio="xMidYMid slice"
          className="block sm:hidden absolute inset-0 w-full h-full"
          fill="none"
        >
          <path d="M230 24 H 330 L 348 42 H 430" stroke="#00D2D3" strokeOpacity="0.28" strokeWidth="1" />
          <circle cx="230" cy="24" r="2" fill="#38BDF8" fillOpacity="0.65" />
        </svg>
      </div>
    );
  }

  // Default: Section background corner PCB traces (ServicesSection)
  return (
    <div
      aria-hidden="true"
      data-tech-motif="services-circuit-section"
      className="pointer-events-none select-none absolute inset-0 overflow-hidden"
    >
      {/* Top-right circuit cluster (Desktop & Tablet) */}
      <svg
        viewBox="0 0 380 180"
        className="hidden sm:block absolute top-0 right-0 w-[240px] lg:w-[340px] h-auto"
        fill="none"
      >
        <path
          d="M54 34 H 168 L 194 60 H 302 L 326 36 H 380"
          stroke="#2563EB"
          strokeOpacity="0.16"
          strokeWidth="1.15"
        />
        <path
          d="M118 62 H 178 L 204 88 H 380"
          stroke="#06B6D4"
          strokeOpacity="0.2"
          strokeWidth="0.95"
        />
        <circle cx="54" cy="34" r="2.6" fill="#2563EB" fillOpacity="0.38" className="tech-strip-node-a" />
        <circle cx="194" cy="60" r="2.4" fill="#FFFFFF" stroke="#06B6D4" strokeOpacity="0.55" strokeWidth="1.1" />
        <circle cx="118" cy="62" r="2.2" fill="#00D2D3" fillOpacity="0.45" />
      </svg>

      {/* Bottom-left subtle mirrored PCB trace (Desktop lg+) */}
      <svg
        viewBox="0 0 320 140"
        className="hidden lg:block absolute bottom-0 left-0 w-[280px] h-auto"
        fill="none"
      >
        <path
          d="M0 96 H 96 L 122 70 H 214 L 236 92 H 276"
          stroke="#2F70F2"
          strokeOpacity="0.14"
          strokeWidth="1.05"
        />
        <circle cx="276" cy="92" r="2.5" fill="#2F70F2" fillOpacity="0.35" className="tech-strip-node-c" />
        <circle cx="122" cy="70" r="2" fill="#FFFFFF" stroke="#2563EB" strokeOpacity="0.45" strokeWidth="1" />
      </svg>

      {/* Mobile (<sm): Compact top-right single PCB trace */}
      <svg
        viewBox="0 0 180 64"
        className="block sm:hidden absolute top-0 right-0 w-[132px] h-auto"
        fill="none"
      >
        <path d="M40 20 H 116 L 134 38 H 180" stroke="#2563EB" strokeOpacity="0.18" strokeWidth="1" />
        <circle cx="40" cy="20" r="2" fill="#06B6D4" fillOpacity="0.48" />
      </svg>
    </div>
  );
};

/* ============================================================================
   4. KEUNGGULAN / WHY CHOOSE US — NetworkNodes
   Connected nodes and geometric network links conveying reliability & integration.
   ============================================================================ */
interface NetworkNodesProps {
  variant?: 'banner' | 'editorial';
}

export const NetworkNodes: React.FC<NetworkNodesProps> = ({ variant = 'banner' }) => {
  const uid = useId().replace(/:/g, '');

  if (variant === 'editorial') {
    // For AboutSection "Why Choose Smart Tech" — structured connected constellation in background
    return (
      <div
        aria-hidden="true"
        data-tech-motif="why-choose-network-nodes"
        className="pointer-events-none select-none absolute inset-0 overflow-hidden"
      >
        <svg
          viewBox="0 0 420 340"
          className="hidden lg:block absolute bottom-0 left-0 w-[340px] h-auto opacity-80"
          fill="none"
        >
          <g stroke="#2563EB" strokeOpacity="0.14" strokeWidth="0.95">
            <line x1="36" y1="268" x2="118" y2="210" />
            <line x1="118" y1="210" x2="214" y2="244" />
            <line x1="118" y1="210" x2="174" y2="128" />
            <line x1="174" y1="128" x2="278" y2="156" />
            <line x1="214" y1="244" x2="278" y2="156" />
            <line x1="214" y1="244" x2="318" y2="274" />
            <line x1="278" y1="156" x2="354" y2="196" />
          </g>
          <circle cx="36" cy="268" r="2.5" fill="#2563EB" fillOpacity="0.35" />
          <circle cx="118" cy="210" r="3.2" fill="#2F70F2" fillOpacity="0.45" className="tech-strip-node-a" />
          <circle cx="118" cy="210" r="6.5" stroke="#38BDF8" strokeOpacity="0.22" strokeWidth="0.8" />
          <circle cx="174" cy="128" r="2.6" fill="#00D2D3" fillOpacity="0.52" className="tech-strip-node-b" />
          <circle cx="214" cy="244" r="2.8" fill="#FFFFFF" stroke="#2563EB" strokeOpacity="0.48" strokeWidth="1.1" />
          <circle cx="278" cy="156" r="2.6" fill="#2563EB" fillOpacity="0.4" className="tech-strip-node-c" />
          <circle cx="318" cy="274" r="2.1" fill="#06B6D4" fillOpacity="0.4" />
          <circle cx="354" cy="196" r="2" fill="#38BDF8" fillOpacity="0.42" />
        </svg>

        {/* Tablet & Mobile compact top-right connected triad */}
        <svg
          viewBox="0 0 220 90"
          className="block lg:hidden absolute top-2 right-0 w-[160px] sm:w-[210px] h-auto"
          fill="none"
        >
          <g stroke="#2563EB" strokeOpacity="0.16" strokeWidth="0.9">
            <line x1="58" y1="24" x2="128" y2="46" />
            <line x1="128" y1="46" x2="188" y2="22" />
            <line x1="128" y1="46" x2="174" y2="72" />
          </g>
          <circle cx="58" cy="24" r="2" fill="#2563EB" fillOpacity="0.38" />
          <circle cx="128" cy="46" r="2.5" fill="#00D2D3" fillOpacity="0.52" />
          <circle cx="188" cy="22" r="2" fill="#38BDF8" fillOpacity="0.45" />
        </svg>
      </div>
    );
  }

  // Default: Horizontal Connected Nodes strip for EngineeringBanner (Homepage Keunggulan)
  return (
    <div
      aria-hidden="true"
      data-tech-motif="engineering-banner-network-nodes"
      className="pointer-events-none select-none absolute inset-0 overflow-hidden"
    >
      {/* Desktop (lg+): Horizontal connected node backbone linking the 4 pillars */}
      <svg
        viewBox="0 0 1440 120"
        preserveAspectRatio="xMidYMid slice"
        className="hidden lg:block absolute inset-0 w-full h-full"
        fill="none"
      >
        <defs>
          <linearGradient id={`engNet_${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#2563EB" stopOpacity="0.06" />
            <stop offset="22%" stopColor="#2563EB" stopOpacity="0.22" />
            <stop offset="50%" stopColor="#00D2D3" stopOpacity="0.28" />
            <stop offset="78%" stopColor="#2F70F2" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.06" />
          </linearGradient>
        </defs>
        <path
          d="M0 96 L 145 78 L 360 92 L 560 22 L 748 94 L 980 24 L 1190 88 L 1440 62"
          stroke={`url(#engNet_${uid})`}
          strokeWidth="1"
        />
        <path
          d="M145 78 L 285 26 L 560 22 L 845 30 L 980 24 L 1280 28"
          stroke="#38BDF8"
          strokeOpacity="0.14"
          strokeWidth="0.85"
        />
        <circle cx="145" cy="78" r="2.4" fill="#2563EB" fillOpacity="0.34" className="tech-strip-node-a" />
        <circle cx="285" cy="26" r="2" fill="#FFFFFF" stroke="#38BDF8" strokeOpacity="0.45" strokeWidth="1" />
        <circle cx="560" cy="22" r="2.6" fill="#00D2D3" fillOpacity="0.45" className="tech-strip-node-b" />
        <circle cx="748" cy="94" r="2.2" fill="#2F70F2" fillOpacity="0.36" />
        <circle cx="980" cy="24" r="2.6" fill="#38BDF8" fillOpacity="0.45" className="tech-strip-node-c" />
        <circle cx="1190" cy="88" r="2.2" fill="#FFFFFF" stroke="#2563EB" strokeOpacity="0.4" strokeWidth="1" />
      </svg>

      {/* Tablet (sm–lg): Clean simplified link */}
      <svg
        viewBox="0 0 960 120"
        preserveAspectRatio="xMidYMid slice"
        className="hidden sm:block lg:hidden absolute inset-0 w-full h-full"
        fill="none"
      >
        <path d="M0 100 L 210 22 L 490 96 L 760 26 L 960 82" stroke="#2563EB" strokeOpacity="0.13" strokeWidth="0.95" />
        <circle cx="210" cy="22" r="2.2" fill="#2563EB" fillOpacity="0.32" />
        <circle cx="490" cy="96" r="2.2" fill="#00D2D3" fillOpacity="0.4" />
        <circle cx="760" cy="26" r="2.2" fill="#38BDF8" fillOpacity="0.38" />
      </svg>

      {/* Mobile (<sm): Quiet right-edge 2-node accent */}
      <svg
        viewBox="0 0 430 96"
        preserveAspectRatio="xMidYMid slice"
        className="block sm:hidden absolute inset-0 w-full h-full"
        fill="none"
      >
        <path d="M295 16 L 358 46 L 424 22" stroke="#2563EB" strokeOpacity="0.14" strokeWidth="0.9" />
        <circle cx="358" cy="46" r="2" fill="#00D2D3" fillOpacity="0.42" />
      </svg>
    </div>
  );
};

/* ============================================================================
   5. PORTFOLIO / PROJECT & DEMO SHOWCASE — PrecisionCircuitFrame
   Crisp digital-device corner brackets, micro registration ticks, and thin
   precision circuit leads that enhance framing without obscuring showcase imagery.
   ============================================================================ */
interface PrecisionCircuitFrameProps {
  variant?: 'section' | 'card-corners';
}

export const PrecisionCircuitFrame: React.FC<PrecisionCircuitFrameProps> = ({
  variant = 'section',
}) => {
  if (variant === 'card-corners') {
    // Ultra-crisp minimal device-inspired geometric corner brackets for portfolio cards
    return (
      <div
        aria-hidden="true"
        data-tech-motif="portfolio-card-precision-brackets"
        className="pointer-events-none select-none absolute inset-2.5 z-10"
      >
        <span className="absolute top-0 right-0 w-4 h-4 border-t-[1.5px] border-r-[1.5px] border-white/65 rounded-tr-[3px]" />
        <span className="absolute bottom-0 left-0 w-4 h-4 border-b-[1.5px] border-l-[1.5px] border-[#00D2D3]/75 rounded-bl-[3px]" />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      data-tech-motif="portfolio-precision-circuit"
      className="pointer-events-none select-none absolute inset-0 overflow-hidden"
    >
      {/* Top-right precision ruler & stepped circuit bracket (Desktop & Tablet) */}
      <svg
        viewBox="0 0 360 120"
        className="hidden sm:block absolute top-4 right-0 w-[230px] lg:w-[320px] h-auto"
        fill="none"
      >
        {/* Outer architectural bracket */}
        <path d="M120 18 H 334 V 78" stroke="#172554" strokeOpacity="0.14" strokeWidth="1.1" />
        {/* Precision 45° inner lead */}
        <path d="M62 34 H 204 L 222 52 H 316" stroke="#2563EB" strokeOpacity="0.22" strokeWidth="1" />
        {/* Fine calibration ticks */}
        <g stroke="#06B6D4" strokeOpacity="0.34" strokeWidth="0.9">
          <line x1="250" y1="12" x2="250" y2="24" />
          <line x1="266" y1="14" x2="266" y2="22" />
          <line x1="282" y1="12" x2="282" y2="24" />
          <line x1="298" y1="14" x2="298" y2="22" />
          <line x1="314" y1="12" x2="314" y2="24" />
        </g>
        <circle cx="62" cy="34" r="2.3" fill="#2563EB" fillOpacity="0.46" />
        <circle cx="316" cy="52" r="2.5" fill="#00D2D3" fillOpacity="0.58" className="tech-strip-node-a" />
        <rect x="331" y="75" width="6" height="6" rx="1" fill="#FFFFFF" stroke="#2563EB" strokeOpacity="0.5" strokeWidth="1" />
      </svg>

      {/* Bottom-left subtle mirrored precision corner (Desktop lg+) */}
      <svg
        viewBox="0 0 280 110"
        className="hidden lg:block absolute bottom-4 left-0 w-[240px] h-auto"
        fill="none"
      >
        <path d="M24 24 V 88 H 228" stroke="#172554" strokeOpacity="0.12" strokeWidth="1" />
        <path d="M44 72 H 138 L 154 56 H 214" stroke="#06B6D4" strokeOpacity="0.22" strokeWidth="0.95" />
        <circle cx="214" cy="56" r="2.2" fill="#2F70F2" fillOpacity="0.42" />
      </svg>

      {/* Mobile (<sm): Compact top-right bracket */}
      <svg
        viewBox="0 0 140 54"
        className="block sm:hidden absolute top-3 right-2 w-[108px] h-auto"
        fill="none"
      >
        <path d="M36 12 H 128 V 38" stroke="#2563EB" strokeOpacity="0.2" strokeWidth="1" />
        <circle cx="36" cy="12" r="1.8" fill="#00D2D3" fillOpacity="0.5" />
      </svg>
    </div>
  );
};

/* ============================================================================
   6. PRICING — MinimalDigitalLines
   Ultra-clean minimalist digital lines strictly at outer section corners/seams.
   Zero busy patterns behind pricing cards, numbers, or comparison tables.
   ============================================================================ */
interface MinimalDigitalLinesProps {
  variant?: 'light' | 'dark';
}

export const MinimalDigitalLines: React.FC<MinimalDigitalLinesProps> = ({ variant = 'light' }) => {
  const isDark = variant === 'dark';
  const primary = isDark ? '#38BDF8' : '#2F70F2';
  const secondary = isDark ? '#00D2D3' : '#06B6D4';
  const op = isDark ? 0.28 : 0.18;

  return (
    <div
      aria-hidden="true"
      data-tech-motif={`pricing-minimal-lines-${variant}`}
      className="pointer-events-none select-none absolute inset-0 overflow-hidden"
    >
      {/* Top horizontal hairline circuit accent (Desktop & Tablet) */}
      <svg
        viewBox="0 0 1440 44"
        preserveAspectRatio="xMidYMid slice"
        className="hidden sm:block absolute top-0 inset-x-0 w-full h-11"
        fill="none"
      >
        <path
          d="M0 16 H 264 L 280 30 H 410"
          stroke={primary}
          strokeOpacity={op}
          strokeWidth="1"
        />
        <circle cx="410" cy="30" r="2.2" fill={secondary} fillOpacity={op * 2.2} />
        <path
          d="M1440 16 H 1176 L 1160 30 H 1030"
          stroke={primary}
          strokeOpacity={op}
          strokeWidth="1"
        />
        <circle cx="1030" cy="30" r="2.2" fill={primary} fillOpacity={op * 2} />
      </svg>

      {/* Bottom quiet symmetry rail (Desktop lg+) */}
      <svg
        viewBox="0 0 1440 36"
        preserveAspectRatio="xMidYMid slice"
        className="hidden lg:block absolute bottom-0 inset-x-0 w-full h-9"
        fill="none"
      >
        <path
          d="M0 24 H 196 L 210 12 H 316"
          stroke={secondary}
          strokeOpacity={op * 0.9}
          strokeWidth="0.9"
        />
        <path
          d="M1440 24 H 1244 L 1230 12 H 1124"
          stroke={secondary}
          strokeOpacity={op * 0.9}
          strokeWidth="0.9"
        />
      </svg>

      {/* Mobile (<sm): Ultra-clean 1-line top seam */}
      <svg
        viewBox="0 0 430 20"
        preserveAspectRatio="none"
        className="block sm:hidden absolute top-0 inset-x-0 w-full h-5"
        fill="none"
      >
        <path d="M0 10 H 104 L 112 16 H 164" stroke={primary} strokeOpacity={op} strokeWidth="0.9" />
        <circle cx="164" cy="16" r="1.6" fill={secondary} fillOpacity={op * 2} />
      </svg>
    </div>
  );
};

/* ============================================================================
   7. TESTIMONI / CLIENT TRUST & WORK PROCESS — SoftNetwork
   Light airy network arcs, delicate dots, and translucent geometric accents
   that never compete with testimonials, client names, or photos.
   ============================================================================ */
interface SoftNetworkProps {
  variant?: 'section' | 'process-rail';
}

export const SoftNetwork: React.FC<SoftNetworkProps> = ({ variant = 'section' }) => {
  const uid = useId().replace(/:/g, '');

  if (variant === 'process-rail') {
    // Replaces plain horizontal hairline in ProcessTestimonialsSection with connected tech rail
    return (
      <div
        aria-hidden="true"
        data-tech-motif="process-soft-network-rail"
        className="hidden lg:block pointer-events-none select-none absolute top-4 left-0 right-0 h-3 -translate-y-1/2 overflow-hidden"
      >
        <svg viewBox="0 0 1200 12" preserveAspectRatio="none" className="w-full h-full" fill="none">
          <defs>
            <linearGradient id={`procRail_${uid}`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#2563EB" stopOpacity="0.42" />
              <stop offset="50%" stopColor="#00D2D3" stopOpacity="0.52" />
              <stop offset="100%" stopColor="#2563EB" stopOpacity="0.22" />
            </linearGradient>
          </defs>
          <line x1="0" y1="6" x2="1200" y2="6" stroke={`url(#procRail_${uid})`} strokeWidth="1.2" />
          <line
            x1="0"
            y1="6"
            x2="1200"
            y2="6"
            stroke="#38BDF8"
            strokeOpacity="0.72"
            strokeWidth="1.4"
            strokeDasharray="48 360"
            className="tech-motif-flow-slow"
          />
          <circle cx="300" cy="6" r="2.2" fill="#FFFFFF" stroke="#2563EB" strokeOpacity="0.55" strokeWidth="1" />
          <circle cx="600" cy="6" r="2.4" fill="#00D2D3" fillOpacity="0.7" />
          <circle cx="900" cy="6" r="2.2" fill="#FFFFFF" stroke="#2563EB" strokeOpacity="0.55" strokeWidth="1" />
        </svg>
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      data-tech-motif="testimonials-soft-network"
      className="pointer-events-none select-none absolute inset-0 overflow-hidden"
    >
      {/* Desktop & Tablet: Airy curved network filaments at outer edges */}
      <svg
        viewBox="0 0 1440 420"
        preserveAspectRatio="xMidYMid slice"
        className="hidden sm:block absolute inset-0 w-full h-full"
        fill="none"
      >
        <defs>
          <linearGradient id={`softArc_${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#2563EB" stopOpacity="0.14" />
            <stop offset="55%" stopColor="#38BDF8" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#00D2D3" stopOpacity="0.06" />
          </linearGradient>
        </defs>
        {/* Top-right soft organic network wave & constellation */}
        <path
          d="M980 20 C 1110 86, 1265 36, 1440 94"
          stroke={`url(#softArc_${uid})`}
          strokeWidth="1.05"
        />
        <path
          d="M1060 72 C 1185 112, 1315 74, 1440 128"
          stroke="#60A5FA"
          strokeOpacity="0.12"
          strokeWidth="0.85"
        />
        <g stroke="#2563EB" strokeOpacity="0.11" strokeWidth="0.8">
          <line x1="1150" y1="54" x2="1245" y2="88" />
          <line x1="1245" y1="88" x2="1338" y2="60" />
        </g>
        <circle cx="1150" cy="54" r="2.2" fill="#2563EB" fillOpacity="0.32" />
        <circle cx="1245" cy="88" r="2.5" fill="#00D2D3" fillOpacity="0.42" className="tech-strip-node-b" />
        <circle cx="1338" cy="60" r="2" fill="#38BDF8" fillOpacity="0.38" />

        {/* Bottom-left delicate translucent diamond & arc */}
        <path
          d="M0 326 C 145 368, 285 332, 412 396"
          stroke={`url(#softArc_${uid})`}
          strokeWidth="1"
        />
        <polygon
          points="72,340 94,362 72,384 50,362"
          stroke="#2563EB"
          strokeOpacity="0.14"
          strokeWidth="0.9"
          fill="#2563EB"
          fillOpacity="0.025"
        />
        <circle cx="212" cy="350" r="2.2" fill="#06B6D4" fillOpacity="0.38" className="tech-strip-node-a" />
      </svg>

      {/* Mobile (<sm): Whisper-soft single top arc with 2 dots */}
      <svg
        viewBox="0 0 430 100"
        preserveAspectRatio="xMidYMid slice"
        className="block sm:hidden absolute top-0 inset-x-0 w-full h-24"
        fill="none"
      >
        <path d="M235 12 C 300 42, 365 18, 430 40" stroke="#2563EB" strokeOpacity="0.14" strokeWidth="0.95" />
        <circle cx="315" cy="27" r="1.9" fill="#00D2D3" fillOpacity="0.4" />
        <circle cx="384" cy="28" r="1.7" fill="#38BDF8" fillOpacity="0.38" />
      </svg>
    </div>
  );
};

/* ============================================================================
   8. CTA / REQUEST DEMO — TechnologyWave
   Stronger purposeful visual focus: layered dynamic digital wave + circuit flow
   + luminous brand-cyan/blue glow guiding the visitor's eye to the primary CTA.
   ============================================================================ */
interface TechnologyWaveProps {
  surface?: 'dark' | 'light';
}

export const TechnologyWave: React.FC<TechnologyWaveProps> = ({ surface = 'dark' }) => {
  const uid = useId().replace(/:/g, '');
  const isDark = surface === 'dark';

  return (
    <div
      aria-hidden="true"
      data-tech-motif={`cta-technology-wave-${surface}`}
      className="pointer-events-none select-none absolute inset-0 overflow-hidden"
    >
      {/* Subtle brand-palette ambient glow (strictly navy/blue/cyan) */}
      <div
        className="absolute inset-0"
        style={{
          background: isDark
            ? 'radial-gradient(ellipse 68% 72% at 82% 24%, rgba(0, 210, 211, 0.14), rgba(47, 112, 242, 0.12) 45%, transparent 76%)'
            : 'radial-gradient(ellipse 65% 80% at 85% 50%, rgba(56, 189, 248, 0.14), rgba(37, 99, 235, 0.06) 48%, transparent 78%)',
        }}
      />

      {/* Desktop (lg+): Dynamic Technology Wave + Circuit Signal Flow */}
      <svg
        viewBox="0 0 1280 340"
        preserveAspectRatio="xMidYMid slice"
        className="hidden lg:block absolute inset-0 w-full h-full"
        fill="none"
      >
        <defs>
          <linearGradient id={`ctaWave1_${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#2563EB" stopOpacity={isDark ? '0.18' : '0.1'} />
            <stop offset="45%" stopColor="#38BDF8" stopOpacity={isDark ? '0.52' : '0.26'} />
            <stop offset="78%" stopColor="#00D2D3" stopOpacity={isDark ? '0.62' : '0.32'} />
            <stop offset="100%" stopColor="#2F70F2" stopOpacity={isDark ? '0.22' : '0.1'} />
          </linearGradient>
          <linearGradient id={`ctaWave2_${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#1D4ED8" stopOpacity={isDark ? '0.12' : '0.06'} />
            <stop offset="50%" stopColor="#60A5FA" stopOpacity={isDark ? '0.36' : '0.18'} />
            <stop offset="100%" stopColor="#00D2D3" stopOpacity={isDark ? '0.42' : '0.2'} />
          </linearGradient>
          <linearGradient id={`ctaSignal_${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0" />
            <stop offset="50%" stopColor={isDark ? '#E0F2FE' : '#2563EB'} stopOpacity={isDark ? '0.88' : '0.45'} />
            <stop offset="100%" stopColor="#00D2D3" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Harmonic multi-strand technology waves */}
        <path
          d="M-30 278 C 190 198, 410 314, 670 232 C 910 156, 1085 246, 1310 162"
          stroke={`url(#ctaWave1_${uid})`}
          strokeWidth="1.45"
          strokeLinecap="round"
        />
        <path
          d="M-30 306 C 230 236, 460 328, 730 256 C 955 196, 1110 264, 1310 194"
          stroke={`url(#ctaWave2_${uid})`}
          strokeWidth="1.05"
          strokeLinecap="round"
        />
        {/* Animated data pulse gliding toward CTA area */}
        <path
          d="M-30 278 C 190 198, 410 314, 670 232 C 910 156, 1085 246, 1310 162"
          stroke={`url(#ctaSignal_${uid})`}
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeDasharray="86 480"
          className="tech-motif-flow-medium"
        />

        {/* Upper-right precision circuit flow */}
        <path
          d="M740 44 H 938 L 968 74 H 1136 L 1164 46 H 1280"
          stroke={`url(#ctaWave1_${uid})`}
          strokeWidth="1.15"
        />
        <path
          d="M860 72 H 952 L 976 96 H 1098"
          stroke="#00D2D3"
          strokeOpacity={isDark ? 0.34 : 0.22}
          strokeWidth="0.9"
        />

        {/* Connected network chords & focal nodes */}
        <g stroke="#38BDF8" strokeOpacity={isDark ? 0.24 : 0.16} strokeWidth="0.8">
          <line x1="670" y1="232" x2="762" y2="196" />
          <line x1="762" y1="196" x2="968" y2="74" />
        </g>

        <circle cx="670" cy="232" r="3" fill="#00D2D3" fillOpacity={isDark ? 0.85 : 0.55} className="tech-strip-node-a" />
        <circle cx="670" cy="232" r="6.5" stroke="#00D2D3" strokeOpacity={isDark ? 0.28 : 0.18} strokeWidth="0.9" />
        <circle cx="968" cy="74" r="3" fill="#38BDF8" fillOpacity={isDark ? 0.85 : 0.52} className="tech-strip-node-b" />
        <circle cx="1136" cy="74" r="2.4" fill={isDark ? '#172554' : '#FFFFFF'} stroke="#00D2D3" strokeWidth="1.2" />
        <circle cx="740" cy="44" r="2.2" fill="#60A5FA" fillOpacity={isDark ? 0.72 : 0.45} className="tech-strip-node-c" />
      </svg>

      {/* Tablet (sm–lg): Streamlined wave & circuit lead */}
      <svg
        viewBox="0 0 860 280"
        preserveAspectRatio="xMidYMid slice"
        className="hidden sm:block lg:hidden absolute inset-0 w-full h-full"
        fill="none"
      >
        <path
          d="M-20 228 C 190 164, 420 258, 650 184 C 745 154, 810 172, 880 144"
          stroke={isDark ? '#38BDF8' : '#2563EB'}
          strokeOpacity={isDark ? 0.36 : 0.18}
          strokeWidth="1.2"
        />
        <path
          d="M520 36 H 684 L 710 62 H 860"
          stroke="#00D2D3"
          strokeOpacity={isDark ? 0.38 : 0.24}
          strokeWidth="1.05"
        />
        <circle cx="520" cy="36" r="2.4" fill="#38BDF8" fillOpacity={isDark ? 0.75 : 0.48} className="tech-strip-node-a" />
        <circle cx="710" cy="62" r="2.6" fill="#00D2D3" fillOpacity={isDark ? 0.8 : 0.5} className="tech-strip-node-b" />
      </svg>

      {/* Mobile (<sm): Compact, crisp wave accent without overpowering CTA copy */}
      <svg
        viewBox="0 0 430 220"
        preserveAspectRatio="xMidYMid slice"
        className="block sm:hidden absolute inset-0 w-full h-full"
        fill="none"
      >
        <path
          d="M-10 184 C 110 148, 225 206, 345 162 C 385 148, 412 154, 440 144"
          stroke={isDark ? '#00D2D3' : '#2563EB'}
          strokeOpacity={isDark ? 0.34 : 0.16}
          strokeWidth="1.1"
        />
        <path
          d="M258 24 H 348 L 366 42 H 430"
          stroke="#38BDF8"
          strokeOpacity={isDark ? 0.34 : 0.22}
          strokeWidth="0.95"
        />
        <circle cx="258" cy="24" r="2" fill="#00D2D3" fillOpacity={isDark ? 0.72 : 0.48} />
      </svg>
    </div>
  );
};

/* ============================================================================
   9. FOOTER — SubtleCircuitFooter
   The simplest, quietest expression of the SmartTech technology theme:
   thin top luminous seam + subtle corner circuit traces & micro-nodes.
   ============================================================================ */
export const SubtleCircuitFooter: React.FC = () => {
  const uid = useId().replace(/:/g, '');

  return (
    <div
      aria-hidden="true"
      data-tech-motif="footer-subtle-circuit"
      className="pointer-events-none select-none absolute inset-0 overflow-hidden"
    >
      {/* Top quiet luminous hairline seam echoing the header DNA */}
      <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-[#1D4ED8]/25 via-[#00D2D3]/45 to-[#1D4ED8]/25" />

      {/* Desktop & Tablet: Minimal corner circuit lines + 3 tiny terminal nodes */}
      <svg
        viewBox="0 0 1440 260"
        preserveAspectRatio="xMidYMid slice"
        className="hidden sm:block absolute inset-0 w-full h-full"
        fill="none"
      >
        <defs>
          <linearGradient id={`ftrCircuit_${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#2563EB" stopOpacity="0.16" />
            <stop offset="50%" stopColor="#38BDF8" stopOpacity="0.26" />
            <stop offset="100%" stopColor="#00D2D3" stopOpacity="0.24" />
          </linearGradient>
        </defs>
        {/* Top-left subtle circuit trace */}
        <path
          d="M0 32 H 158 L 178 52 H 286"
          stroke={`url(#ftrCircuit_${uid})`}
          strokeWidth="0.95"
        />
        <circle cx="286" cy="52" r="2" fill="#38BDF8" fillOpacity="0.48" />
        <circle cx="158" cy="32" r="1.7" fill="#172554" stroke="#60A5FA" strokeOpacity="0.45" strokeWidth="0.9" />

        {/* Bottom-right minimal stepped circuit trace */}
        <path
          d="M1110 224 H 1244 L 1266 202 H 1440"
          stroke={`url(#ftrCircuit_${uid})`}
          strokeWidth="0.95"
        />
        <circle cx="1110" cy="224" r="2" fill="#00D2D3" fillOpacity="0.48" />
        <circle cx="1266" cy="202" r="1.7" fill="#172554" stroke="#00D2D3" strokeOpacity="0.45" strokeWidth="0.9" />
      </svg>

      {/* Mobile (<sm): Single whisper-thin top-right trace */}
      <svg
        viewBox="0 0 430 48"
        preserveAspectRatio="none"
        className="block sm:hidden absolute top-0 inset-x-0 w-full h-12"
        fill="none"
      >
        <path d="M276 16 H 352 L 366 30 H 430" stroke="#38BDF8" strokeOpacity="0.2" strokeWidth="0.9" />
        <circle cx="276" cy="16" r="1.6" fill="#00D2D3" fillOpacity="0.42" />
      </svg>
    </div>
  );
};

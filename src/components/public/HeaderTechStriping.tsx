import React from 'react';

/**
 * HeaderTechStriping
 *
 * Enterprise IT visual signature strip positioned directly beneath the main
 * SmartTech Digital Indonesia header. Combines:
 *  - Wave Network Technology: flowing digital data waves, subtle mesh links, luminous nodes
 *  - Digital Circuit Modern: precision 45° chamfered PCB traces, dual bus rails, terminal pads
 *
 * Strictly inherits the existing SmartTech brand palette (Deep Navy, Royal/Tech Blue,
 * Digital Cyan, and Ice Blue highlights) with three cohesive responsive compositions
 * (Desktop lg+, Tablet sm–lg, Mobile <sm) and full prefers-reduced-motion support.
 */
export const HeaderTechStriping: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      data-testid="technology-accent-strip"
      className="relative w-full overflow-hidden select-none pointer-events-none bg-gradient-to-r from-[#070E26] via-[#0B1433] to-[#070E26] border-t border-[#38BDF8]/15 shadow-[0_4px_14px_rgba(7,14,38,0.48),0_1px_5px_rgba(6,182,212,0.2)]"
    >
      {/* Top precision hairline seam */}
      <div className="h-px w-full bg-gradient-to-r from-[#172554]/50 via-[#38BDF8]/45 to-[#172554]/50" />

      {/* Main Responsive Tech Striping Viewport (16px Mobile / 22px Tablet / 26px Desktop) */}
      <div className="relative w-full h-4 sm:h-[22px] lg:h-[26px] overflow-hidden">
        {/* Soft horizontal ambient navy-to-cyan luminance field */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_62%_130%_at_50%_50%,rgba(37,99,235,0.2),rgba(6,182,212,0.08)_46%,transparent_78%)]" />

        {/* Full-bleed edge-to-edge continuous bus & wave rail (seamless on ultrawide >1440px) */}
        <svg
          viewBox="0 0 1440 26"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full"
          fill="none"
        >
          <defs>
            <linearGradient id="stStripEdgeRail" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.28" />
              <stop offset="22%" stopColor="#2563EB" stopOpacity="0.45" />
              <stop offset="50%" stopColor="#00D2D3" stopOpacity="0.52" />
              <stop offset="78%" stopColor="#38BDF8" stopOpacity="0.42" />
              <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0.28" />
            </linearGradient>
            <linearGradient id="stStripBgWave" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#2563EB" stopOpacity="0.16" />
              <stop offset="35%" stopColor="#38BDF8" stopOpacity="0.32" />
              <stop offset="65%" stopColor="#00D2D3" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#2563EB" stopOpacity="0.16" />
            </linearGradient>
          </defs>
          <line
            x1="0"
            y1="13"
            x2="1440"
            y2="13"
            stroke="url(#stStripEdgeRail)"
            strokeWidth="0.75"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d="M0 19 C 240 6, 480 22, 720 13 C 960 4, 1200 20, 1440 8"
            stroke="url(#stStripBgWave)"
            strokeWidth="0.9"
            vectorEffect="non-scaling-stroke"
          />
        </svg>

        {/* ================================================================
            DESKTOP COMPOSITION (lg+): Full Wave Network + Digital Circuit
            True 1:1 circular nodes & 45° chamfered PCB traces
           ================================================================ */}
        <div
          data-testid="tech-strip-desktop"
          className="hidden lg:block relative w-full max-w-[1440px] mx-auto h-full tech-strip-edge-mask"
        >
          <svg
            viewBox="0 0 1440 26"
            preserveAspectRatio="xMidYMid slice"
            className="w-full h-full block"
            fill="none"
          >
            <defs>
              <linearGradient id="stDeskWavePrimary" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.35" />
                <stop offset="18%" stopColor="#2563EB" stopOpacity="0.88" />
                <stop offset="48%" stopColor="#38BDF8" stopOpacity="0.95" />
                <stop offset="72%" stopColor="#00D2D3" stopOpacity="0.92" />
                <stop offset="90%" stopColor="#2F70F2" stopOpacity="0.78" />
                <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0.3" />
              </linearGradient>
              <linearGradient id="stDeskWaveSecondary" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#172554" stopOpacity="0.3" />
                <stop offset="25%" stopColor="#06B6D4" stopOpacity="0.6" />
                <stop offset="55%" stopColor="#60A5FA" stopOpacity="0.58" />
                <stop offset="82%" stopColor="#00D2D3" stopOpacity="0.52" />
                <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0.25" />
              </linearGradient>
              <linearGradient id="stDeskCircuitLeft" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#2563EB" stopOpacity="0.45" />
                <stop offset="55%" stopColor="#38BDF8" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#00D2D3" stopOpacity="0.95" />
              </linearGradient>
              <linearGradient id="stDeskCircuitRight" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#00D2D3" stopOpacity="0.92" />
                <stop offset="55%" stopColor="#38BDF8" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#2563EB" stopOpacity="0.45" />
              </linearGradient>
              <linearGradient id="stDeskSignalPulse" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#38BDF8" stopOpacity="0" />
                <stop offset="50%" stopColor="#E0F2FE" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#00D2D3" stopOpacity="0" />
              </linearGradient>
              <filter id="stDeskGlow" x="-30%" y="-80%" width="160%" height="260%">
                <feGaussianBlur stdDeviation="1.4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Layer 1: Subtle architectural micro-tick scale */}
            <g stroke="#38BDF8" strokeOpacity="0.12" strokeWidth="0.75">
              <line x1="120" y1="0" x2="120" y2="26" />
              <line x1="360" y1="0" x2="360" y2="26" />
              <line x1="600" y1="0" x2="600" y2="26" />
              <line x1="840" y1="0" x2="840" y2="26" />
              <line x1="1080" y1="0" x2="1080" y2="26" />
              <line x1="1320" y1="0" x2="1320" y2="26" />
            </g>

            {/* Layer 2: Wave Network Technology — interlocking harmonic data waves & mesh links */}
            <path
              d="M0 17 C 130 4, 240 23, 390 13 C 540 3, 660 22, 810 12 C 960 2, 1100 22, 1260 12 C 1340 7, 1395 9, 1440 13"
              stroke="url(#stDeskWavePrimary)"
              strokeWidth="1.25"
              strokeLinecap="round"
            />
            <path
              d="M0 9 C 165 22, 290 5, 455 17 C 610 25, 745 5, 910 16 C 1065 25, 1205 6, 1345 16 C 1385 19, 1418 17, 1440 15"
              stroke="url(#stDeskWaveSecondary)"
              strokeWidth="0.85"
              strokeLinecap="round"
            />
            {/* Subtle animated luminous data stream along primary wave */}
            <path
              d="M0 17 C 130 4, 240 23, 390 13 C 540 3, 660 22, 810 12 C 960 2, 1100 22, 1260 12 C 1340 7, 1395 9, 1440 13"
              stroke="url(#stDeskSignalPulse)"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeDasharray="68 420"
              className="tech-strip-signal-wave"
            />

            {/* Delicate network mesh chords linking wave crests & circuit nodes */}
            <g stroke="#60A5FA" strokeOpacity="0.28" strokeWidth="0.7">
              <line x1="212" y1="16" x2="294" y2="7" />
              <line x1="294" y1="7" x2="390" y2="13" />
              <line x1="564" y1="12" x2="646" y2="19" />
              <line x1="646" y1="19" x2="720" y2="8" />
              <line x1="720" y1="8" x2="810" y2="12" />
              <line x1="992" y1="11" x2="1072" y2="19" />
              <line x1="1072" y1="19" x2="1158" y2="8" />
            </g>

            {/* Layer 3: Digital Circuit Modern — precision 45° chamfered PCB traces & dual bus rails */}
            {/* Left circuit cluster */}
            <path
              d="M18 19 H 104 L 114 9 H 204 L 212 16 H 264"
              stroke="url(#stDeskCircuitLeft)"
              strokeWidth="1.15"
              strokeLinejoin="miter"
            />
            <path
              d="M54 22 H 128 L 136 14 H 184"
              stroke="#2563EB"
              strokeOpacity="0.7"
              strokeWidth="0.85"
            />
            <path
              d="M276 7 H 348 L 356 15 H 426"
              stroke="#38BDF8"
              strokeOpacity="0.72"
              strokeWidth="1"
            />

            {/* Center circuit bus (signature IT focal geometry) */}
            <path
              d="M524 19 H 592 L 601 10 H 684 L 693 18 H 756 L 765 9 H 852 L 860 17 H 916"
              stroke="url(#stDeskCircuitLeft)"
              strokeWidth="1.2"
              strokeLinejoin="miter"
            />
            <path
              d="M610 6 H 676 L 682 12"
              stroke="#00D2D3"
              strokeOpacity="0.62"
              strokeWidth="0.85"
            />
            <path
              d="M774 21 H 844 L 850 15"
              stroke="#60A5FA"
              strokeOpacity="0.58"
              strokeWidth="0.85"
            />
            {/* Subtle flowing current highlight on center circuit bus */}
            <path
              d="M524 19 H 592 L 601 10 H 684 L 693 18 H 756 L 765 9 H 852 L 860 17 H 916"
              stroke="#E0F2FE"
              strokeOpacity="0.88"
              strokeWidth="1.3"
              strokeLinecap="round"
              strokeDasharray="34 380"
              className="tech-strip-signal-circuit"
            />

            {/* Right circuit cluster */}
            <path
              d="M992 11 H 1064 L 1072 19 H 1148 L 1158 8 H 1244 L 1252 16 H 1336"
              stroke="url(#stDeskCircuitRight)"
              strokeWidth="1.15"
              strokeLinejoin="miter"
            />
            <path
              d="M1268 21 H 1358 L 1366 13 H 1422"
              stroke="#2563EB"
              strokeOpacity="0.72"
              strokeWidth="0.9"
            />

            {/* Layer 4: Precision Circuit Pads & Glowing Network Nodes */}
            {/* Hollow PCB terminal rings */}
            <g fill="#0B1433" stroke="#38BDF8" strokeWidth="1.1">
              <circle cx="104" cy="19" r="2.2" />
              <circle cx="264" cy="16" r="2.1" />
              <circle cx="524" cy="19" r="2.2" />
              <circle cx="916" cy="17" r="2.2" />
              <circle cx="1158" cy="8" r="2.2" />
              <circle cx="1336" cy="16" r="2.1" />
            </g>

            {/* Illuminated primary network-circuit intersection nodes */}
            <g filter="url(#stDeskGlow)">
              <circle cx="212" cy="16" r="2.3" fill="#38BDF8" className="tech-strip-node-a" />
              <circle cx="212" cy="16" r="1.0" fill="#E0F2FE" />

              <circle cx="390" cy="13" r="2.1" fill="#60A5FA" className="tech-strip-node-b" />
              <circle cx="390" cy="13" r="0.9" fill="#E0F2FE" />

              <circle cx="601" cy="10" r="2.5" fill="#00D2D3" className="tech-strip-node-c" />
              <circle cx="601" cy="10" r="1.1" fill="#FFFFFF" />

              <circle cx="720" cy="8" r="2.0" fill="#38BDF8" className="tech-strip-node-a" />
              <circle cx="720" cy="8" r="0.9" fill="#E0F2FE" />

              <circle cx="765" cy="9" r="2.5" fill="#00D2D3" className="tech-strip-node-b" />
              <circle cx="765" cy="9" r="1.1" fill="#FFFFFF" />

              <circle cx="852" cy="9" r="2.0" fill="#38BDF8" className="tech-strip-node-c" />
              <circle cx="852" cy="9" r="0.9" fill="#E0F2FE" />

              <circle cx="1072" cy="19" r="2.3" fill="#06B6D4" className="tech-strip-node-a" />
              <circle cx="1072" cy="19" r="1.0" fill="#E0F2FE" />

              <circle cx="1244" cy="8" r="2.2" fill="#38BDF8" className="tech-strip-node-b" />
              <circle cx="1244" cy="8" r="1.0" fill="#E0F2FE" />
            </g>

            {/* Secondary static micro-nodes for precision balance */}
            <g fill="#BAE6FD" fillOpacity="0.85">
              <circle cx="18" cy="19" r="1.3" />
              <circle cx="184" cy="14" r="1.3" />
              <circle cx="294" cy="7" r="1.5" />
              <circle cx="426" cy="15" r="1.4" />
              <circle cx="646" cy="19" r="1.4" />
              <circle cx="992" cy="11" r="1.5" />
              <circle cx="1422" cy="13" r="1.3" />
            </g>
          </svg>
        </div>

        {/* ================================================================
            TABLET COMPOSITION (sm–lg): Balanced density, clean network + circuit
           ================================================================ */}
        <div
          data-testid="tech-strip-tablet"
          className="hidden sm:block lg:hidden relative w-full max-w-[1024px] mx-auto h-full tech-strip-edge-mask"
        >
          <svg
            viewBox="0 0 960 22"
            preserveAspectRatio="xMidYMid slice"
            className="w-full h-full block"
            fill="none"
          >
            <defs>
              <linearGradient id="stTabWave" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.4" />
                <stop offset="28%" stopColor="#38BDF8" stopOpacity="0.9" />
                <stop offset="62%" stopColor="#00D2D3" stopOpacity="0.92" />
                <stop offset="100%" stopColor="#2563EB" stopOpacity="0.4" />
              </linearGradient>
              <linearGradient id="stTabCircuit" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#2563EB" stopOpacity="0.55" />
                <stop offset="50%" stopColor="#00D2D3" stopOpacity="0.92" />
                <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.55" />
              </linearGradient>
              <filter id="stTabGlow" x="-30%" y="-80%" width="160%" height="260%">
                <feGaussianBlur stdDeviation="1.2" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Smooth dual digital network wave */}
            <path
              d="M0 15 C 120 4, 240 20, 380 11 C 520 2, 660 19, 800 10 C 865 6, 918 8, 960 12"
              stroke="url(#stTabWave)"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
            <path
              d="M0 8 C 160 19, 320 5, 490 14 C 655 21, 805 5, 960 14"
              stroke="#60A5FA"
              strokeOpacity="0.42"
              strokeWidth="0.8"
            />
            <path
              d="M0 15 C 120 4, 240 20, 380 11 C 520 2, 660 19, 800 10 C 865 6, 918 8, 960 12"
              stroke="#E0F2FE"
              strokeOpacity="0.85"
              strokeWidth="1.25"
              strokeLinecap="round"
              strokeDasharray="46 320"
              className="tech-strip-signal-wave"
            />

            {/* Simplified precision PCB traces */}
            <path
              d="M28 16 H 136 L 144 8 H 236 L 244 15 H 302"
              stroke="url(#stTabCircuit)"
              strokeWidth="1.05"
            />
            <path
              d="M356 16 H 434 L 442 8 H 526 L 534 15 H 608"
              stroke="url(#stTabCircuit)"
              strokeWidth="1.1"
            />
            <path
              d="M664 15 H 742 L 750 7 H 844 L 852 14 H 932"
              stroke="url(#stTabCircuit)"
              strokeWidth="1.05"
            />

            {/* Terminal rings */}
            <g fill="#0B1433" stroke="#38BDF8" strokeWidth="1">
              <circle cx="136" cy="16" r="2" />
              <circle cx="356" cy="16" r="2" />
              <circle cx="608" cy="15" r="2" />
              <circle cx="844" cy="7" r="2" />
            </g>

            {/* Luminous intersection nodes */}
            <g filter="url(#stTabGlow)">
              <circle cx="236" cy="8" r="2.1" fill="#38BDF8" className="tech-strip-node-a" />
              <circle cx="236" cy="8" r="0.9" fill="#E0F2FE" />

              <circle cx="442" cy="8" r="2.3" fill="#00D2D3" className="tech-strip-node-b" />
              <circle cx="442" cy="8" r="1.0" fill="#FFFFFF" />

              <circle cx="526" cy="8" r="2.1" fill="#38BDF8" className="tech-strip-node-c" />
              <circle cx="526" cy="8" r="0.9" fill="#E0F2FE" />

              <circle cx="750" cy="7" r="2.1" fill="#06B6D4" className="tech-strip-node-a" />
              <circle cx="750" cy="7" r="0.9" fill="#E0F2FE" />
            </g>
          </svg>
        </div>

        {/* ================================================================
            MOBILE COMPOSITION (<sm): Ultra-clean, compact 16px, zero overflow
           ================================================================ */}
        <div
          data-testid="tech-strip-mobile"
          className="block sm:hidden relative w-full h-full overflow-hidden"
        >
          <svg
            viewBox="0 0 430 16"
            preserveAspectRatio="xMidYMid slice"
            className="w-full h-full block"
            fill="none"
          >
            <defs>
              <linearGradient id="stMobWave" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#2563EB" stopOpacity="0.45" />
                <stop offset="35%" stopColor="#38BDF8" stopOpacity="0.9" />
                <stop offset="68%" stopColor="#00D2D3" stopOpacity="0.92" />
                <stop offset="100%" stopColor="#2563EB" stopOpacity="0.45" />
              </linearGradient>
              <linearGradient id="stMobCircuit" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#2563EB" stopOpacity="0.55" />
                <stop offset="50%" stopColor="#00D2D3" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.55" />
              </linearGradient>
            </defs>

            {/* Lightweight flowing network wave */}
            <path
              d="M0 11 C 72 3, 142 14, 215 8 C 288 2, 358 13, 430 6"
              stroke="url(#stMobWave)"
              strokeWidth="1.1"
              strokeLinecap="round"
            />
            <path
              d="M0 11 C 72 3, 142 14, 215 8 C 288 2, 358 13, 430 6"
              stroke="#E0F2FE"
              strokeOpacity="0.82"
              strokeWidth="1.15"
              strokeLinecap="round"
              strokeDasharray="28 190"
              className="tech-strip-signal-wave"
            />

            {/* Minimal precision circuit line */}
            <path
              d="M16 12 H 92 L 98 5 H 164 M 262 11 H 330 L 336 5 H 414"
              stroke="url(#stMobCircuit)"
              strokeWidth="0.95"
            />

            {/* Clean crisp nodes (no heavy SVG filter on mobile for optimal FPS) */}
            <circle cx="98" cy="5" r="1.8" fill="#38BDF8" className="tech-strip-node-a" />
            <circle cx="98" cy="5" r="0.8" fill="#E0F2FE" />

            <circle cx="215" cy="8" r="2.0" fill="#00D2D3" className="tech-strip-node-b" />
            <circle cx="215" cy="8" r="0.9" fill="#FFFFFF" />

            <circle cx="336" cy="5" r="1.8" fill="#38BDF8" className="tech-strip-node-c" />
            <circle cx="336" cy="5" r="0.8" fill="#E0F2FE" />

            <circle cx="164" cy="5" r="1.4" fill="#0B1433" stroke="#38BDF8" strokeWidth="0.9" />
            <circle cx="262" cy="11" r="1.4" fill="#0B1433" stroke="#00D2D3" strokeWidth="0.9" />
          </svg>
        </div>

        {/* Ultra-subtle top glass specular reflection */}
        <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-b from-white/15 to-transparent" />
      </div>

      {/* Bottom cyan-to-navy luminous boundary seam */}
      <div className="h-px w-full bg-gradient-to-r from-[#1D4ED8]/40 via-[#00D2D3]/65 to-[#1D4ED8]/40" />
    </div>
  );
};

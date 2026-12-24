/** Décor ambiant du hero : grille estompée, ailes givrées, traits lumineux et halo flottant. */
export function HeroBackdrop() {
  return (
    <div
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
      aria-hidden="true"
    >
      <svg className="absolute inset-0 h-full w-full" preserveAspectRatio="none">
        <defs>
          <pattern id="atelierGrid" width="46" height="46" patternUnits="userSpaceOnUse">
            <path
              d="M 46 0 L 0 0 0 46"
              fill="none"
              stroke="#E8D5DB"
              strokeWidth="0.8"
            />
          </pattern>
          <radialGradient id="atelierGridFade">
            <stop offset="0%" stopColor="white" stopOpacity="0.9" />
            <stop offset="70%" stopColor="white" stopOpacity="0.35" />
            <stop offset="100%" stopColor="white" stopOpacity="0" />
          </radialGradient>
          <mask id="atelierGridMask">
            <rect width="100%" height="100%" fill="url(#atelierGridFade)" />
          </mask>
        </defs>
        <rect width="100%" height="100%" fill="url(#atelierGrid)" mask="url(#atelierGridMask)" />
      </svg>

      {/* Panneaux givrés en ailes, allégés sur mobile pour préserver la fluidité. */}
      <div
        className="absolute inset-0 hidden bg-[#FDF8F9]/45 backdrop-blur-xl sm:block"
        style={{ clipPath: 'polygon(0% 0%, 0% 100%, 30% 100%)' }}
      />
      <div
        className="absolute inset-0 hidden bg-[#FDF8F9]/45 backdrop-blur-xl sm:block"
        style={{ clipPath: 'polygon(100% 0%, 100% 100%, 70% 100%)' }}
      />

      {/* Arêtes diagonales lumineuses, plus vives au centre puis fondues. */}
      <svg
        className="absolute inset-0 hidden h-full w-full sm:block"
        viewBox="0 0 1440 520"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="wingGlowLeft" x1="0" y1="0" x2="430" y2="480" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F2B705" stopOpacity="0" />
            <stop offset="45%" stopColor="#E7B7C6" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#9F3E60" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="wingGlowRight" x1="1440" y1="0" x2="1010" y2="480" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F2B705" stopOpacity="0" />
            <stop offset="45%" stopColor="#E7B7C6" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#9F3E60" stopOpacity="0" />
          </linearGradient>
        </defs>
        <line x1="0" y1="0" x2="430" y2="480" stroke="url(#wingGlowLeft)" strokeWidth="2" />
        <line x1="1440" y1="0" x2="1010" y2="480" stroke="url(#wingGlowRight)" strokeWidth="2" />
      </svg>

      {/* Halo doux en dérive lente pour donner de la profondeur au centre. */}
      <div className="absolute left-1/2 top-8 h-60 w-60 -translate-x-1/2 animate-blob rounded-full bg-[#E7B7C6]/30 blur-3xl" />
    </div>
  );
}

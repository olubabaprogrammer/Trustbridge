type BridgeIllustrationProps = {
  className?: string;
};

/**
 * Minimal inline suspension bridge (deck, two towers, main cables, hangers).
 * Kept in its own component so it can be swapped for a PNG later.
 */
export function BridgeIllustration({ className }: BridgeIllustrationProps) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 1200 400"
      preserveAspectRatio="none"
      fill="none"
      className={className}
    >
      <g
        stroke="currentColor"
        strokeWidth={7}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {/* Deck */}
        <path d="M0 308H1200" />
        <path d="M0 322H1200" opacity={0.5} />

        {/* Towers */}
        <path d="M400 96V322" />
        <path d="M800 96V322" />
        <path d="M368 128H432" />
        <path d="M768 128H832" />

        {/* Main cables */}
        <path d="M0 176C140 120 280 96 400 96C520 96 560 230 600 246C640 230 680 96 800 96C920 96 1060 120 1200 176" />

        {/* Hangers */}
        <g opacity={0.7}>
          <path d="M100 156V308" />
          <path d="M180 132V308" />
          <path d="M260 114V308" />
          <path d="M340 100V308" />
          <path d="M460 104V308" />
          <path d="M520 150V308" />
          <path d="M570 212V308" />
          <path d="M630 212V308" />
          <path d="M680 150V308" />
          <path d="M740 104V308" />
          <path d="M860 100V308" />
          <path d="M940 114V308" />
          <path d="M1020 132V308" />
          <path d="M1100 156V308" />
        </g>
      </g>
    </svg>
  );
}

export default function BrandMark({ size = 28, inverted = false }: { size?: number; inverted?: boolean }) {
  const fill = inverted ? 'var(--primary-ink)' : 'var(--primary)';
  const stroke = inverted ? 'var(--primary)' : 'var(--primary-ink)';
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill={fill} />
      <g
        transform="translate(6 6) scale(.833)"
        fill="none"
        stroke={stroke}
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
        <path d="M21 3v5h-5" />
      </g>
    </svg>
  );
}
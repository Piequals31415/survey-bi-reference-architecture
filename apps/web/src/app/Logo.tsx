/** Own brand mark: four trust zones around a central gate. */
export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="logo-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#9059ff" />
          <stop offset="1" stopColor="#0061e0" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8" fill="url(#logo-g)" />
      <rect x="6" y="6" width="8" height="8" rx="2.5" fill="#fff" opacity="0.95" />
      <rect x="18" y="6" width="8" height="8" rx="2.5" fill="#fff" opacity="0.7" />
      <rect x="6" y="18" width="8" height="8" rx="2.5" fill="#fff" opacity="0.7" />
      <rect x="18" y="18" width="8" height="8" rx="2.5" fill="#fff" opacity="0.45" />
      <circle cx="16" cy="16" r="3.2" fill="#20123a" stroke="#fff" strokeWidth="1.6" />
    </svg>
  );
}

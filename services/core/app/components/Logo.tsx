import Link from "next/link";

export const PRODUCT_NAME = "Rankloop";

// The mark: three ranked bars inside a loop, on an indigo-to-cyan tile.
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="rl-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4f46e5" />
          <stop offset="1" stopColor="#06b6d4" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8" fill="url(#rl-grad)" />
      <path
        d="M23.5 11.5a9 9 0 1 0 0 9"
        fill="none"
        stroke="#fff"
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity="0.9"
      />
      <path d="M23.5 7.8v3.9h-3.9" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="11" y="16.5" width="2.6" height="4.5" rx="1.1" fill="#fff" />
      <rect x="14.7" y="13.5" width="2.6" height="7.5" rx="1.1" fill="#fff" />
    </svg>
  );
}

export function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link className="brand" href={href} aria-label={`${PRODUCT_NAME} home`}>
      <LogoMark />
      <span>{PRODUCT_NAME}</span>
    </Link>
  );
}

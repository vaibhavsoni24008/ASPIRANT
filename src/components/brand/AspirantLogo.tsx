import Link from "next/link";

interface AspirantLogoProps {
  compact?: boolean;
}

/**
 * Original Aspirant brand mark — desk-lamp arc over an open study page.
 * Intentionally distinct from YouTube branding.
 */
export function AspirantLogo({ compact = false }: AspirantLogoProps) {
  return (
    <Link
      href="/"
      className="inline-flex items-center gap-2.5 rounded-lg text-[var(--text-primary)] transition-opacity hover:opacity-90"
      aria-label="Aspirant home"
    >
      <svg
        width="32"
        height="32"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          x="1"
          y="1"
          width="30"
          height="30"
          rx="9"
          fill="#1F2838"
          stroke="#E9B86B"
          strokeOpacity="0.45"
          strokeWidth="1.5"
        />
        <path
          d="M8.5 21.5C11.2 19.6 13.7 19.6 16 21.5C18.3 19.6 20.8 19.6 23.5 21.5"
          stroke="#F4EFE6"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d="M16 10V17.5"
          stroke="#E9B86B"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <circle cx="16" cy="9.5" r="2.2" fill="#E9B86B" />
      </svg>
      {!compact && (
        <span className="text-lg font-semibold tracking-tight">Aspirant</span>
      )}
    </Link>
  );
}

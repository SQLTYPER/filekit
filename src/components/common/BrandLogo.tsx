import { cn } from "@/utils/cn";

export function BrandLogo({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 64 64"
      fill="none"
      className={cn("h-7 w-7 shrink-0", className)}
    >
      <defs>
        <linearGradient id="fk-logo-bg" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1E2534" />
          <stop offset="100%" stopColor="#12151C" />
        </linearGradient>
        <linearGradient id="fk-logo-accent" x1="16" y1="14" x2="48" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#5EA0FF" />
          <stop offset="100%" stopColor="#9C8EFF" />
        </linearGradient>
      </defs>
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="14"
        fill="url(#fk-logo-bg)"
        stroke="rgba(148,163,184,0.28)"
        strokeWidth="1.5"
      />
      <path
        d="M19 16.5C19 15.1193 20.1193 14 21.5 14H36.8L45 22.2V47.5C45 48.8807 43.8807 50 42.5 50H21.5C20.1193 50 19 48.8807 19 47.5V16.5Z"
        stroke="url(#fk-logo-accent)"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      <path d="M36 14V23H45" stroke="url(#fk-logo-accent)" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M25.5 31.5H38.5M25.5 38H34" stroke="#E2E8F0" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="38.5" cy="38" r="2.2" fill="#9C8EFF" />
    </svg>
  );
}

interface LogoProps {
  className?: string;
  showWordmark?: boolean;
}

export function Logo({ className = "h-7 w-7", showWordmark = true }: LogoProps) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
      >
        <rect
          x="1.5"
          y="1.5"
          width="33"
          height="33"
          rx="9"
          fill="var(--kf-surface)"
          stroke="var(--kf-border)"
          strokeWidth="2"
        />
        <rect x="8.5" y="9" width="4.5" height="18" rx="1.8" fill="var(--kf-text)" />
        <path
          d="M22.5 9L14 17.5L22.5 27H17L11.5 20.5V14.5L17 9H22.5Z"
          fill="var(--kf-accent)"
        />
        <rect x="24" y="22.5" width="4" height="4.5" rx="1.2" fill="var(--kf-accent)" />
      </svg>
      {showWordmark && (
        <span className="text-xl font-semibold tracking-tight text-text">
          Key<span className="text-accent">Flow</span>
        </span>
      )}
    </span>
  );
}

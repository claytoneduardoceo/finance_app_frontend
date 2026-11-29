export function AppMark() {
  return (
    <svg
      viewBox="0 0 48 48"
      aria-hidden="true"
      className="size-9 shrink-0 text-primary"
    >
      <rect x="2" y="2" width="44" height="44" rx="11" fill="currentColor" />
      <path
        d="M10 35h28"
        fill="none"
        stroke="var(--app-primary-foreground)"
        strokeLinecap="round"
        strokeWidth="2"
        opacity=".55"
      />
      <rect
        x="12"
        y="26"
        width="5"
        height="9"
        rx="1.5"
        fill="var(--app-primary-foreground)"
        opacity=".55"
      />
      <rect
        x="21"
        y="20"
        width="5"
        height="15"
        rx="1.5"
        fill="var(--app-primary-foreground)"
        opacity=".75"
      />
      <rect
        x="30"
        y="14"
        width="5"
        height="21"
        rx="1.5"
        fill="var(--app-primary-foreground)"
      />
      <path
        d="m11 24 9-7 6 2 11-10"
        fill="none"
        stroke="var(--app-primary-foreground)"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2.5"
      />
      <circle cx="37" cy="9" r="2" fill="var(--app-primary-foreground)" />
    </svg>
  )
}

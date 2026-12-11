export function WidgetDonut({ percent }: { percent: number | null }) {
  const radius = 15.5
  const circumference = 2 * Math.PI * radius
  const filled = percent === null ? 0 : (percent / 100) * circumference

  return (
    <span
      role="img"
      aria-label={percent === null ? 'Percentual usado indisponível' : `${percent}% do orçamento usado`}
      className="relative grid aspect-square w-full max-w-[4rem] shrink-0 place-items-center text-[var(--widget-accent)]"
    >
      <svg viewBox="0 0 36 36" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
        <circle cx="18" cy="18" r={radius} fill="none" strokeWidth="2.5" className="stroke-muted-foreground/40" />
        <circle
          cx="18"
          cy="18"
          r={radius}
          fill="none"
          strokeWidth="2.5"
          stroke="currentColor"
          strokeDasharray={`${filled} ${circumference}`}
        />
      </svg>
      <span className="text-sm font-bold tabular-nums text-foreground">
        {percent === null ? '—' : `${percent}%`}
      </span>
    </span>
  )
}

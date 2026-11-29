export function AppBrand() {
  return (
    <a
      href="/"
      aria-label="Finances Evolution — início"
      className="fixed left-5 top-5 z-20 flex items-center gap-2.5 text-foreground sm:left-8 sm:top-8"
    >
      <img src="/icon.svg" alt="" aria-hidden="true" className="size-9 shrink-0 rounded-lg" />
      <span className="text-sm font-semibold tracking-tight">Finances Evolution</span>
    </a>
  )
}

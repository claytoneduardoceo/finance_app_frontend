import { AppMark } from '@/components/app-mark'

export function AppBrand() {
  return (
    <a
      href="/"
      aria-label="Finances Evolution — início"
      className="fixed left-5 top-5 z-20 flex items-center gap-2.5 text-foreground sm:left-8 sm:top-8"
    >
      <AppMark />
      <span className="text-sm font-semibold tracking-tight">Finances Evolution</span>
    </a>
  )
}

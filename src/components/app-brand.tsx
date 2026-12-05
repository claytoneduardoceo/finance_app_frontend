import { AppMark } from '@/components/app-mark'

export function AppBrand() {
  return (
    <a
      href="/"
      aria-label="Finances Evolution — início"
      className="absolute left-5 top-5 z-50 flex items-center gap-2.5 text-foreground sm:left-8 sm:top-8 lg:fixed"
    >
      <AppMark />
      <span className="text-sm font-semibold tracking-tight">Finances Evolution</span>
    </a>
  )
}

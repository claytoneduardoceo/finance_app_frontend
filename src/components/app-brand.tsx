import { AppMark } from '@/components/app-mark'
import { ChangelogButton } from '@/features/changelog/components/changelog-button'

export function AppBrand({ userId, collapsedOnDesktop = false }: { userId: string | null; collapsedOnDesktop?: boolean }) {
  return (
    <div
      className={`absolute left-5 top-5 z-50 flex items-center gap-2.5 text-foreground sm:left-8 sm:top-8 lg:fixed lg:top-6 lg:transition-[transform,opacity,visibility] lg:duration-300 lg:ease-in-out ${
        collapsedOnDesktop ? 'lg:invisible lg:-translate-x-full lg:opacity-0' : ''
      }`}
    >
      <a href="/" aria-label="Finances Evolution — início">
        <AppMark />
      </a>
      <div className="flex flex-col items-start">
        <a href="/" className="text-sm font-semibold tracking-tight">Finances Evolution</a>
        <ChangelogButton userId={userId} />
      </div>
    </div>
  )
}

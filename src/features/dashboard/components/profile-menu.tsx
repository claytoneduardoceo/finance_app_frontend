import { useEffect, useRef, useState } from 'react'
import { ArrowDownUp, LogOut, Settings2, Trash2, UserRound } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AccountResetDialog } from '@/features/dashboard/components/account-reset-dialog'
import { DataPortabilityDialog } from '@/features/data-portability/components/data-portability-dialog'
import type { AuthUser } from '@/features/auth/auth-context'

type ProfileMenuProps = {
  user: AuthUser
  onOpenSettings: () => void
  signOut: () => Promise<void>
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Não foi possível encerrar a sessão.'
}

export function ProfileMenu({ user, onOpenSettings, signOut }: ProfileMenuProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [isResetDialogOpen, setIsResetDialogOpen] = useState(false)
  const [isDataPortabilityOpen, setIsDataPortabilityOpen] = useState(false)
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [signOutError, setSignOutError] = useState<string | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!isOpen) {
      return
    }

    function handlePointerDown(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !containerRef.current?.contains(event.target)
      ) {
        setIsOpen(false)
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false)
        triggerRef.current?.focus()
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  async function handleSignOut() {
    setSignOutError(null)
    setIsSigningOut(true)

    try {
      await signOut()
    } catch (error) {
      setSignOutError(getErrorMessage(error))
    } finally {
      setIsSigningOut(false)
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <Button
        ref={triggerRef}
        type="button"
        variant="ghost"
        aria-expanded={isOpen}
        aria-controls="profile-menu"
        aria-label="Abrir menu do perfil"
        title="Perfil"
        size="icon"
        className="rounded-full bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
        onClick={() => {
          setSignOutError(null)
          setIsOpen((open) => !open)
        }}
      >
        <UserRound size={17} aria-hidden="true" />
      </Button>

      {isOpen && (
        <div
          id="profile-menu"
          aria-label="Menu do perfil"
          className="absolute right-0 top-full z-50 mt-2 w-72 max-w-[calc(100vw-2rem)] space-y-2 rounded-lg border border-border bg-card p-2 text-foreground shadow-card"
        >
          <div className="px-3 py-2">
            <p className="truncate text-sm font-medium">
              {user.displayName || 'Perfil'}
            </p>
            {user.email && (
              <p className="truncate text-xs text-muted-foreground">{user.email}</p>
            )}
          </div>

          <div aria-hidden="true" className="h-px bg-border/70" />

          <Button
            type="button"
            variant="ghost"
            className="w-full justify-start"
            onClick={() => {
              setIsOpen(false)
              onOpenSettings()
            }}
          >
            <Settings2 size={16} aria-hidden="true" />
            Configurações
          </Button>
            <Button
              type="button"
              variant="ghost"
              className="w-full justify-start"
              onClick={() => {
                setIsOpen(false)
                setIsDataPortabilityOpen(true)
              }}
            >
              <ArrowDownUp size={16} aria-hidden="true" />
              Importar / exportar dados
            </Button>
          <Button
            type="button"
            variant="ghost"
            className="w-full justify-start text-destructive hover:text-destructive"
            onClick={() => {
              setIsOpen(false)
              setIsResetDialogOpen(true)
            }}
          >
            <Trash2 size={16} aria-hidden="true" />
            Zerar conta
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="w-full justify-start"
            disabled={isSigningOut}
            onClick={() => void handleSignOut()}
          >
            <LogOut size={16} aria-hidden="true" />
            {isSigningOut ? 'Saindo...' : 'Sair'}
          </Button>

          {signOutError && (
            <p role="alert" className="px-3 pb-1 text-xs text-destructive">
              {signOutError}
            </p>
          )}
        </div>
      )}

      <AccountResetDialog
        userId={user.id}
        open={isResetDialogOpen}
        onOpenChange={setIsResetDialogOpen}
      />
      <DataPortabilityDialog
        userId={user.id}
        open={isDataPortabilityOpen}
        onOpenChange={setIsDataPortabilityOpen}
      />
    </div>
  )
}

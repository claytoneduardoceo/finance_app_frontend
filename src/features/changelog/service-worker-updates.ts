import { registerSW } from 'virtual:pwa-register'

type UpdateState = {
  available: boolean
  alreadyActivated: boolean
  error: string | null
}

let state: UpdateState = {
  available: false,
  alreadyActivated: false,
  error: null,
}
const listeners = new Set<() => void>()
let updateServiceWorker: (() => Promise<void>) | null = null
let reloadRequested = false

function setState(next: Partial<UpdateState>) {
  state = { ...state, ...next }
  for (const listener of listeners) listener()
}

export function subscribeToServiceWorkerUpdates(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getServiceWorkerUpdateState() {
  return state
}

export function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    let controller = navigator.serviceWorker.controller
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      const previous = controller
      controller = navigator.serviceWorker.controller
      if (!previous) return
      if (reloadRequested) {
        window.location.reload()
      } else {
        setState({ available: true, alreadyActivated: true })
      }
    })
  }
  updateServiceWorker = registerSW({
    immediate: true,
    onNeedRefresh: () => setState({ available: true, error: null }),
    onNeedReload: () => {
      if (reloadRequested) {
        window.location.reload()
      } else {
        setState({ available: true, alreadyActivated: true })
      }
    },
    onRegisterError: (error) => {
      console.error('Não foi possível registrar o service worker:', error)
      setState({ error: 'Não foi possível preparar a atualização do aplicativo.' })
    },
    onRegisteredSW: (_url, registration) => {
      if (!registration) return
      window.setInterval(() => {
        if (document.visibilityState !== 'visible') return
        void registration.update()
          .then(() => {
            if (state.error === 'Não foi possível verificar a atualização do aplicativo.') {
              setState({ error: null })
            }
          })
          .catch((error: unknown) => {
            console.error('Não foi possível verificar o service worker:', error)
            setState({ error: 'Não foi possível verificar a atualização do aplicativo.' })
          })
      }, 60_000)
    },
  })
}

export async function applyServiceWorkerUpdate() {
  if (state.alreadyActivated || !('serviceWorker' in navigator)) {
    window.location.reload()
    return
  }
  if (!state.available || !updateServiceWorker) {
    throw new Error('A atualização ainda não está pronta. Tente novamente em instantes.')
  }
  reloadRequested = true
  try {
    await updateServiceWorker()
  } catch (error) {
    reloadRequested = false
    throw error
  }
}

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
let registration: ServiceWorkerRegistration | undefined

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
      setState({ available: true, alreadyActivated: true })
    })
  }
  registerSW({
    immediate: true,
    onNeedRefresh: () => setState({ available: true, alreadyActivated: false, error: null }),
    onNeedReload: () => setState({ available: true, alreadyActivated: true }),
    onRegisterError: (error) => {
      console.error('Não foi possível registrar o service worker:', error)
      setState({ error: 'Não foi possível preparar a atualização do aplicativo.' })
    },
    onRegisteredSW: (_url, registeredWorker) => {
      registration = registeredWorker
      if (!registeredWorker) return
      window.setInterval(() => {
        if (document.visibilityState !== 'visible') return
        void registeredWorker.update()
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
  if (!('serviceWorker' in navigator)) {
    window.location.reload()
    return
  }
  const waitingWorker = registration?.waiting
  if (!waitingWorker && state.alreadyActivated) {
    window.location.reload()
    return
  }
  if (!state.available || !waitingWorker) {
    throw new Error('A atualização ainda não está pronta. Tente novamente em instantes.')
  }
  const worker = waitingWorker

  await new Promise<void>((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      finish(new Error('A atualização não foi ativada. Tente novamente ou feche todas as abas do aplicativo e abra-o novamente.'))
    }, 15_000)

    function finish(error?: Error) {
      window.clearTimeout(timeout)
      navigator.serviceWorker.removeEventListener('controllerchange', checkActivation)
      worker.removeEventListener('statechange', checkActivation)
      if (error) reject(error)
      else resolve()
    }

    function checkActivation() {
      if (
        worker.state === 'activated' &&
        (!navigator.serviceWorker.controller ||
          navigator.serviceWorker.controller === worker)
      ) {
        finish()
      } else if (worker.state === 'redundant') {
        finish(new Error('A atualização foi substituída. Tente novamente.'))
      }
    }

    navigator.serviceWorker.addEventListener('controllerchange', checkActivation)
    worker.addEventListener('statechange', checkActivation)
    try {
      worker.postMessage({ type: 'SKIP_WAITING' })
    } catch (error) {
      finish(error instanceof Error ? error : new Error('Não foi possível solicitar a atualização.'))
      return
    }
    checkActivation()
  })
  window.location.reload()
}

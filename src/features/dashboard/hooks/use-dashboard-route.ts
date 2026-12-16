import { useCallback, useEffect, useRef, useState } from 'react'
import type { DashboardView } from '@/features/dashboard/components/dashboard-navigation'
import type { TransactionKind } from '@/features/transactions/transaction-types'

type DashboardRoute = {
  activeView: DashboardView
  transactionKind: TransactionKind
  commitmentSearch: string
  commitmentMonth: string
}

const dashboardViews: readonly DashboardView[] = [
  'overview',
  'commitments',
  'cash-flow',
  'spending-plan',
  'transactions',
  'invoices',
  'statement',
  'benefits',
  'automation-review',
  'automation-logs',
]

const transactionKinds: readonly TransactionKind[] = [
  'one_off',
  'bill',
  'income',
  'subscription',
  'debt',
  'installment',
  'transfer',
]

function isDashboardView(value: string | null): value is DashboardView {
  return value !== null && dashboardViews.some((view) => view === value)
}

function isTransactionKind(value: string | null): value is TransactionKind {
  return value !== null && transactionKinds.some((kind) => kind === value)
}

function isMonthStart(value: string | null): value is string {
  return value !== null && /^\d{4}-(0[1-9]|1[0-2])-01$/.test(value)
}

function readDashboardRoute(): DashboardRoute {
  if (typeof window === 'undefined') {
    return {
      activeView: 'overview',
      transactionKind: 'one_off',
      commitmentSearch: '',
      commitmentMonth: '',
    }
  }

  const params = new URLSearchParams(window.location.search)
  const requestedView = params.get('view')
  const activeView = isDashboardView(requestedView)
    ? requestedView
    : 'overview'
  const requestedKind = params.get('kind')
  const requestedCommitmentMonth = params.get('commitmentMonth')

  return {
    activeView,
    transactionKind:
      activeView === 'transactions' && isTransactionKind(requestedKind)
        ? requestedKind
        : 'one_off',
    commitmentSearch:
      activeView === 'commitments'
        ? params.get('commitmentSearch') ?? ''
        : '',
    commitmentMonth:
      activeView === 'commitments' && isMonthStart(requestedCommitmentMonth)
        ? requestedCommitmentMonth
        : '',
  }
}

function pushDashboardRoute(route: DashboardRoute) {
  const url = new URL(window.location.href)

  if (route.activeView === 'overview') {
    url.searchParams.delete('view')
  } else {
    url.searchParams.set('view', route.activeView)
  }

  if (route.activeView === 'transactions') {
    url.searchParams.set('kind', route.transactionKind)
  } else {
    url.searchParams.delete('kind')
  }

  if (route.activeView === 'commitments' && route.commitmentSearch) {
    url.searchParams.set('commitmentSearch', route.commitmentSearch)
  } else {
    url.searchParams.delete('commitmentSearch')
  }

  if (route.activeView === 'commitments' && route.commitmentMonth) {
    url.searchParams.set('commitmentMonth', route.commitmentMonth)
  } else {
    url.searchParams.delete('commitmentMonth')
  }

  const nextUrl = `${url.pathname}${url.search}${url.hash}`
  const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`
  if (nextUrl !== currentUrl) {
    window.history.pushState(window.history.state, '', nextUrl)
  }
}

export function useDashboardRoute() {
  const [route, setRoute] = useState(readDashboardRoute)
  const routeRef = useRef(route)

  const syncRouteFromLocation = useCallback(() => {
    const nextRoute = readDashboardRoute()
    routeRef.current = nextRoute
    setRoute((currentRoute) =>
      currentRoute.activeView === nextRoute.activeView &&
      currentRoute.transactionKind === nextRoute.transactionKind &&
      currentRoute.commitmentSearch === nextRoute.commitmentSearch &&
      currentRoute.commitmentMonth === nextRoute.commitmentMonth
        ? currentRoute
        : nextRoute,
    )
  }, [])

  const navigate = useCallback(
    (
      activeView: DashboardView,
      transactionKind?: TransactionKind,
      commitmentSearch = '',
      commitmentMonth = '',
    ) => {
      const currentRoute = routeRef.current
      const nextRoute: DashboardRoute = {
        activeView,
        transactionKind:
          activeView === 'transactions'
            ? transactionKind ?? currentRoute.transactionKind
            : currentRoute.transactionKind,
        commitmentSearch:
          activeView === 'commitments' ? commitmentSearch : '',
        commitmentMonth:
          activeView === 'commitments' && isMonthStart(commitmentMonth)
            ? commitmentMonth
            : '',
      }

      if (
        nextRoute.activeView === currentRoute.activeView &&
        nextRoute.transactionKind === currentRoute.transactionKind &&
        nextRoute.commitmentSearch === currentRoute.commitmentSearch &&
        nextRoute.commitmentMonth === currentRoute.commitmentMonth
      ) {
        return
      }

      routeRef.current = nextRoute
      setRoute(nextRoute)
      pushDashboardRoute(nextRoute)
    },
    [],
  )

  useEffect(() => {
    if (typeof window === 'undefined') return

    syncRouteFromLocation()
    window.addEventListener('popstate', syncRouteFromLocation)
    window.addEventListener('pageshow', syncRouteFromLocation)
    return () => {
      window.removeEventListener('popstate', syncRouteFromLocation)
      window.removeEventListener('pageshow', syncRouteFromLocation)
    }
  }, [syncRouteFromLocation])

  return { ...route, navigate }
}

import {
  type KeyboardEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { Button } from '@/components/ui/button'
import { SearchInput } from '@/components/ui/search-input'

export type DashboardSearchItem = {
  id: string
  label: string
  group: string
  keywords: string
  onSelect: () => void
}

type DashboardSearchProps = {
  items: DashboardSearchItem[]
}

function normalizeSearchText(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

export function DashboardSearch({ items }: DashboardSearchProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const [isOpen, setIsOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const normalizedQuery = normalizeSearchText(query)
  const hasQuery = normalizedQuery.length > 0
  const results = useMemo(() => {
    const queryTokens = normalizedQuery.split(/\s+/).filter(Boolean)

    return items
      .filter((item) => {
        const searchableText = normalizeSearchText(
          `${item.label} ${item.group} ${item.keywords}`,
        )
        return queryTokens.every((token) => searchableText.includes(token))
      })
      .slice(0, 8)
  }, [items, normalizedQuery])
  const showResults = isOpen && hasQuery
  const activeItem = showResults ? results[activeIndex] : undefined

  useEffect(() => {
    if (!isOpen) return

    function handlePointerDown(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !containerRef.current?.contains(event.target)
      ) {
        setIsOpen(false)
        setActiveIndex(-1)
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [isOpen])

  function chooseItem(item: DashboardSearchItem) {
    setQuery('')
    setIsOpen(false)
    setActiveIndex(-1)
    item.onSelect()
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (!hasQuery) return
      setIsOpen(true)
      setActiveIndex((current) =>
        results.length === 0 ? -1 : (current + 1) % results.length,
      )
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      if (!hasQuery) return
      setIsOpen(true)
      setActiveIndex((current) =>
        results.length === 0
          ? -1
          : current <= 0
            ? results.length - 1
            : current - 1,
      )
    } else if (event.key === 'Enter' && showResults) {
      const item = activeItem ?? (results.length === 1 ? results[0] : undefined)
      if (item) {
        event.preventDefault()
        chooseItem(item)
      }
    } else if (event.key === 'Escape') {
      setIsOpen(false)
      setActiveIndex(-1)
    }
  }

  return (
    <div ref={containerRef} className="relative min-w-0 flex-1">
      <SearchInput
        id="dashboard-global-search"
        role="combobox"
        aria-label="Buscar telas e configurações"
        aria-autocomplete="list"
        aria-controls={showResults ? 'dashboard-search-results' : undefined}
        aria-expanded={showResults}
        aria-activedescendant={activeItem
          ? `dashboard-search-option-${activeItem.id}`
          : undefined}
        placeholder="Buscar telas e configurações"
        className="w-full"
        value={query}
        onValueChange={(nextQuery) => {
          setQuery(nextQuery)
          setActiveIndex(-1)
          setIsOpen(nextQuery.trim().length > 0)
        }}
        onFocus={() => setIsOpen(hasQuery)}
        onKeyDown={handleKeyDown}
      />

      {showResults && (
        <div
          id="dashboard-search-results"
          role="listbox"
          aria-label="Resultados da busca"
          className="absolute left-0 top-full z-50 mt-2 max-h-[min(60vh,24rem)] w-[min(26rem,calc(100vw-2rem))] overflow-y-auto rounded-lg border border-border bg-card p-1 text-foreground shadow-card"
        >
          {results.length === 0 ? (
            <p
              role="status"
              className="px-3 py-4 text-sm text-muted-foreground"
            >
              Nenhuma tela ou configuração encontrada.
            </p>
          ) : (
            results.map((item, index) => (
              <Button
                key={item.id}
                id={`dashboard-search-option-${item.id}`}
                type="button"
                role="option"
                aria-selected={index === activeIndex}
                variant="ghost"
                className={`h-auto min-h-11 w-full justify-start rounded-md px-3 py-2 text-left ${
                  index === activeIndex
                    ? 'bg-primary/10 text-primary hover:bg-primary/10'
                    : ''
                }`}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => chooseItem(item)}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">
                    {item.label}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {item.group}
                  </span>
                </span>
              </Button>
            ))
          )}
        </div>
      )}
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'
import {
  getListAddPlacement,
  type ListAddPlacement,
} from '@/components/ui/list-add-placement'

export function useListAddPlacement<ContentElement extends HTMLElement = HTMLUListElement>(
  itemCount: number,
  enabled: boolean,
  layoutKey: string,
) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<ContentElement>(null)
  const [placement, setPlacement] = useState<ListAddPlacement>('inline')

  useEffect(() => {
    if (!enabled) {
      return
    }

    const viewport = viewportRef.current
    if (!viewport) {
      return
    }

    function updatePlacement() {
      const currentViewport = viewportRef.current
      if (!currentViewport) {
        return
      }

      const contentHeight =
        contentRef.current?.getBoundingClientRect().height ?? 0
      const styles = window.getComputedStyle(currentViewport)
      const verticalPadding =
        Number.parseFloat(styles.paddingTop) +
        Number.parseFloat(styles.paddingBottom)
      const availableHeight = currentViewport.clientHeight - verticalPadding
      const nextPlacement = getListAddPlacement(
        itemCount,
        contentHeight,
        availableHeight,
      )

      setPlacement((currentPlacement) =>
        currentPlacement === nextPlacement ? currentPlacement : nextPlacement,
      )
    }

    const animationFrame = window.requestAnimationFrame(updatePlacement)
    const resizeObserver =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(updatePlacement)

    resizeObserver?.observe(viewport)
    if (contentRef.current) {
      resizeObserver?.observe(contentRef.current)
    }
    window.addEventListener('resize', updatePlacement)

    return () => {
      window.cancelAnimationFrame(animationFrame)
      resizeObserver?.disconnect()
      window.removeEventListener('resize', updatePlacement)
    }
  }, [enabled, itemCount, layoutKey])

  const currentPlacement =
    itemCount === 0
      ? 'empty'
      : placement === 'empty'
        ? 'inline'
        : placement

  return {
    viewportRef,
    contentRef,
    showInlineAction: currentPlacement === 'inline',
    showToolbarAction: currentPlacement === 'toolbar',
  }
}

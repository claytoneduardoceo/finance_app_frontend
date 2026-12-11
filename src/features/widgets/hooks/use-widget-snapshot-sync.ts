import { useEffect, useRef, useState } from 'react'
import { saveWidgetSnapshot } from '@/features/widgets/widget-service'
import type { WidgetSnapshot } from '@/features/widgets/widget-types'

// Saves the snapshot read by the phone whenever what the page computes changes.
export function useWidgetSnapshotSync(userId: string, snapshot: WidgetSnapshot | null) {
  const savedRef = useRef<string | null>(null)
  const [isError, setIsError] = useState(false)
  const serialized = snapshot ? JSON.stringify(snapshot) : null

  useEffect(() => {
    if (!serialized || serialized === savedRef.current) return
    const timer = window.setTimeout(() => {
      saveWidgetSnapshot(userId, JSON.parse(serialized) as WidgetSnapshot)
        .then(() => {
          savedRef.current = serialized
          setIsError(false)
        })
        .catch(() => {
          savedRef.current = null
          setIsError(true)
        })
    }, 1500)
    return () => window.clearTimeout(timer)
  }, [userId, serialized])
  return isError
}

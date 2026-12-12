import type { ComponentChildren } from 'preact'
import { useEffect } from 'preact/hooks'

/** Bottom sheet over a scrim. Used for how-to, pause, confirmations. */
export function Sheet({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean
  title: string
  onClose?: () => void
  children: ComponentChildren
}) {
  useEffect(() => {
    if (!open || !onClose) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div class="sheet-scrim" onClick={(e) => e.target === e.currentTarget && onClose?.()}>
      <div class="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <h2 class="sheet-title">{title}</h2>
        {children}
      </div>
    </div>
  )
}

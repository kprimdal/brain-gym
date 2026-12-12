import type { ComponentChild } from 'preact'
import { BackspaceIcon } from './icons'

export interface PadKey {
  /** Value passed to onPress. */
  key: string
  label?: ComponentChild
  /** Small text in the corner, e.g. remaining count. */
  badge?: string | number
  disabled?: boolean
  tone?: 'normal' | 'muted' | 'accent'
  ariaLabel?: string
}

export interface NumberPadProps {
  keys: PadKey[]
  columns: number
  onPress: (key: string) => void
  /** Extra class on the wrapper. */
  class?: string
  disabled?: boolean
}

/**
 * Generic keypad. Fires on pointerdown for speed (with click fallback for
 * keyboards and assistive tech), so fast drills feel immediate.
 */
export function NumberPad({ keys, columns, onPress, class: cls, disabled }: NumberPadProps) {
  return (
    <div class={['pad', cls].filter(Boolean).join(' ')} style={{ gridTemplateColumns: `repeat(${columns}, 1fr)` }}>
      {keys.map((k) => (
        <button
          key={k.key}
          type="button"
          class={`pad-key pad-${k.tone ?? 'normal'}`}
          disabled={disabled || k.disabled}
          aria-label={k.ariaLabel}
          data-key={k.key}
          onPointerDown={(e) => {
            if (e.pointerType === 'mouse' && e.button !== 0) return
            e.preventDefault()
            onPress(k.key)
          }}
          onClick={(e) => {
            // pointerdown already handled real taps; detail === 0 means keyboard/AT activation.
            if (e.detail === 0) onPress(k.key)
          }}
        >
          <span class="pad-label">{k.label ?? k.key}</span>
          {k.badge !== undefined && <span class="pad-badge">{k.badge}</span>}
        </button>
      ))}
    </div>
  )
}

/** Phone-style 0-9 layout with backspace and enter: 1 2 3 / 4 5 6 / 7 8 9 / ⌫ 0 ↵. */
export function phoneKeys(opts: { enter?: boolean; enterLabel?: ComponentChild } = {}): PadKey[] {
  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => ({ key: d }))
  return [
    ...digits,
    { key: 'back', label: <BackspaceIcon />, tone: 'muted', ariaLabel: 'Delete' },
    { key: '0' },
    opts.enter
      ? { key: 'enter', label: opts.enterLabel ?? 'OK', tone: 'accent', ariaLabel: 'Enter' }
      : { key: 'blank', label: '', disabled: true, tone: 'muted' },
  ]
}

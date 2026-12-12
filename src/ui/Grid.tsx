import type { ComponentChild, CSSProperties } from 'preact'

export interface SquareGridProps {
  /** Cells per side. */
  size: number
  renderCell: (index: number) => ComponentChild
  class?: string
  style?: CSSProperties
  /** Accessible name for the grid. */
  label?: string
}

/**
 * An n x n square grid that fills the largest square that fits its container
 * (width AND height), using container query units. Put it inside an element
 * that has a definite size, e.g. a flex child with `flex: 1; min-height: 0`.
 * renderCell must return one element per cell.
 */
export function SquareGrid({ size, renderCell, class: cls, style, label }: SquareGridProps) {
  const cells: ComponentChild[] = []
  for (let i = 0; i < size * size; i++) cells.push(renderCell(i))
  return (
    <div class="sqgrid-fit">
      <div
        class={['sqgrid', cls].filter(Boolean).join(' ')}
        role="grid"
        aria-label={label}
        style={{ gridTemplateColumns: `repeat(${size}, 1fr)`, gridTemplateRows: `repeat(${size}, 1fr)`, ...style }}
      >
        {cells}
      </div>
    </div>
  )
}

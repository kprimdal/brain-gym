import type { HowToFigure } from '../../lib/types'
import { extent, orient, type XY } from './generator'
import { PieceShape } from './Snug'

/** A short arrow pointing right, centred on x,y. */
function ArrowRight({ x, y, w = 24 }: { x: number; y: number; w?: number }) {
  return <path class="hf-line-soft" d={`M${x - w / 2} ${y}H${x + w / 2}M${x + w / 2 - 6} ${y - 5}L${x + w / 2} ${y}L${x + w / 2 - 6} ${y + 5}`} />
}

/** A piece drawn exactly as in the game, `k` px per cell, top-left at x,y. */
function Piece({ cells, i, x, y, k }: { cells: XY[]; i: number; x: number; y: number; k: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <PieceShape cells={cells} i={i} />
    </g>
  )
}

// A 4 by 4 board cut into four pieces (cells relative to each piece's top-left).
const PIECES: { cells: XY[]; at: XY }[] = [
  { cells: [[0, 0], [1, 0], [2, 0], [0, 1]], at: [0, 0] },
  { cells: [[1, 0], [0, 1], [1, 1]], at: [2, 0] },
  { cells: [[1, 0], [0, 1], [1, 1], [2, 1]], at: [0, 1] },
  { cells: [[3, 0], [0, 1], [1, 1], [2, 1], [3, 1]], at: [0, 2] },
]

function Fill() {
  const slot = 52
  const gap = 6
  const tx = 18
  const ty = 8
  const k = 10
  const bk = 24
  const bx = 196
  const by = 14
  return (
    <svg class="hf" viewBox="0 0 320 124" role="img" aria-label="Four pieces in the tray, and the same four pieces filling a 4 by 4 board with no gap">
      {PIECES.map((p, i) => {
        const sx = tx + (i % 2) * (slot + gap)
        const sy = ty + Math.floor(i / 2) * (slot + gap)
        const { w, h } = extent(p.cells)
        return (
          <g key={i}>
            <rect class="hf-cell" x={sx} y={sy} width={slot} height={slot} rx={6} />
            <Piece cells={p.cells} i={i} x={sx + (slot - w * k) / 2} y={sy + (slot - h * k) / 2} k={k} />
          </g>
        )
      })}
      <ArrowRight x={160} y={62} w={30} />
      <g transform={`translate(${bx} ${by}) scale(${bk})`}>
        <rect class="sn-bed" x={0} y={0} width={4} height={4} rx={0.2} />
        {PIECES.map((p, i) => (
          <PieceShape key={i} cells={p.cells} i={i} ox={p.at[0]} oy={p.at[1]} />
        ))}
      </g>
    </svg>
  )
}

const L: XY[] = [
  [0, 0],
  [0, 1],
  [0, 2],
  [1, 2],
]

function TurnAndFlip() {
  const k = 16
  const turned = orient(L, 1)
  const flipped = orient(L, 4)
  const mid = 50
  const top = (cells: XY[]) => mid - (extent(cells).h * k) / 2
  return (
    <svg class="hf" viewBox="0 0 320 96" role="img" aria-label="An L piece turned a quarter clockwise, and the same L piece flipped into its mirror image">
      <Piece cells={L} i={0} x={14} y={top(L)} k={k} />
      <text class="hf-text-soft" x={82} y={mid - 16} font-size={12}>
        Turn
      </text>
      <ArrowRight x={82} y={mid} w={40} />
      <Piece cells={turned} i={0} x={112} y={top(turned)} k={k} />
      <line class="hf-line-soft" x1={176} y1={14} x2={176} y2={86} />
      <Piece cells={L} i={0} x={192} y={top(L)} k={k} />
      <text class="hf-text-soft" x={250} y={mid - 16} font-size={12}>
        Flip
      </text>
      <ArrowRight x={250} y={mid} w={36} />
      <Piece cells={flipped} i={0} x={278} y={top(flipped)} k={k} />
    </svg>
  )
}

export const figures: HowToFigure[] = [
  { Figure: Fill, caption: 'Every piece from the tray goes on the board, and together they fill it exactly.' },
  { Figure: TurnAndFlip, caption: 'Tap a piece to turn it a quarter. Hold it to flip it over.' },
]

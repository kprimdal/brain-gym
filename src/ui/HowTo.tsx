import type { HowToFigure } from '../lib/types'
import { Button } from './Button'
import { Sheet } from './Sheet'

/** Renders a game's plain-text howTo: blank lines separate paragraphs. */
export function HowToText({ text }: { text: string }) {
  return (
    <div class="howto">
      {text
        .trim()
        .split(/\n\s*\n/)
        .map((p, i) => (
          <p key={i}>{p.replace(/\s*\n\s*/g, ' ')}</p>
        ))}
    </div>
  )
}

/** The pictures of a how-to: each a small worked example with its caption. */
export function HowToFigures({ figures }: { figures?: HowToFigure[] }) {
  if (!figures?.length) return null
  return (
    <div class="howto-figs">
      {figures.map(({ Figure, caption }, i) => (
        <figure class="howto-fig" key={i}>
          <div class="howto-fig-art">
            <Figure />
          </div>
          <figcaption>{caption}</figcaption>
        </figure>
      ))}
    </div>
  )
}

export function HowToSheet({
  open,
  title,
  text,
  figures,
  onClose,
}: {
  open: boolean
  title: string
  text: string
  figures?: HowToFigure[]
  onClose: () => void
}) {
  return (
    <Sheet open={open} title={`How to play ${title}`} onClose={onClose}>
      <HowToFigures figures={figures} />
      <HowToText text={text} />
      <Button variant="primary" block onClick={onClose}>
        Got it
      </Button>
    </Sheet>
  )
}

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

export function HowToSheet({ open, title, text, onClose }: { open: boolean; title: string; text: string; onClose: () => void }) {
  return (
    <Sheet open={open} title={`How to play ${title}`} onClose={onClose}>
      <HowToText text={text} />
      <Button variant="primary" block onClick={onClose}>
        Got it
      </Button>
    </Sheet>
  )
}

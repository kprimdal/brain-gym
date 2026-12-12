import { useEffect, useState } from 'preact/hooks'

/**
 * Hash routing, so the app works from any subpath with no server rewrites.
 *
 *   #/              Today
 *   #/games         Free play
 *   #/stats         Stats
 *   #/play/daily/<slot>                    Today's slot (0 = long, 1..2 = drills)
 *   #/play/free/<gameId>?level=3&seed=123  Free play, new game
 *   #/play/free/<gameId>?resume=1          Free play, resume saved long puzzle
 */

export type Route =
  | { name: 'today' }
  | { name: 'games' }
  | { name: 'stats' }
  | { name: 'play-daily'; slot: number }
  | { name: 'play-free'; gameId: string; level?: number; seed?: number; resume: boolean }

export function parseRoute(hash: string): Route {
  const clean = hash.replace(/^#/, '') || '/'
  const [path, query = ''] = clean.split('?')
  const params = new URLSearchParams(query)
  const parts = path.split('/').filter(Boolean)
  if (parts[0] === 'games') return { name: 'games' }
  if (parts[0] === 'stats') return { name: 'stats' }
  if (parts[0] === 'play' && parts[1] === 'daily' && parts[2] !== undefined) {
    return { name: 'play-daily', slot: Number(parts[2]) || 0 }
  }
  if (parts[0] === 'play' && parts[1] === 'free' && parts[2]) {
    const num = (k: string) => (params.has(k) ? Number(params.get(k)) : undefined)
    return {
      name: 'play-free',
      gameId: parts[2],
      level: num('level'),
      seed: num('seed'),
      resume: params.get('resume') === '1',
    }
  }
  return { name: 'today' }
}

export function navigate(hash: string, replace = false): void {
  const target = hash.startsWith('#') ? hash : `#${hash}`
  if (replace) history.replaceState(null, '', target)
  else location.hash = target
  if (replace) window.dispatchEvent(new HashChangeEvent('hashchange'))
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(location.hash))
  useEffect(() => {
    const onChange = () => setRoute(parseRoute(location.hash))
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route
}

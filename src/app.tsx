import { useRoute, type Route } from './lib/router'
import { Games } from './screens/Games'
import { Play } from './screens/Play'
import { Stats } from './screens/Stats'
import { Today } from './screens/Today'

export function App() {
  const route = useRoute()
  if (route.name === 'play-daily' || route.name === 'play-free') {
    // Key on the full route so a new run always mounts fresh.
    return <Play key={location.hash} route={route} />
  }
  return (
    <div class="shell">
      <main class="screen">
        {route.name === 'today' && <Today />}
        {route.name === 'games' && <Games />}
        {route.name === 'stats' && <Stats />}
      </main>
      <TabBar route={route} />
    </div>
  )
}

function TabBar({ route }: { route: Route }) {
  const tabs = [
    { name: 'today', href: '#/', label: 'Today' },
    { name: 'games', href: '#/games', label: 'Games' },
    { name: 'stats', href: '#/stats', label: 'Stats' },
  ] as const
  return (
    <nav class="tabbar" aria-label="Sections">
      {tabs.map((t) => (
        <a key={t.name} href={t.href} class={route.name === t.name ? 'tab is-current' : 'tab'} aria-current={route.name === t.name ? 'page' : undefined}>
          {t.label}
        </a>
      ))}
    </nav>
  )
}

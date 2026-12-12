import { render } from 'preact'
import './theme.css'
import './ui/ui.css'
import './app.css'
import { App } from './app'

render(<App />, document.getElementById('app')!)

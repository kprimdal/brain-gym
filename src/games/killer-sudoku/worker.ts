/// <reference lib="webworker" />
import { createRng } from '../../lib/rng'
import { generateKiller } from './generator'

// Generates off the main thread; the harder levels can take a moment on a phone.
self.onmessage = (e: MessageEvent<{ level: number; seed: number }>) => {
  const { level, seed } = e.data
  self.postMessage(generateKiller(level, createRng(seed)))
}

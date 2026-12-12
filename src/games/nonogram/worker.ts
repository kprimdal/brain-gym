/// <reference lib="webworker" />
import { createRng } from '../../lib/rng'
import { generateNonogram } from './generator'

// The 15x15 level can take a moment on a phone, so it runs off the main thread.
self.onmessage = (e: MessageEvent<{ level: number; seed: number }>) => {
  const { level, seed } = e.data
  self.postMessage(generateNonogram(level, createRng(seed)))
}

/// <reference lib="webworker" />
import { createRng } from '../../lib/rng'
import { generateLoop } from './engine'

// Generates off the main thread so the UI stays responsive on slower phones.
self.onmessage = (e: MessageEvent<{ level: number; seed: number }>) => {
  const { level, seed } = e.data
  self.postMessage(generateLoop(level, createRng(seed)))
}

/// <reference lib="webworker" />
import { createRng } from '../../lib/rng'
import { generateSudoku } from './generator'

// Generates off the main thread so the UI stays responsive on slower phones.
self.onmessage = (e: MessageEvent<{ level: number; seed: number }>) => {
  const { level, seed } = e.data
  self.postMessage(generateSudoku(level, createRng(seed)))
}

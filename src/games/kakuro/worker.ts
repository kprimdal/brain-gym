/// <reference lib="webworker" />
import { createRng } from '../../lib/rng'
import { generateKakuro } from './generator'

self.onmessage = (e: MessageEvent<{ level: number; seed: number }>) => {
  const { level, seed } = e.data
  self.postMessage(generateKakuro(level, createRng(seed)))
}

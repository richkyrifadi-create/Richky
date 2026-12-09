/**
 * quality.js — Adaptive rendering.
 * 1) pickTier(): menebak kemampuan perangkat sekali di awal.
 * 2) FrameMonitor: mengukur waktu frame; jika terlalu lambat, turunkan
 *    pixel ratio bertahap (hanya turun, tidak naik lagi, supaya stabil).
 */
import { QUALITY_TIERS } from './config.js';

export function pickTier() {
  const params = new URLSearchParams(location.search);
  const forced = params.get('quality');
  if (forced && QUALITY_TIERS[forced]) return { name: forced, ...QUALITY_TIERS[forced] };

  const coarse = matchMedia('(pointer: coarse)').matches;
  const small = Math.min(screen.width, screen.height) < 768;
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 4;

  let name = 'high';
  if (coarse || small) name = 'medium';
  if (cores <= 2 || mem <= 2) name = 'low';
  return { name, ...QUALITY_TIERS[name] };
}

export class FrameMonitor {
  constructor({ onDowngrade, budgetMs = 24, sampleFrames = 90, warmupFrames = 60, maxSteps = 3 }) {
    this.onDowngrade = onDowngrade;
    this.budgetMs = budgetMs;
    this.sampleFrames = sampleFrames;
    this.warmup = warmupFrames;
    this.stepsLeft = maxSteps;
    this.sum = 0;
    this.count = 0;
  }

  /** dipanggil tiap frame dengan delta waktu (detik) */
  tick(dt) {
    if (this.stepsLeft <= 0) return;
    if (this.warmup > 0) { this.warmup--; return; }
    if (dt > 0.25) return; // abaikan jeda (tab pindah, dsb.)
    this.sum += dt * 1000;
    this.count++;
    if (this.count < this.sampleFrames) return;
    const avg = this.sum / this.count;
    this.sum = 0;
    this.count = 0;
    if (avg > this.budgetMs) {
      this.stepsLeft--;
      this.warmup = 30;
      this.onDowngrade(avg);
    }
  }
}

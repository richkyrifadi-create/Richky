/**
 * space-audio.js — Suara sinematik yang DISINTESIS langsung di browser
 * (Web Audio API). Tidak ada file audio: tidak ada masalah lisensi dan
 * tidak ada unduhan tambahan.
 *
 * Lapisan:
 *  - ambient  : dengung rendah luar angkasa (dua osilator + noise sangat redup)
 *  - engine   : gemuruh mesin (noise low-pass + gergaji rendah), ikut state.engineMain/Side
 *  - wind     : desau atmosfer Titan (noise band-pass yang "bernapas"), ikut kabut/permukaan
 *  - impact   : dentum pendaratan, dipicu tepat saat T_TOUCHDOWN
 *
 * Aturan:
 *  - Mati secara default. AudioContext baru dibuat saat pengguna menekan tombol.
 *  - Volume master rendah (0.22) dan selalu dinaikkan/diturunkan perlahan.
 *  - Saat hero tidak terlihat / tab disembunyikan -> fade out lalu suspend.
 */
import { T_TOUCHDOWN } from '../animation/storyboard.js';

const MASTER = 0.22;

export function createSpaceAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;                       // browser tanpa Web Audio -> tombol disembunyikan

  let ctx = null, g = null;
  let enabled = false, audible = true, lastTime = 0, suspendTimer = 0;

  function noiseBuffer(seconds = 2) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let b = 0;
    for (let i = 0; i < len; i++) {           // brown-ish noise: lebih lembut dari white noise
      b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = b * 3.5;
    }
    return buf;
  }
  function loopNoise(buf) {
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true; src.start();
    return src;
  }

  function build() {
    ctx = new AC();
    const out = ctx.createDynamicsCompressor();
    out.threshold.value = -18; out.ratio.value = 4;
    out.connect(ctx.destination);
    const master = ctx.createGain(); master.gain.value = 0; master.connect(out);
    const buf = noiseBuffer();

    // ambient
    const amb = ctx.createGain(); amb.gain.value = 0; amb.connect(master);
    for (const [f, type, v] of [[55, 'sine', 0.35], [82.4, 'triangle', 0.12], [110.3, 'sine', 0.06]]) {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = f;
      const og = ctx.createGain(); og.gain.value = v; o.connect(og).connect(amb); o.start();
    }
    const ambN = ctx.createBiquadFilter(); ambN.type = 'lowpass'; ambN.frequency.value = 260;
    const ambNg = ctx.createGain(); ambNg.gain.value = 0.25;
    loopNoise(buf).connect(ambN).connect(ambNg).connect(amb);

    // engine
    const eng = ctx.createGain(); eng.gain.value = 0; eng.connect(master);
    const engF = ctx.createBiquadFilter(); engF.type = 'lowpass'; engF.frequency.value = 220;
    loopNoise(buf).connect(engF).connect(eng);
    const saw = ctx.createOscillator(); saw.type = 'sawtooth'; saw.frequency.value = 41;
    const sawF = ctx.createBiquadFilter(); sawF.type = 'lowpass'; sawF.frequency.value = 120;
    const sawG = ctx.createGain(); sawG.gain.value = 0.18;
    saw.connect(sawF).connect(sawG).connect(eng); saw.start();

    // wind (Titan)
    const wind = ctx.createGain(); wind.gain.value = 0; wind.connect(master);
    const windF = ctx.createBiquadFilter(); windF.type = 'bandpass'; windF.frequency.value = 420; windF.Q.value = 0.7;
    loopNoise(buf).connect(windF).connect(wind);
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.09;
    const lfoG = ctx.createGain(); lfoG.gain.value = 160;
    lfo.connect(lfoG).connect(windF.frequency); lfo.start();

    g = { master, amb, eng, wind, engF, buf };
  }

  function impact() {
    const t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(72, t); o.frequency.exponentialRampToValueAtTime(32, t + 0.9);
    const og = ctx.createGain(); og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.9, t + 0.02); og.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
    o.connect(og).connect(g.master); o.start(t); o.stop(t + 1.3);
    const n = ctx.createBufferSource(); n.buffer = g.buf;
    const nf = ctx.createBiquadFilter(); nf.type = 'lowpass'; nf.frequency.value = 500;
    const ng = ctx.createGain(); ng.gain.setValueAtTime(0.6, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    n.connect(nf).connect(ng).connect(g.master); n.start(t); n.stop(t + 1);
  }

  function applyMaster() {
    if (!ctx) return;
    clearTimeout(suspendTimer);
    const on = enabled && audible;
    if (on) {
      ctx.resume();
      g.master.gain.setTargetAtTime(MASTER, ctx.currentTime, 0.35);
    } else {
      g.master.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
      suspendTimer = setTimeout(() => ctx.state === 'running' && !(enabled && audible) && ctx.suspend(), 900);
    }
  }

  return {
    get enabled() { return enabled; },
    get state() { return ctx ? ctx.state : 'none'; },
    /** dipanggil dari klik tombol (gesture pengguna -> boleh membuat AudioContext) */
    setEnabled(on) {
      enabled = !!on;
      if (enabled && !ctx) build();
      applyMaster();
    },
    /** false saat hero tidak terlihat / tab disembunyikan */
    setAudible(on) { audible = !!on; applyMaster(); },
    /**
     * Sinkron dengan timeline tiap frame.
     * @param time   detik timeline
     * @param state  state GSAP (engineMain, engineSide, haze, drift)
     * @param stage  'space' | 'surface'
     */
    update(time, state, stage) {
      if (!ctx || !enabled) { lastTime = time; return; }
      const now = ctx.currentTime;
      const engine = Math.max(state.engineMain || 0, (state.engineSide || 0) * 0.6);
      g.amb.gain.setTargetAtTime(stage === 'space' ? 0.55 : 0.22, now, 0.6);
      g.eng.gain.setTargetAtTime(engine * 0.9, now, 0.15);
      g.engF.frequency.setTargetAtTime(160 + engine * 260, now, 0.2);
      const windLevel = stage === 'surface' ? 0.35 + 0.4 * (state.drift || 0) : (state.haze || 0) * 0.6;
      g.wind.gain.setTargetAtTime(windLevel, now, 0.5);
      // dentum hanya saat timeline benar-benar MELEWATI touchdown (bukan saat seek/skip)
      if (lastTime < T_TOUCHDOWN && time >= T_TOUCHDOWN && time - lastTime < 0.25) impact();
      lastTime = time;
    },
    /** dipanggil saat skip: jangan sampai dentum/mesin "nyangkut" */
    jump(time) { lastTime = time; if (ctx) { g.eng.gain.cancelScheduledValues(ctx.currentTime); g.eng.gain.setTargetAtTime(0, ctx.currentTime, 0.1); } },
    dispose() { clearTimeout(suspendTimer); ctx?.close(); ctx = null; },
  };
}

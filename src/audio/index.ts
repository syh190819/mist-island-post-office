/**
 * 程序化 WebAudio 音效与氛围（零音频文件）
 * 全部 API 均 try/catch 兜底；无 AudioContext 或浏览器策略阻断时不抛错、不刷屏。
 * 色板不涉及；所有声音由振荡器与滤波噪声合成。
 */

const MUTE_KEY = 'mist-island:audio-muted';

type Ctx = AudioContext;

let ctx: Ctx | null = null;
let master: GainNode | null = null;
let ambienceBus: GainNode | null = null;
let sfxBus: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;

let started = false;
let muted = false;
let lastStepAt = 0;
let chimeTimer = 0;
let pianoTimer = 0;
let currentHour = 12;
let waveGain: GainNode | null = null;
let waveFilter: BiquadFilterNode | null = null;
let cricketGain: GainNode | null = null;
let waveLfo: OscillatorNode | null = null;

function readMuted(): boolean {
  try {
    return window.localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeMuted(value: boolean): void {
  try {
    window.localStorage.setItem(MUTE_KEY, value ? '1' : '0');
  } catch {
    /* 隐私模式 / 无 localStorage：静默忽略 */
  }
}

function safe(fn: () => void): void {
  try {
    fn();
  } catch {
    /* 音频是氛围加分项，任何异常都不应影响游玩 */
  }
}

function ensureContext(): Ctx | null {
  if (ctx) return ctx;
  safe(() => {
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return;
    ctx = new AudioCtor();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.85;
    master.connect(ctx.destination);

    ambienceBus = ctx.createGain();
    ambienceBus.gain.value = 0.72;
    ambienceBus.connect(master);

    sfxBus = ctx.createGain();
    sfxBus.gain.value = 0.9;
    sfxBus.connect(master);

    // 2 秒白噪声缓冲，复用给海浪/脚步/水花
    const len = Math.floor(ctx.sampleRate * 2);
    noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  });
  return ctx;
}

function makeNoiseSource(c: Ctx): AudioBufferSourceNode | null {
  if (!noiseBuffer) return null;
  const src = c.createBufferSource();
  src.buffer = noiseBuffer;
  src.loop = true;
  return src;
}

function tone(
  freq: number,
  duration: number,
  gain: number,
  type: OscillatorType = 'sine',
  delay = 0,
  dest?: AudioNode,
): void {
  const c = ensureContext();
  if (!c || !sfxBus) return;
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(g);
  g.connect(dest ?? sfxBus);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
}

function noiseBurst(duration: number, gain: number, cutoff: number, delay = 0): void {
  const c = ensureContext();
  if (!c || !sfxBus) return;
  const src = makeNoiseSource(c);
  if (!src) return;
  const t0 = c.currentTime + delay;
  const filter = c.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = cutoff;
  filter.Q.value = 0.9;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + Math.min(0.02, duration * 0.2));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  src.connect(filter);
  filter.connect(g);
  g.connect(sfxBus);
  src.start(t0, Math.random() * 1.2);
  src.stop(t0 + duration + 0.02);
}

/* ---------- 环境层 ---------- */
function startAmbience(): void {
  const c = ensureContext();
  if (!c || !ambienceBus || started) return;
  started = true;

  // 海浪：低通滤波白噪声 + 极慢 LFO 缓涨落
  safe(() => {
    const src = makeNoiseSource(c);
    if (!src) return;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    filter.Q.value = 0.6;
    const g = c.createGain();
    g.gain.value = 0.055;
    const lfo = c.createOscillator();
    const lfoAmp = c.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 0.11; // 约 9 秒一潮
    lfoAmp.gain.value = 0.032;
    lfo.connect(lfoAmp);
    lfoAmp.connect(g.gain);
    src.connect(filter);
    filter.connect(g);
    g.connect(ambienceBus!);
    src.start();
    lfo.start();
    waveGain = g;
    waveFilter = filter;
    waveLfo = lfo;
  });

  // 夜虫鸣：高频短促脉冲（白天压到 0）
  safe(() => {
    const g = c.createGain();
    g.gain.value = 0;
    g.connect(ambienceBus!);
    cricketGain = g;
    const pulse = () => {
      safe(() => {
        if (!ctx || !cricketGain || cricketGain.gain.value < 0.002) return;
        const t0 = ctx.currentTime;
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(3600 + Math.random() * 500, t0);
        env.gain.setValueAtTime(0.0001, t0);
        env.gain.linearRampToValueAtTime(0.012, t0 + 0.006);
        env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.045);
        osc.connect(env);
        env.connect(cricketGain);
        osc.start(t0);
        osc.stop(t0 + 0.06);
      });
      window.setTimeout(pulse, 160 + Math.random() * 260);
    };
    window.setTimeout(pulse, 800);
  });

  scheduleChime();
  schedulePiano();
}

// 风铃：随机五声音高短音（C D E G A 高八度）
const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];
function scheduleChime(): void {
  safe(() => {
    if (chimeTimer) window.clearTimeout(chimeTimer);
    chimeTimer = window.setTimeout(() => {
      safe(() => {
        if (ctx && ctx.state === 'running' && !muted && Math.random() < 0.55) {
          const f = PENTATONIC[Math.floor(Math.random() * PENTATONIC.length)];
          tone(f, 1.4, 0.03, 'sine', 0, ambienceBus ?? undefined);
          tone(f * 2.01, 0.6, 0.008, 'sine', 0.01, ambienceBus ?? undefined);
        }
      });
      scheduleChime();
    }, 3800 + Math.random() * 5200);
  });
}

// 环境钢琴 loop：简单和弦进行 + 稀疏旋律音（C - Am - F - G）
const CHORDS = [
  [261.63, 329.63, 392.0],
  [220.0, 261.63, 329.63],
  [174.61, 220.0, 261.63],
  [196.0, 246.94, 293.66],
];
const MELODY = [523.25, 659.25, 587.33, 440.0, 392.0, 523.25, 493.88, 392.0];
let pianoStep = 0;
function schedulePiano(): void {
  safe(() => {
    if (pianoTimer) window.clearTimeout(pianoTimer);
    pianoTimer = window.setTimeout(() => {
      safe(() => {
        if (ctx && ctx.state === 'running' && !muted) {
          const dest = ambienceBus ?? undefined;
          if (pianoStep % 2 === 0) {
            const chord = CHORDS[Math.floor(pianoStep / 2) % CHORDS.length];
            chord.forEach((f, i) => tone(f, 2.6, 0.011 - i * 0.001, 'triangle', i * 0.04, dest));
          }
          if (Math.random() < 0.75) {
            const m = MELODY[pianoStep % MELODY.length];
            tone(m, 1.5, 0.016, 'sine', 0.25, dest);
          }
          pianoStep += 1;
        }
      });
      schedulePiano();
    }, 3000);
  });
}

/** 首次用户手势后调用；重复调用安全 */
export function initAudio(): void {
  safe(() => {
    muted = readMuted();
    const c = ensureContext();
    if (!c) return;
    if (c.state === 'suspended') {
      void c.resume().catch(() => {});
    }
    if (master) master.gain.setTargetAtTime(muted ? 0 : 0.85, c.currentTime, 0.08);
    startAmbience();
    setAmbience(currentHour);
  });
}

export function setMuted(value: boolean): void {
  safe(() => {
    muted = !!value;
    writeMuted(muted);
    const c = ensureContext();
    if (c && master) master.gain.setTargetAtTime(muted ? 0 : 0.85, c.currentTime, 0.06);
  });
}

export function toggleMute(): boolean {
  setMuted(!muted);
  return muted;
}

export function isMuted(): boolean {
  return muted;
}

/** 昼夜切换海浪/虫鸣强弱：hour 为 0–24 */
export function setAmbience(hour: number): void {
  safe(() => {
    currentHour = hour;
    const c = ctx;
    if (!c) return;
    const h = ((hour % 24) + 24) % 24;
    // 白天海浪稍亮、夜间低沉；黄昏风大
    const daylight = Math.max(0, Math.min(1, Math.cos(((h - 13) / 24) * Math.PI * 2) * 0.5 + 0.5));
    const night = h < 5.5 || h > 19.5 ? 1 : h < 7 ? (7 - h) / 1.5 : h > 18 ? (h - 18) / 1.5 : 0;
    if (waveGain) waveGain.gain.setTargetAtTime(0.042 + (1 - daylight) * 0.02, c.currentTime, 1.2);
    if (waveFilter) waveFilter.frequency.setTargetAtTime(320 + daylight * 220, c.currentTime, 1.2);
    if (waveLfo) waveLfo.frequency.setTargetAtTime(0.09 + (1 - daylight) * 0.05, c.currentTime, 1.2);
    if (cricketGain) cricketGain.gain.setTargetAtTime(night * 0.85, c.currentTime, 1.5);
  });
}

/* ---------- 音效 ---------- */
/** 脚步：短噪声，节流 280ms */
export function playFootstep(): void {
  safe(() => {
    const now = performance.now();
    if (now - lastStepAt < 280) return;
    lastStepAt = now;
    noiseBurst(0.075, 0.055, 520 + Math.random() * 180);
  });
}

/** 送信叮咚：两声暖黄下行铃音 */
export function playDeliver(): void {
  safe(() => {
    tone(880.0, 0.42, 0.09, 'sine', 0);
    tone(659.25, 0.65, 0.08, 'sine', 0.14);
    tone(1318.5, 0.3, 0.02, 'triangle', 0.16);
  });
}

/** 领信纸响：短促沙沙 + 轻点 */
export function playPickup(): void {
  safe(() => {
    noiseBurst(0.14, 0.06, 1800);
    noiseBurst(0.1, 0.035, 2600, 0.08);
    tone(587.33, 0.18, 0.03, 'triangle', 0.04);
  });
}

/** 钓鱼水花（预留） */
export function playSplash(): void {
  safe(() => {
    noiseBurst(0.32, 0.09, 1100);
    noiseBurst(0.2, 0.045, 2200, 0.06);
    tone(392.0, 0.14, 0.025, 'sine', 0.18);
  });
}

/** UI 轻点 */
export function playClick(): void {
  safe(() => {
    tone(659.25, 0.09, 0.035, 'sine');
  });
}

export const audio = {
  initAudio,
  setMuted,
  toggleMute,
  isMuted,
  setAmbience,
  playFootstep,
  playDeliver,
  playPickup,
  playSplash,
  playClick,
};

// Bespoke Artisanal Audio Engine for Ghorzah Atelier Platform
// Built entirely using Web Audio API: 0 dependencies, 0 latency, mastered warm acoustics

export type AtelierSoundType =
  | 'cash'
  | 'snip'
  | 'stitch'
  | 'pop'
  | 'softTap'
  | 'bell'
  | 'aiSend'
  | 'aiThink'
  | 'aiComplete'
  | 'modeSwitch'
  | 'threadSnap'
  | 'fabricSilk'
  | 'goldCelebrate'
  | 'atelierReveal';

const SOUND_ENABLED_KEY = 'ghorzah_sound_feedback_v1';

export function isAudioFeedbackEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const val = localStorage.getItem(SOUND_ENABLED_KEY);
    return val === null ? true : val === 'true';
  } catch {
    return false;
  }
}

export function setAudioFeedbackEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SOUND_ENABLED_KEY, String(enabled));
    window.dispatchEvent(new CustomEvent('workshopAudioChange', { detail: enabled }));
  } catch {
    // safe fallback
  }
}

export function subscribeAudioFeedback(onChange: (enabled: boolean) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (e: Event) => {
    const detail = (e as CustomEvent<boolean>).detail;
    onChange(typeof detail === 'boolean' ? detail : isAudioFeedbackEnabled());
  };
  window.addEventListener('workshopAudioChange', handler);
  return () => window.removeEventListener('workshopAudioChange', handler);
}

interface MasterAudioBus {
  ctx: AudioContext;
  dryInput: GainNode;
  wetInput: GainNode;
}

let masterBus: MasterAudioBus | null = null;

function getMasterAudioBus(): MasterAudioBus | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!masterBus) {
      const AudioContextClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) return null;

      const ctx = new AudioContextClass();

      // Master compressor prevents any sudden peak harshness
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-18, ctx.currentTime);
      compressor.knee.setValueAtTime(16, ctx.currentTime);
      compressor.ratio.setValueAtTime(4, ctx.currentTime);
      compressor.attack.setValueAtTime(0.005, ctx.currentTime);
      compressor.release.setValueAtTime(0.18, ctx.currentTime);

      // Warm low-pass rolloff keeps chimes velvety and restful on the ears
      const warmthFilter = ctx.createBiquadFilter();
      warmthFilter.type = 'lowpass';
      warmthFilter.frequency.setValueAtTime(3400, ctx.currentTime);
      warmthFilter.Q.setValueAtTime(0.55, ctx.currentTime);

      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.85, ctx.currentTime);

      // Subtle room ambiance delay loop for crystalline warmth
      const delayNode = ctx.createDelay(0.5);
      delayNode.delayTime.setValueAtTime(0.085, ctx.currentTime);

      const feedbackFilter = ctx.createBiquadFilter();
      feedbackFilter.type = 'lowpass';
      feedbackFilter.frequency.setValueAtTime(1750, ctx.currentTime);

      const feedbackGain = ctx.createGain();
      feedbackGain.gain.setValueAtTime(0.24, ctx.currentTime);

      const wetReturn = ctx.createGain();
      wetReturn.gain.setValueAtTime(0.2, ctx.currentTime);

      const dryInput = ctx.createGain();
      const wetInput = ctx.createGain();

      dryInput.connect(warmthFilter);
      wetInput.connect(delayNode);

      delayNode.connect(feedbackFilter);
      feedbackFilter.connect(feedbackGain);
      feedbackGain.connect(delayNode);
      feedbackFilter.connect(wetReturn);
      wetReturn.connect(warmthFilter);

      warmthFilter.connect(compressor);
      compressor.connect(masterGain);
      masterGain.connect(ctx.destination);

      masterBus = { ctx, dryInput, wetInput };
    }

    if (masterBus.ctx.state === 'suspended') {
      masterBus.ctx.resume().catch(() => {});
    }

    return masterBus;
  } catch {
    return null;
  }
}

function playWarmTone(
  bus: MasterAudioBus,
  options: {
    freq: number;
    endFreq?: number;
    startOffset?: number;
    attack?: number;
    decay: number;
    peakGain: number;
    type?: OscillatorType;
    wetAmount?: number;
    harmonicGain?: number;
  }
) {
  const { ctx, dryInput, wetInput } = bus;
  const start = ctx.currentTime + (options.startOffset ?? 0);
  const attack = options.attack ?? 0.012;
  const stopAt = start + attack + options.decay + 0.04;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = options.type ?? 'sine';
  osc.frequency.setValueAtTime(options.freq, start);
  if (options.endFreq && options.endFreq !== options.freq) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(40, options.endFreq),
      start + attack + options.decay * 0.75
    );
  }

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(options.peakGain, start + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + attack + options.decay);

  osc.connect(gain);
  gain.connect(dryInput);

  if ((options.wetAmount ?? 0) > 0) {
    const wetSend = ctx.createGain();
    wetSend.gain.setValueAtTime(options.wetAmount ?? 0.3, start);
    gain.connect(wetSend);
    wetSend.connect(wetInput);
  }

  osc.start(start);
  osc.stop(stopAt);

  // Optional soft octave/harmonic overtone for Rhodes-like warmth
  if (options.harmonicGain && options.harmonicGain > 0) {
    const hOsc = ctx.createOscillator();
    const hGain = ctx.createGain();
    hOsc.type = 'sine';
    hOsc.frequency.setValueAtTime(options.freq * 2, start);
    hGain.gain.setValueAtTime(0.0001, start);
    hGain.gain.linearRampToValueAtTime(options.peakGain * options.harmonicGain, start + attack);
    hGain.gain.exponentialRampToValueAtTime(0.0001, start + attack + options.decay * 0.55);
    hOsc.connect(hGain);
    hGain.connect(dryInput);
    hOsc.start(start);
    hOsc.stop(stopAt);
  }
}

let cachedSilkBuffer: { sampleRate: number; buffer: AudioBuffer } | null = null;

function getSilkNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (cachedSilkBuffer && cachedSilkBuffer.sampleRate === ctx.sampleRate) {
    return cachedSilkBuffer.buffer;
  }
  const duration = 0.14;
  const length = Math.max(128, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    const env = Math.sin((i / length) * Math.PI);
    data[i] = (Math.random() * 2 - 1) * env;
  }
  cachedSilkBuffer = { sampleRate: ctx.sampleRate, buffer };
  return buffer;
}

function playSilkNoiseWhisper(
  bus: MasterAudioBus,
  options: { duration?: number; centerFreq?: number; peakGain?: number } = {}
) {
  const { ctx, dryInput, wetInput } = bus;
  const duration = options.duration ?? 0.14;
  const src = ctx.createBufferSource();
  src.buffer = getSilkNoiseBuffer(ctx);

  const bandpass = ctx.createBiquadFilter();
  bandpass.type = 'bandpass';
  bandpass.frequency.setValueAtTime(options.centerFreq ?? 1850, ctx.currentTime);
  bandpass.frequency.exponentialRampToValueAtTime(2900, ctx.currentTime + duration * 0.75);
  bandpass.Q.setValueAtTime(1.6, ctx.currentTime);

  const gain = ctx.createGain();
  const peak = options.peakGain ?? 0.032;
  gain.gain.setValueAtTime(0.0001, ctx.currentTime);
  gain.gain.linearRampToValueAtTime(peak, ctx.currentTime + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);

  const wetSend = ctx.createGain();
  wetSend.gain.setValueAtTime(0.28, ctx.currentTime);

  src.connect(bandpass);
  bandpass.connect(gain);
  gain.connect(dryInput);
  gain.connect(wetSend);
  wetSend.connect(wetInput);

  src.start();
  src.stop(ctx.currentTime + duration + 0.02);
}

let lastGoldCelebrateMs = 0;
let lastSoundPlayedMs = 0;

const LIGHT_MICRO_SOUNDS = new Set<AtelierSoundType>([
  'softTap',
  'pop',
  'modeSwitch',
  'threadSnap',
  'fabricSilk',
]);

export function wasAtelierSoundPlayedRecently(windowMs = 45): boolean {
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return now - lastSoundPlayedMs < windowMs;
}

export function playAtelierSound(type: AtelierSoundType = 'pop'): void {
  if (!isAudioFeedbackEnabled()) return;

  try {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (type === 'goldCelebrate') {
      lastGoldCelebrateMs = now;
    } else if ((type === 'cash' || type === 'pop' || type === 'softTap') && now - lastGoldCelebrateMs < 180) {
      return;
    }

    // Prevent rapid-tap audio node piling for frequent micro-interactions
    if (LIGHT_MICRO_SOUNDS.has(type) && now - lastSoundPlayedMs < 55) {
      return;
    }

    const bus = getMasterAudioBus();
    if (!bus) return;
    lastSoundPlayedMs = now;

    switch (type) {
      case 'cash': {
        // Warm velvet major-7th arpeggio chime (C5 - E5 - G5 - B5)
        const notes = [523.25, 659.25, 783.99, 987.77];
        notes.forEach((freq, i) => {
          playWarmTone(bus, {
            freq,
            startOffset: i * 0.045,
            attack: 0.015,
            decay: 0.52,
            peakGain: 0.045,
            wetAmount: 0.45,
            harmonicGain: 0.16,
          });
        });
        break;
      }

      case 'snip': {
        // Gentle crisp tailor shears glide (soft triangle + breathy upper harmonic)
        playWarmTone(bus, {
          freq: 980,
          endFreq: 340,
          attack: 0.006,
          decay: 0.075,
          peakGain: 0.045,
          type: 'triangle',
          wetAmount: 0.12,
        });
        break;
      }

      case 'stitch': {
        // Soft rhythmic linen double-tap
        [0, 0.055].forEach((offset) => {
          playWarmTone(bus, {
            freq: 320,
            endFreq: 160,
            startOffset: offset,
            attack: 0.006,
            decay: 0.045,
            peakGain: 0.04,
            wetAmount: 0.1,
          });
        });
        break;
      }

      case 'bell': {
        // Calm atelier chime (soft A5 + gentle fifth undertone)
        playWarmTone(bus, {
          freq: 783.99,
          attack: 0.016,
          decay: 0.48,
          peakGain: 0.045,
          wetAmount: 0.5,
          harmonicGain: 0.12,
        });
        playWarmTone(bus, {
          freq: 523.25,
          startOffset: 0.03,
          attack: 0.018,
          decay: 0.45,
          peakGain: 0.03,
          wetAmount: 0.4,
        });
        break;
      }

      case 'aiSend': {
        // Ethereal ascending fifth breath (D5 -> A5) when sending a prompt
        playWarmTone(bus, {
          freq: 587.33,
          attack: 0.014,
          decay: 0.22,
          peakGain: 0.04,
          wetAmount: 0.45,
          harmonicGain: 0.14,
        });
        playWarmTone(bus, {
          freq: 880,
          startOffset: 0.055,
          attack: 0.016,
          decay: 0.32,
          peakGain: 0.036,
          wetAmount: 0.55,
        });
        break;
      }

      case 'aiThink': {
        // Ultra-delicate crystalline shimmer for deep analysis activation
        playWarmTone(bus, {
          freq: 659.25,
          attack: 0.03,
          decay: 0.38,
          peakGain: 0.025,
          wetAmount: 0.65,
          harmonicGain: 0.2,
        });
        playWarmTone(bus, {
          freq: 987.77,
          startOffset: 0.07,
          attack: 0.035,
          decay: 0.42,
          peakGain: 0.02,
          wetAmount: 0.7,
        });
        break;
      }

      case 'aiComplete': {
        // Serene resolution cadence (G5 -> E5 -> B5 soft warm finish)
        playWarmTone(bus, {
          freq: 587.33,
          attack: 0.018,
          decay: 0.34,
          peakGain: 0.035,
          wetAmount: 0.5,
        });
        playWarmTone(bus, {
          freq: 739.99,
          startOffset: 0.06,
          attack: 0.02,
          decay: 0.46,
          peakGain: 0.038,
          wetAmount: 0.6,
          harmonicGain: 0.15,
        });
        break;
      }

      case 'modeSwitch': {
        // Tactile precision dial click (soft wood-marimba)
        playWarmTone(bus, {
          freq: 480,
          endFreq: 560,
          attack: 0.008,
          decay: 0.065,
          peakGain: 0.035,
          wetAmount: 0.2,
        });
        break;
      }

      case 'threadSnap': {
        // Silky plucked tailoring thread + micro brass clasp
        playWarmTone(bus, {
          freq: 520,
          endFreq: 860,
          attack: 0.005,
          decay: 0.085,
          peakGain: 0.038,
          type: 'triangle',
          wetAmount: 0.25,
          harmonicGain: 0.14,
        });
        playWarmTone(bus, {
          freq: 1046.5,
          startOffset: 0.028,
          attack: 0.004,
          decay: 0.09,
          peakGain: 0.018,
          wetAmount: 0.3,
        });
        break;
      }

      case 'fabricSilk': {
        // Fine silk drape swish + subtle tonal warmth
        playSilkNoiseWhisper(bus, { duration: 0.13, centerFreq: 1750, peakGain: 0.028 });
        playWarmTone(bus, {
          freq: 392,
          endFreq: 493.88,
          attack: 0.014,
          decay: 0.12,
          peakGain: 0.022,
          wetAmount: 0.26,
        });
        break;
      }

      case 'atelierReveal': {
        // Studio spotlight crystal-brass reveal chord
        playSilkNoiseWhisper(bus, { duration: 0.18, centerFreq: 1450, peakGain: 0.024 });
        [523.25, 783.99, 1046.5].forEach((freq, idx) => {
          playWarmTone(bus, {
            freq,
            startOffset: idx * 0.048,
            attack: 0.016,
            decay: 0.44,
            peakGain: 0.032,
            wetAmount: 0.55,
            harmonicGain: 0.18,
          });
        });
        break;
      }

      case 'goldCelebrate': {
        // Royal Bespoke Celebration: warm major-9th ascending cascade (E5 - G#5 - B5 - D#6 - F#6)
        const chord = [659.25, 830.61, 987.77, 1244.51, 1479.98];
        chord.forEach((freq, idx) => {
          playWarmTone(bus, {
            freq,
            startOffset: idx * 0.052,
            attack: 0.014,
            decay: 0.62,
            peakGain: idx === chord.length - 1 ? 0.036 : 0.042,
            wetAmount: 0.6,
            harmonicGain: 0.18,
          });
        });
        break;
      }

      case 'softTap':
      case 'pop':
      default: {
        // Silky damped felt tap (zero harshness)
        playWarmTone(bus, {
          freq: 440,
          endFreq: 270,
          attack: 0.008,
          decay: 0.055,
          peakGain: 0.032,
          wetAmount: 0.18,
        });
        break;
      }
    }
  } catch {
    // Ignore audio permission or autoplay policy errors silently
  }
}

/**
 * Web Audio Study Sound Synthesizer (Free, 0-Quota, Offline-Ready WAV Blob URLs)
 * Produces gentle, seamless looping ambient study tracks without external CDN or API quota limits.
 */

export type WebAudioStyleId = 'lofi' | 'piano' | 'acoustic' | 'rain' | 'arena';

export interface GeneratedWebAudioTrack {
  audioUrl: string;
  style: WebAudioStyleId;
  styleLabelVi: string;
  durationSeconds: number;
}

const SAMPLE_RATE = 22050;

function encodeWavFromSamples(left: Float32Array, right: Float32Array, sampleRate = SAMPLE_RATE): Blob {
  const numChannels = 2;
  const length = left.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = length * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < length; i++) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    view.setInt16(offset, l < 0 ? l * 0x8000 : l * 0x7fff, true);
    view.setInt16(offset + 2, r < 0 ? r * 0x8000 : r * 0x7fff, true);
    offset += 4;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function inferWebAudioStyleFromPrompt(prompt: string): WebAudioStyleId {
  const lower = prompt.toLowerCase();
  if (lower.includes('arena') || lower.includes('game') || lower.includes('đấu trường') || lower.includes('upbeat')) {
    return 'arena';
  }
  if (lower.includes('mưa') || lower.includes('rain') || lower.includes('ambient') || lower.includes('nature') || lower.includes('alpha')) {
    return 'rain';
  }
  if (lower.includes('guitar') || lower.includes('acoustic') || lower.includes('mộc')) {
    return 'acoustic';
  }
  if (lower.includes('piano') || lower.includes('classical') || lower.includes('cổ điển') || lower.includes('focus')) {
    return 'piano';
  }
  return 'lofi';
}

const STYLE_LABELS: Record<WebAudioStyleId, string> = {
  lofi: 'Lofi Rhodes Ấm Áp (Web Audio Studio)',
  piano: 'Classical Piano Tập Trung (Web Audio Studio)',
  acoustic: 'Acoustic Guitar Êm Dịu (Web Audio Studio)',
  rain: 'Mưa Nhẹ & Sóng Thư Giãn (Web Audio Studio)',
  arena: 'Nhạc Đấu Trường Mini-game Sôi Động (Web Audio)',
};

// Chord progressions (Hz)
const CHORD_SETS: Record<WebAudioStyleId, number[][]> = {
  lofi: [
    [261.63, 329.63, 392.0, 493.88], // Cmaj7
    [220.0, 261.63, 329.63, 392.0],  // Am7
    [174.61, 220.0, 261.63, 329.63], // Fmaj7
    [196.0, 246.94, 293.66, 349.23], // G7sus/G6
  ],
  piano: [
    [261.63, 329.63, 392.0, 523.25], // C
    [196.0, 246.94, 392.0, 493.88],  // G/B
    [220.0, 261.63, 329.63, 440.0],  // Am
    [174.61, 220.0, 261.63, 349.23], // F
  ],
  acoustic: [
    [146.83, 220.0, 293.66, 369.99], // D
    [110.0, 164.81, 220.0, 277.18],  // A
    [123.47, 185.0, 246.94, 293.66], // Bm
    [98.0, 196.0, 246.94, 293.66],   // G
  ],
  rain: [
    [130.81, 196.0, 246.94, 329.63], // Cmaj7 low pad
    [110.0, 164.81, 220.0, 261.63],  // Am pad
    [174.61, 220.0, 261.63, 329.63], // Fmaj7 pad
    [196.0, 246.94, 293.66, 392.0],  // G6 pad
  ],
  arena: [
    [293.66, 369.99, 440.0, 587.33], // D major upbeat
    [220.0, 277.18, 329.63, 440.0],  // A major
    [246.94, 293.66, 369.99, 493.88], // Bm
    [196.0, 246.94, 293.66, 392.0],  // G major
  ],
};

export function createProceduralStudyAudioUrl(
  prompt: string,
  forcedStyle?: WebAudioStyleId
): GeneratedWebAudioTrack {
  const style = forcedStyle || inferWebAudioStyleFromPrompt(prompt || 'lofi');
  const durationSeconds = 16; // Seamless 4-bar 16s loop
  const totalSamples = SAMPLE_RATE * durationSeconds;
  const left = new Float32Array(totalSamples);
  const right = new Float32Array(totalSamples);

  const seed = hashSeed(`${prompt}:${style}`);
  const pitchShift = style === 'rain' ? 1.0 : 0.96 + (seed % 9) * 0.01;
  const chords = CHORD_SETS[style];
  const barSeconds = durationSeconds / chords.length;

  // Deterministic PRNG for subtle ambient rain / vinyl warmth
  let rng = (seed || 123456) % 2147483647;
  const nextRand = () => {
    rng = (rng * 48271) % 2147483647;
    return (rng / 2147483647) * 2 - 1;
  };

  let prevNoiseL = 0;
  let prevNoiseR = 0;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / SAMPLE_RATE;
    const barIdx = Math.min(chords.length - 1, Math.floor(t / barSeconds));
    const tInBar = t - barIdx * barSeconds;
    const chord = chords[barIdx];

    // Smooth crossfade envelope per bar so looping has zero clicks
    const barEnv =
      Math.min(1, tInBar / 0.18) * Math.min(1, (barSeconds - tInBar) / 0.25);

    let sampleL = 0;
    let sampleR = 0;

    if (style === 'lofi') {
      // Warm Rhodes chord + gentle arpeggiated top notes
      chord.forEach((baseFreq, nIdx) => {
        const f = baseFreq * pitchShift;
        const warm =
          Math.sin(2 * Math.PI * f * t) * 0.65 +
          Math.sin(2 * Math.PI * f * 2 * t) * 0.12 * Math.exp(-tInBar * 1.1);
        const pan = 0.35 + (nIdx / chord.length) * 0.3;
        sampleL += warm * (1 - pan) * 0.16 * barEnv;
        sampleR += warm * pan * 0.16 * barEnv;
      });
      // Soft Rhodes step notes every 0.5s
      const stepIdx = Math.floor(tInBar / 0.5);
      const tStep = tInBar - stepIdx * 0.5;
      const melFreq = chord[(stepIdx + seed) % chord.length] * 2 * pitchShift;
      const bellEnv = Math.exp(-tStep * 4.5) * Math.min(1, tStep / 0.015);
      const bell = Math.sin(2 * Math.PI * melFreq * t) * bellEnv * 0.12;
      sampleL += bell * 0.55;
      sampleR += bell * 0.65;
    } else if (style === 'piano') {
      // Flowing 8-note piano arpeggio per bar
      const stepDur = barSeconds / 8;
      const stepIdx = Math.floor(tInBar / stepDur);
      const tStep = tInBar - stepIdx * stepDur;
      const note = chord[stepIdx % chord.length] * (stepIdx >= 4 ? 2 : 1) * pitchShift;
      const noteEnv = Math.exp(-tStep * 2.8) * Math.min(1, tStep / 0.012);
      const pianoWave =
        Math.sin(2 * Math.PI * note * t) * 0.72 +
        Math.sin(2 * Math.PI * note * 2 * t) * 0.18 * Math.exp(-tStep * 4) +
        Math.sin(2 * Math.PI * note * 3 * t) * 0.06 * Math.exp(-tStep * 6);
      // Warm bass sustain
      const bassWave = Math.sin(2 * Math.PI * (chord[0] * 0.5 * pitchShift) * t) * barEnv * 0.14;
      sampleL += pianoWave * noteEnv * 0.22 + bassWave;
      sampleR += pianoWave * noteEnv * 0.2 + bassWave;
    } else if (style === 'acoustic') {
      // Plucked guitar fingerstyle pattern
      const stepDur = barSeconds / 6;
      const stepIdx = Math.floor(tInBar / stepDur);
      const tStep = tInBar - stepIdx * stepDur;
      const pattern = [0, 1, 2, 3, 2, 1];
      const f = chord[pattern[stepIdx % pattern.length]] * pitchShift;
      const pluckEnv = Math.exp(-tStep * 3.4) * Math.min(1, tStep / 0.008);
      const stringWave =
        Math.sin(2 * Math.PI * f * t) * 0.62 +
        Math.sin(2 * Math.PI * f * 2 * t) * 0.25 * Math.exp(-tStep * 5.0) +
        Math.sin(2 * Math.PI * f * 3 * t) * 0.1 * Math.exp(-tStep * 7.5);
      const pad = Math.sin(2 * Math.PI * f * 0.5 * t) * barEnv * 0.08;
      sampleL += stringWave * pluckEnv * 0.24 + pad;
      sampleR += stringWave * pluckEnv * 0.21 + pad;
    } else if (style === 'arena') {
      // Energetic rhythmic mini-game arena beat + bright melody arpeggio (16 steps per 4s bar)
      const stepDur = barSeconds / 16;
      const stepIdx = Math.floor(tInBar / stepDur);
      const tStep = tInBar - stepIdx * stepDur;
      const arpPattern = [0, 1, 2, 3, 2, 3, 1, 2, 0, 2, 3, 1, 3, 2, 1, 0];
      const f = chord[arpPattern[stepIdx % arpPattern.length]] * (stepIdx % 4 === 3 ? 2 : 1) * pitchShift;
      const leadEnv = Math.exp(-tStep * 7.5) * Math.min(1, tStep / 0.008);
      const leadWave =
        Math.sin(2 * Math.PI * f * t) * 0.52 +
        Math.sin(2 * Math.PI * f * 2 * t) * 0.22 +
        Math.sin(2 * Math.PI * f * 3 * t) * 0.08;
      // Punchy bass pulse on beats 0, 4, 8, 12
      const isBeat = stepIdx % 4 === 0;
      const bassFreq = chord[0] * 0.5 * pitchShift;
      const bassEnv = isBeat ? Math.exp(-tStep * 9.0) * Math.min(1, tStep / 0.005) : 0.25 * barEnv;
      const bassWave = Math.sin(2 * Math.PI * bassFreq * t) * bassEnv * 0.22;
      sampleL += leadWave * leadEnv * 0.22 + bassWave;
      sampleR += leadWave * leadEnv * 0.24 + bassWave;
    } else {
      // Ambient rain + soft binaural harmonic pad
      chord.forEach((f, nIdx) => {
        const w = Math.sin(2 * Math.PI * f * t) * 0.11 * barEnv;
        const detune = Math.sin(2 * Math.PI * (f + 1.5) * t) * 0.06 * barEnv;
        sampleL += w + (nIdx % 2 === 0 ? detune : 0);
        sampleR += w + (nIdx % 2 === 1 ? detune : 0);
      });
    }

    // Gentle filtered rain / vinyl warmth (stronger in 'rain', subtle in 'lofi')
    const rawNoiseL = nextRand();
    const rawNoiseR = nextRand();
    prevNoiseL = prevNoiseL * 0.92 + rawNoiseL * 0.08;
    prevNoiseR = prevNoiseR * 0.92 + rawNoiseR * 0.08;
    const noiseGain = style === 'rain' ? 0.16 : style === 'lofi' ? 0.025 : 0.008;

    // Seamless global loop boundary fade (first & last 40ms)
    const loopFade =
      Math.min(1, t / 0.04) * Math.min(1, (durationSeconds - t) / 0.04);

    left[i] = (sampleL + prevNoiseL * noiseGain) * loopFade;
    right[i] = (sampleR + prevNoiseR * noiseGain) * loopFade;
  }

  const blob = encodeWavFromSamples(left, right, SAMPLE_RATE);
  const audioUrl = URL.createObjectURL(blob);

  return {
    audioUrl,
    style,
    styleLabelVi: STYLE_LABELS[style],
    durationSeconds,
  };
}

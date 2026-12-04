/**
 * Web Audio Study Sound Synthesizer (Free, 0-Quota, 100% Royalty-Free, Offline-Ready WAV Blob URLs)
 * Produces 10+ gentle, pleasant, seamless looping ambient study tracks without external CDN or copyright limits.
 */

export type WebAudioStyleId =
  | 'lofi'
  | 'piano'
  | 'acoustic'
  | 'rain'
  | 'theta_focus'
  | 'sakura_chill'
  | 'jazz_cafe'
  | 'crystal_forest'
  | 'synth_night'
  | 'classical_strings'
  | 'arena';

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
  if (lower.includes('sakura') || lower.includes('nhật') || lower.includes('anime') || lower.includes('koto')) {
    return 'sakura_chill';
  }
  if (lower.includes('jazz') || lower.includes('cafe') || lower.includes('cà phê')) {
    return 'jazz_cafe';
  }
  if (lower.includes('rừng') || lower.includes('suối') || lower.includes('forest') || lower.includes('celesta')) {
    return 'crystal_forest';
  }
  if (lower.includes('alpha') || lower.includes('theta') || lower.includes('não') || lower.includes('nhớ lâu')) {
    return 'theta_focus';
  }
  if (lower.includes('đêm') || lower.includes('synth') || lower.includes('night') || lower.includes('deep')) {
    return 'synth_night';
  }
  if (lower.includes('violin') || lower.includes('dây') || lower.includes('strings') || lower.includes('giao hưởng')) {
    return 'classical_strings';
  }
  if (lower.includes('mưa') || lower.includes('rain') || lower.includes('ambient') || lower.includes('nature')) {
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
  lofi: 'Lofi Rhodes Chill Ôn Thi (Miễn phí)',
  piano: 'Classical Piano Tập Trung Sâu (Miễn phí)',
  acoustic: 'Acoustic Guitar Êm Dịu (Miễn phí)',
  rain: 'Mưa Nhẹ & Hòa Âm Thư Giãn (Miễn phí)',
  theta_focus: 'Sóng Alpha & Theta Nhớ Từ Vựng Lâu (Miễn phí)',
  sakura_chill: 'Sakura Nhật Bản Nhẹ Nhàng (Miễn phí)',
  jazz_cafe: 'Jazz Cafe Ôn Thi Hứng Khởi (Miễn phí)',
  crystal_forest: 'Suối Rừng Trong Lành & Chuông Gió (Miễn phí)',
  synth_night: 'Đêm Khuya Tập Trung Cao Độ (Miễn phí)',
  classical_strings: 'Dàn Dây Cổ Điển Thư Thái (Miễn phí)',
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
  theta_focus: [
    [216.0, 270.0, 324.0, 432.0],    // 432Hz warm tuning A4=432
    [192.0, 240.0, 288.0, 384.0],
    [162.0, 216.0, 270.0, 324.0],
    [180.0, 240.0, 288.0, 360.0],
  ],
  sakura_chill: [
    [293.66, 329.63, 392.0, 440.0],  // D pentatonic chime
    [246.94, 293.66, 329.63, 440.0],
    [220.0, 261.63, 329.63, 392.0],
    [261.63, 293.66, 392.0, 523.25],
  ],
  jazz_cafe: [
    [174.61, 220.0, 261.63, 329.63], // Fmaj7
    [196.0, 246.94, 293.66, 349.23], // G7
    [164.81, 196.0, 246.94, 293.66], // Em7
    [220.0, 261.63, 329.63, 392.0],  // Am7
  ],
  crystal_forest: [
    [261.63, 329.63, 440.0, 523.25], // C6
    [293.66, 349.23, 440.0, 587.33], // Dm7
    [196.0, 246.94, 329.63, 493.88], // G6
    [261.63, 329.63, 392.0, 587.33], // Cmaj9
  ],
  synth_night: [
    [130.81, 196.0, 261.63, 311.13], // Cm7 dreamy
    [116.54, 174.61, 233.08, 293.66], // Bb6
    [103.83, 155.56, 207.65, 261.63], // Abmaj7
    [98.0, 146.83, 196.0, 246.94],    // Gsus/G
  ],
  classical_strings: [
    [220.0, 261.63, 329.63, 440.0],  // Am
    [174.61, 220.0, 261.63, 349.23], // F
    [130.81, 196.0, 261.63, 329.63], // C
    [164.81, 196.0, 246.94, 329.63], // Em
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
  const pitchShift =
    style === 'rain' || style === 'theta_focus' ? 1.0 : 0.96 + (seed % 9) * 0.01;
  const chords = CHORD_SETS[style] || CHORD_SETS.lofi;
  const barSeconds = durationSeconds / chords.length;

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

    const barEnv =
      Math.min(1, tInBar / 0.18) * Math.min(1, (barSeconds - tInBar) / 0.25);

    let sampleL = 0;
    let sampleR = 0;

    if (style === 'lofi' || style === 'jazz_cafe') {
      const stepDiv = style === 'jazz_cafe' ? 0.4 : 0.5;
      chord.forEach((baseFreq, nIdx) => {
        const f = baseFreq * pitchShift;
        const warm =
          Math.sin(2 * Math.PI * f * t) * 0.62 +
          Math.sin(2 * Math.PI * f * 2 * t) * 0.14 * Math.exp(-tInBar * 1.1);
        const pan = 0.35 + (nIdx / chord.length) * 0.3;
        sampleL += warm * (1 - pan) * 0.16 * barEnv;
        sampleR += warm * pan * 0.16 * barEnv;
      });
      const stepIdx = Math.floor(tInBar / stepDiv);
      const tStep = tInBar - stepIdx * stepDiv;
      const melFreq = chord[(stepIdx + seed) % chord.length] * 2 * pitchShift;
      const bellEnv = Math.exp(-tStep * 4.5) * Math.min(1, tStep / 0.015);
      const bell = Math.sin(2 * Math.PI * melFreq * t) * bellEnv * 0.12;
      sampleL += bell * 0.55;
      sampleR += bell * 0.65;
      if (style === 'jazz_cafe') {
        const walkStep = Math.floor(tInBar / 1.0);
        const walkFreq = chord[walkStep % chord.length] * 0.5 * pitchShift;
        const walkEnv = Math.exp(-(tInBar - walkStep) * 2.2) * 0.14;
        sampleL += Math.sin(2 * Math.PI * walkFreq * t) * walkEnv;
        sampleR += Math.sin(2 * Math.PI * walkFreq * t) * walkEnv;
      }
    } else if (style === 'piano' || style === 'sakura_chill' || style === 'crystal_forest') {
      const noteCount = style === 'sakura_chill' ? 6 : 8;
      const stepDur = barSeconds / noteCount;
      const stepIdx = Math.floor(tInBar / stepDur);
      const tStep = tInBar - stepIdx * stepDur;
      const noteScale = style === 'crystal_forest' ? (stepIdx % 2 === 0 ? 2 : 1.5) : stepIdx >= 4 ? 2 : 1;
      const note = chord[stepIdx % chord.length] * noteScale * pitchShift;
      const decayRate = style === 'crystal_forest' ? 3.8 : 2.7;
      const noteEnv = Math.exp(-tStep * decayRate) * Math.min(1, tStep / 0.012);
      const pianoWave =
        Math.sin(2 * Math.PI * note * t) * 0.72 +
        Math.sin(2 * Math.PI * note * 2 * t) * 0.18 * Math.exp(-tStep * 4) +
        Math.sin(2 * Math.PI * note * 3 * t) * 0.06 * Math.exp(-tStep * 6);
      const bassWave = Math.sin(2 * Math.PI * (chord[0] * 0.5 * pitchShift) * t) * barEnv * 0.13;
      const stereoDrift = 0.5 + Math.sin(stepIdx) * 0.18;
      sampleL += pianoWave * noteEnv * 0.23 * stereoDrift + bassWave;
      sampleR += pianoWave * noteEnv * 0.23 * (1 - stereoDrift) + bassWave;
    } else if (style === 'acoustic') {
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
    } else if (style === 'theta_focus' || style === 'synth_night' || style === 'classical_strings') {
      const beatDiff = style === 'theta_focus' ? 6.0 : style === 'synth_night' ? 2.5 : 1.2;
      chord.forEach((baseF, nIdx) => {
        const f = baseF * pitchShift;
        const slowVibrato = style === 'classical_strings' ? Math.sin(2 * Math.PI * 4.5 * t) * 0.9 : 0;
        const wL =
          Math.sin(2 * Math.PI * (f + slowVibrato) * t) * 0.11 * barEnv +
          (style === 'classical_strings' ? Math.sin(2 * Math.PI * f * 2 * t) * 0.03 * barEnv : 0);
        const wR =
          Math.sin(2 * Math.PI * (f + beatDiff + slowVibrato) * t) * 0.11 * barEnv +
          (style === 'classical_strings' ? Math.sin(2 * Math.PI * f * 2 * t) * 0.03 * barEnv : 0);
        sampleL += wL * (0.85 + nIdx * 0.05);
        sampleR += wR * (0.85 + (3 - nIdx) * 0.05);
      });
      if (style === 'synth_night') {
        const pulseT = tInBar % 1.0;
        const pulse = Math.sin(2 * Math.PI * chord[2] * 2 * t) * Math.exp(-pulseT * 5.2) * 0.08;
        sampleL += pulse;
        sampleR += pulse;
      }
    } else if (style === 'arena') {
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
      const isBeat = stepIdx % 4 === 0;
      const bassFreq = chord[0] * 0.5 * pitchShift;
      const bassEnv = isBeat ? Math.exp(-tStep * 9.0) * Math.min(1, tStep / 0.005) : 0.25 * barEnv;
      const bassWave = Math.sin(2 * Math.PI * bassFreq * t) * bassEnv * 0.22;
      sampleL += leadWave * leadEnv * 0.22 + bassWave;
      sampleR += leadWave * leadEnv * 0.24 + bassWave;
    } else {
      // Ambient rain + soft harmonic pad
      chord.forEach((f, nIdx) => {
        const w = Math.sin(2 * Math.PI * f * t) * 0.11 * barEnv;
        const detune = Math.sin(2 * Math.PI * (f + 1.5) * t) * 0.06 * barEnv;
        sampleL += w + (nIdx % 2 === 0 ? detune : 0);
        sampleR += w + (nIdx % 2 === 1 ? detune : 0);
      });
    }

    const rawNoiseL = nextRand();
    const rawNoiseR = nextRand();
    prevNoiseL = prevNoiseL * 0.92 + rawNoiseL * 0.08;
    prevNoiseR = prevNoiseR * 0.92 + rawNoiseR * 0.08;
    const noiseGain =
      style === 'rain' || style === 'crystal_forest'
        ? 0.14
        : style === 'lofi' || style === 'jazz_cafe'
        ? 0.024
        : 0.008;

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

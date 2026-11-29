import { playBilingualVoiceSequence } from './voiceManager';

let activeSpeechCancel: (() => void) | null = null;

/**
 * Bilingual-aware English pronunciation helper honoring the user's selected English speaker persona.
 */
export function speakEnglish(text: string): void {
  if (!text || !text.trim()) return;
  activeSpeechCancel?.();
  activeSpeechCancel = playBilingualVoiceSequence({
    enText: text.trim(),
    gentle: true,
  });
}

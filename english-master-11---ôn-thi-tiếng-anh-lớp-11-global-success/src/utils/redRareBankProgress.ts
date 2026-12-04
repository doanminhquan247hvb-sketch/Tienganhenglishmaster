import { UNIT4_COMPREHENSIVE_BANK } from '../data/unit4ComprehensiveBank';
import { Question } from '../types';

export const RED_RARE_CHECKED_STORAGE_KEY = 'em11_red_rare_checked_ids_v1';

export type RedRareBankScope = 'core_103' | 'full_210';

export function getRedRareBankQuestions(scope: RedRareBankScope = 'core_103'): Question[] {
  if (scope === 'full_210') {
    return UNIT4_COMPREHENSIVE_BANK;
  }
  return UNIT4_COMPREHENSIVE_BANK.filter((q) => q.id.startsWith('u4-q-'));
}

export function getStoredRedRareCheckedIds(): string[] {
  try {
    const raw = localStorage.getItem(RED_RARE_CHECKED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function saveStoredRedRareCheckedIds(ids: string[]): string[] {
  const unique = Array.from(new Set(ids));
  try {
    localStorage.setItem(RED_RARE_CHECKED_STORAGE_KEY, JSON.stringify(unique));
    window.dispatchEvent(new CustomEvent('em11_red_rare_progress_changed', { detail: unique }));
  } catch {
    // Ignore storage quota errors
  }
  return unique;
}

export function getRedRareProgressStats(scope: RedRareBankScope = 'core_103') {
  const bank = getRedRareBankQuestions(scope);
  const checkedSet = new Set(getStoredRedRareCheckedIds());
  const checkedCount = bank.filter((q) => checkedSet.has(q.id)).length;
  const totalCount = bank.length;
  const percent = totalCount > 0 ? Math.round((checkedCount / totalCount) * 100) : 0;
  return {
    checkedCount,
    totalCount,
    percent,
    checkedSet,
  };
}

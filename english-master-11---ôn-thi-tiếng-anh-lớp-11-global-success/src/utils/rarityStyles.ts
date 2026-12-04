import { LATEST_SITE_CODE } from '../data/updateReleases';

export type TopicRarityTier =
  | 'default_white'
  | 'normal_green'
  | 'rare_blue'
  | 'vip_purple'
  | 'super_vip_gold'
  | 'ultra_fire_red'
  | 'dual_blue_purple';

export interface RarityLegendItem {
  tier: TopicRarityTier;
  colorName: string;
  meaning: string;
  swatchClass: string;
}

export const RARITY_LEGEND_ITEMS: RarityLegendItem[] = [
  {
    tier: 'default_white',
    colorName: 'Trắng',
    meaning: 'Mặc định',
    swatchClass: 'bg-white border-2 border-slate-300 text-slate-800',
  },
  {
    tier: 'normal_green',
    colorName: 'Xanh lá',
    meaning: 'Bình thường',
    swatchClass: 'bg-emerald-500 border border-emerald-600 text-white',
  },
  {
    tier: 'rare_blue',
    colorName: 'Xanh dương',
    meaning: 'Hiếm',
    swatchClass: 'bg-blue-600 border border-blue-700 text-white',
  },
  {
    tier: 'vip_purple',
    colorName: 'Tím',
    meaning: 'Vip',
    swatchClass: 'bg-purple-600 border border-purple-700 text-white',
  },
  {
    tier: 'super_vip_gold',
    colorName: 'Vàng',
    meaning: 'Quá vip ôn thi tuyển sinh',
    swatchClass: 'bg-amber-400 border border-amber-500 text-amber-950',
  },
  {
    tier: 'ultra_fire_red',
    colorName: 'Đỏ',
    meaning: 'Cháy rất rất là hiếm',
    swatchClass: 'bg-red-600 border border-red-700 text-white',
  },
  {
    tier: 'dual_blue_purple',
    colorName: 'Hiệu ứng Xanh dương + Tím',
    meaning: 'Thi giữa kì + cuối kì + tuyển sinh + đề kiểm tra rất hiếm (ko or đề của sở)',
    swatchClass: 'bg-gradient-to-r from-blue-600 to-purple-600 border border-indigo-400 text-white',
  },
];

/**
 * Hiệu ứng độ hiếm chỉ bật khi đang ở bản K1846 (BETA 3.7), K1867 (BETA 4.0) hoặc K1900 (BETA) trở lên;
 * Khi hạ cấp xuống các bản cũ hơn (K1834, K1800, K1782...), hiệu ứng độ hiếm tự động biến mất.
 */
export function shouldShowRarityEffects(siteCode?: string): boolean {
  const clean = (siteCode || '').trim();
  return (
    clean === LATEST_SITE_CODE ||
    clean === 'K2000' ||
    clean === 'K1999.5678' ||
    clean === 'K1999.4122' ||
    clean === 'K1999.3372' ||
    clean === 'K1999.2318' ||
    clean === 'K1999.1472' ||
    clean === 'K1980' ||
    clean === 'K1950' ||
    clean === 'K1900' ||
    clean === 'K1867' ||
    clean === 'K1846'
  );
}

export interface RarityCardVisuals {
  cardClass: string;
  tagLabel: string;
  tagClass: string;
  headerTintClass: string;
}

export function getRarityCardVisuals(
  tier: TopicRarityTier,
  enabled: boolean
): RarityCardVisuals {
  if (!enabled) {
    return {
      cardClass: 'bg-white border border-slate-200 shadow-xs',
      tagLabel: '',
      tagClass: '',
      headerTintClass: 'text-slate-700',
    };
  }

  switch (tier) {
    case 'default_white':
      return {
        cardClass: 'bg-white border-2 border-slate-300 shadow-xs',
        tagLabel: 'Trắng · Mặc định',
        tagClass: 'bg-slate-100 text-slate-800 border border-slate-300',
        headerTintClass: 'text-slate-800',
      };
    case 'normal_green':
      return {
        cardClass:
          'bg-gradient-to-br from-emerald-50 via-green-50 to-white border-2 border-emerald-500 shadow-sm',
        tagLabel: 'Xanh lá · Bình thường',
        tagClass: 'bg-emerald-600 text-white',
        headerTintClass: 'text-emerald-950',
      };
    case 'rare_blue':
      return {
        cardClass:
          'bg-gradient-to-br from-blue-50 via-sky-50 to-white border-2 border-blue-500 shadow-md shadow-blue-200/60',
        tagLabel: 'Xanh dương · Hiếm',
        tagClass: 'bg-blue-600 text-white',
        headerTintClass: 'text-blue-950',
      };
    case 'vip_purple':
      return {
        cardClass:
          'bg-gradient-to-br from-purple-50 via-fuchsia-50 to-white border-2 border-purple-500 shadow-md shadow-purple-200/70',
        tagLabel: 'Tím · Vip',
        tagClass: 'bg-purple-600 text-white',
        headerTintClass: 'text-purple-950',
      };
    case 'super_vip_gold':
      return {
        cardClass:
          'bg-gradient-to-br from-amber-50 via-yellow-50 to-orange-50 border-2 border-amber-500 shadow-lg shadow-amber-200/80',
        tagLabel: 'Vàng · Quá vip ôn thi tuyển sinh',
        tagClass: 'bg-amber-400 text-amber-950 border border-amber-500',
        headerTintClass: 'text-amber-950',
      };
    case 'ultra_fire_red':
      return {
        cardClass:
          'em-rarity-fire-red bg-gradient-to-br from-red-50 via-rose-50 to-orange-50 border-2 border-red-600 shadow-lg',
        tagLabel: 'Đỏ · Cháy rất rất là hiếm',
        tagClass: 'bg-red-600 text-white',
        headerTintClass: 'text-red-950',
      };
    case 'dual_blue_purple':
      return {
        cardClass:
          'em-rarity-blue-purple bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-100 border-2 border-indigo-600 shadow-xl',
        tagLabel: 'Xanh Dương + Tím · Giữa kì + Cuối kì + Tuyển sinh + Rất hiếm',
        tagClass: 'bg-gradient-to-r from-blue-600 to-purple-600 text-white',
        headerTintClass: 'text-indigo-950',
      };
  }
}

export function getPresetExamRarityTier(examId: string): TopicRarityTier {
  switch (examId) {
    case 'exam-unit-4-mixed-40':
    case 'exam-unit-4-mcq-40':
    case 'exam-unit-4-written-40':
      return 'dual_blue_purple';
    case 'exam-unit-4-full-103':
      return 'ultra_fire_red';
    case 'exam-k1183':
    case 'exam-wordform-k1173':
      return 'super_vip_gold';
    case 'exam-midterm-1':
    case 'exam-midterm-2':
    case 'exam-grade12-k1186':
    case 'exam-grade12-k1186-wf':
    case 'exam-grade12-k1186-tenses':
    case 'exam-grade12-k1186-rw':
      return 'vip_purple';
    case 'exam-k1190-wf-60':
    case 'exam-k1190-5873':
    case 'exam-k1190-5877':
    case 'exam-k1190-5927':
      return 'rare_blue';
    case 'exam-wordform-8':
      return 'normal_green';
    case 'exam-modal-tenses-17':
    case 'exam-pron-stress-32':
    default:
      return 'default_white';
  }
}

export type UiStyleMode = 'basic' | 'aero';

export type TextColorPresetId =
  | 'auto'
  | 'slate-dark'
  | 'pure-black'
  | 'indigo-navy'
  | 'emerald-ink'
  | 'crimson-ink'
  | 'amber-gold'
  | 'pure-white'
  | 'cool-ice-blue'
  | 'cool-arctic-cyan'
  | 'cool-glacier-teal'
  | 'cool-cobalt-frost'
  | 'cool-sapphire-night'
  | 'cool-indigo-ice'
  | 'cool-frost-violet'
  | 'cool-steel-slate'
  | 'cool-ice-sky'
  | 'cool-mint-frost'
  | 'custom';

export interface TextColorPresetOption {
  id: TextColorPresetId;
  label: string;
  hex: string;
  isLightInk: boolean;
  swatchClass: string;
  category?: 'classic' | 'cool';
}

export const TEXT_COLOR_PRESETS: TextColorPresetOption[] = [
  { id: 'auto', label: 'Tự động dễ nhìn', hex: '#0F172A', isLightInk: false, swatchClass: 'bg-slate-900', category: 'classic' },
  { id: 'pure-black', label: 'Đen tuyền (Rõ nhất)', hex: '#000000', isLightInk: false, swatchClass: 'bg-black', category: 'classic' },
  { id: 'indigo-navy', label: 'Xanh Navy đậm', hex: '#1E1B4B', isLightInk: false, swatchClass: 'bg-indigo-950', category: 'classic' },
  { id: 'emerald-ink', label: 'Xanh Ngọc lục bảo đậm', hex: '#064E3B', isLightInk: false, swatchClass: 'bg-emerald-950', category: 'classic' },
  { id: 'crimson-ink', label: 'Đỏ Đô nổi bật', hex: '#7F1D1D', isLightInk: false, swatchClass: 'bg-red-900', category: 'classic' },
  { id: 'amber-gold', label: 'Vàng Gold (Nền tối)', hex: '#FDE68A', isLightInk: true, swatchClass: 'bg-amber-300', category: 'classic' },
  { id: 'pure-white', label: 'Trắng sáng (Nền tối)', hex: '#FFFFFF', isLightInk: true, swatchClass: 'bg-white', category: 'classic' },
  // 10 Màu Chữ Tông Lạnh (Cool Tones)
  { id: 'cool-sapphire-night', label: 'Lạnh 1: Xanh Sapphire Đêm', hex: '#1E3A8A', isLightInk: false, swatchClass: 'bg-blue-900', category: 'cool' },
  { id: 'cool-cobalt-frost', label: 'Lạnh 2: Xanh Cobalt Băng', hex: '#1D4ED8', isLightInk: false, swatchClass: 'bg-blue-700', category: 'cool' },
  { id: 'cool-indigo-ice', label: 'Lạnh 3: Chàm Tuyết Đậm', hex: '#3730A3', isLightInk: false, swatchClass: 'bg-indigo-800', category: 'cool' },
  { id: 'cool-steel-slate', label: 'Lạnh 4: Xám Thép Bạc', hex: '#334155', isLightInk: false, swatchClass: 'bg-slate-700', category: 'cool' },
  { id: 'cool-ice-sky', label: 'Lạnh 5: Xanh Trời Băng', hex: '#7DD3FC', isLightInk: true, swatchClass: 'bg-sky-300', category: 'cool' },
  { id: 'cool-ice-blue', label: 'Lạnh 6: Xanh Băng Giá', hex: '#BAE6FD', isLightInk: true, swatchClass: 'bg-sky-200', category: 'cool' },
  { id: 'cool-arctic-cyan', label: 'Lạnh 7: Xanh Bắc Cực Cyan', hex: '#67E8F9', isLightInk: true, swatchClass: 'bg-cyan-300', category: 'cool' },
  { id: 'cool-glacier-teal', label: 'Lạnh 8: Ngọc Lam Sông Băng', hex: '#5EEAD4', isLightInk: true, swatchClass: 'bg-teal-300', category: 'cool' },
  { id: 'cool-mint-frost', label: 'Lạnh 9: Bạc Hà Tuyết Lạnh', hex: '#A7F3D0', isLightInk: true, swatchClass: 'bg-emerald-200', category: 'cool' },
  { id: 'cool-frost-violet', label: 'Lạnh 10: Tím Sương Băng', hex: '#C4B5FD', isLightInk: true, swatchClass: 'bg-violet-300', category: 'cool' },
];

export interface ThemeSettings {
  wallpaperEnabled: boolean;
  wallpaperUrl: string;
  wallpaperName: string;
  wallpaperSizeMb?: number;
  overlayOpacity: number; // default 0.05
  blurAmount: 'none' | 'sm' | 'md' | 'lg';
  uiStyle: UiStyleMode;
  textColorPreset: TextColorPresetId;
  customTextColor: string;
  readableContrastBoost: boolean;
}

const THEME_STORAGE_KEY = 'em11_theme_settings';

export const CURATED_WALLPAPERS = [
  {
    id: 'cyber-city',
    name: 'Thành Phố Tương Lai (Unit 3)',
    category: 'Future Cities',
    url: 'https://images.unsplash.com/photo-1508873696983-2df5293cbdaf?q=85&w=3840&auto=format&fit=crop',
    approxSizeMb: 24.5,
    previewColor: '#0f172a',
  },
  {
    id: 'smart-school',
    name: 'Trường THPT Thông Minh',
    category: 'Classroom',
    url: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?q=85&w=3840&auto=format&fit=crop',
    approxSizeMb: 28.2,
    previewColor: '#1e1b4b',
  },
  {
    id: 'green-eco',
    name: 'Sinh Thái Xanh Bền Vững (Unit 1)',
    category: 'Eco Nature',
    url: 'https://images.unsplash.com/photo-1448375240586-882707db888b?q=85&w=3840&auto=format&fit=crop',
    approxSizeMb: 32.1,
    previewColor: '#064e3b',
  },
  {
    id: 'digital-library',
    name: 'Thư Viện Học Thuật 4.0',
    category: 'Library',
    url: 'https://images.unsplash.com/photo-1521587760476-6c12a4b040da?q=85&w=3840&auto=format&fit=crop',
    approxSizeMb: 21.8,
    previewColor: '#1e293b',
  },
  {
    id: 'deep-space',
    name: 'Công Nghệ AI & Vũ Trụ Số',
    category: 'Tech Abstract',
    url: 'https://images.unsplash.com/photo-1518770660439-4636190af475?q=85&w=3840&auto=format&fit=crop',
    approxSizeMb: 26.4,
    previewColor: '#020617',
  },
];

export const DEFAULT_THEME_SETTINGS: ThemeSettings = {
  wallpaperEnabled: true,
  wallpaperUrl: CURATED_WALLPAPERS[0].url,
  wallpaperName: CURATED_WALLPAPERS[0].name,
  wallpaperSizeMb: CURATED_WALLPAPERS[0].approxSizeMb,
  overlayOpacity: 0.05,
  blurAmount: 'none',
  uiStyle: 'aero',
  textColorPreset: 'slate-dark',
  customTextColor: '#0F172A',
  readableContrastBoost: true,
};

export function isLightHexColor(hex: string): boolean {
  const cleaned = (hex || '').replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) return false;
  const r = parseInt(cleaned.slice(0, 2), 16);
  const g = parseInt(cleaned.slice(2, 4), 16);
  const b = parseInt(cleaned.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.58;
}

export function resolveEffectiveTextInk(settings: ThemeSettings): {
  primaryHex: string;
  secondaryHex: string;
  isLightInk: boolean;
} {
  if (settings.textColorPreset === 'custom') {
    const hex = /^#[0-9a-fA-F]{6}$/.test(settings.customTextColor || '')
      ? settings.customTextColor
      : '#0F172A';
    const light = isLightHexColor(hex);
    return {
      primaryHex: hex,
      secondaryHex: light ? '#CBD5E1' : '#334155',
      isLightInk: light,
    };
  }

  const found =
    TEXT_COLOR_PRESETS.find((p) => p.id === settings.textColorPreset) || TEXT_COLOR_PRESETS[0];

  return {
    primaryHex: found.hex,
    secondaryHex: found.isLightInk ? '#E2E8F0' : '#334155',
    isLightInk: found.isLightInk,
  };
}

export function applyThemeVarsToDocument(settings: ThemeSettings): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const { primaryHex, secondaryHex, isLightInk } = resolveEffectiveTextInk(settings);

  root.dataset.uiStyle = settings.uiStyle || 'aero';
  root.dataset.inkSurface = isLightInk ? 'dark' : 'light';
  root.dataset.textPreset = settings.textColorPreset || 'slate-dark';
  root.dataset.contrastBoost = settings.readableContrastBoost !== false ? 'on' : 'off';

  root.style.setProperty('--em-text-primary', primaryHex);
  root.style.setProperty('--em-text-secondary', secondaryHex);
}

export function getStoredThemeSettings(): ThemeSettings {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...DEFAULT_THEME_SETTINGS,
        ...parsed,
        overlayOpacity: typeof parsed.overlayOpacity === 'number' ? parsed.overlayOpacity : 0.05,
      };
    }
  } catch (e) {
    console.error('Failed to parse theme settings', e);
  }
  return DEFAULT_THEME_SETTINGS;
}

export function saveThemeSettings(settings: ThemeSettings): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(settings));
    applyThemeVarsToDocument(settings);
    window.dispatchEvent(new CustomEvent('em11_theme_updated', { detail: settings }));
  } catch (e) {
    console.error('Failed to save theme settings', e);
  }
}

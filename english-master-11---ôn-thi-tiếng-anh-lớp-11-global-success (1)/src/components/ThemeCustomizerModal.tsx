import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Upload,
  Check,
  Image as ImageIcon,
  Sliders,
  Layers,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  Palette,
  Sparkles,
  Square,
  Eye,
} from 'lucide-react';
import {
  ThemeSettings,
  CURATED_WALLPAPERS,
  TEXT_COLOR_PRESETS,
  TextColorPresetId,
  UiStyleMode,
  resolveEffectiveTextInk,
  saveThemeSettings,
} from '../utils/themeManager';

interface ThemeCustomizerModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentSettings: ThemeSettings;
  onUpdateSettings: (settings: ThemeSettings) => void;
}

export const ThemeCustomizerModal: React.FC<ThemeCustomizerModalProps> = ({
  isOpen,
  onClose,
  currentSettings,
  onUpdateSettings,
}) => {
  const [settings, setSettings] = useState<ThemeSettings>(currentSettings);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSettings(currentSettings);
  }, [currentSettings, isOpen]);

  if (!isOpen) return null;

  const commitUpdate = (updated: ThemeSettings) => {
    setSettings(updated);
    saveThemeSettings(updated);
    onUpdateSettings(updated);
  };

  const handleSelectWallpaper = (url: string, name: string, sizeMb: number) => {
    commitUpdate({
      ...settings,
      wallpaperEnabled: true,
      wallpaperUrl: url,
      wallpaperName: name,
      wallpaperSizeMb: sizeMb,
      overlayOpacity: 0.05,
    });
  };

  const handleToggleEnabled = (enabled: boolean) => {
    commitUpdate({
      ...settings,
      wallpaperEnabled: enabled,
      overlayOpacity: 0.05,
    });
  };

  const handleChangeUiStyle = (mode: UiStyleMode) => {
    commitUpdate({
      ...settings,
      uiStyle: mode,
    });
  };

  const handleSelectTextPreset = (presetId: TextColorPresetId) => {
    commitUpdate({
      ...settings,
      textColorPreset: presetId,
    });
  };

  const handleCustomHexChange = (hex: string) => {
    commitUpdate({
      ...settings,
      textColorPreset: 'custom',
      customTextColor: hex,
    });
  };

  const handleToggleContrastBoost = () => {
    commitUpdate({
      ...settings,
      readableContrastBoost: settings.readableContrastBoost === false,
    });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError(null);
    setUploadNotice(null);

    const sizeInMb = parseFloat((file.size / (1024 * 1024)).toFixed(2));

    if (sizeInMb > 4096) {
      setUploadError(
        `File ảnh vượt quá giới hạn tối đa 4096MB (${sizeInMb} MB). Vui lòng chọn ảnh dưới 4096MB.`
      );
      return;
    }

    if (sizeInMb < 20) {
      setUploadNotice(
        `Ảnh có dung lượng ${sizeInMb} MB (khuyến nghị chuẩn từ 20MB đến 4096MB để đạt độ nét Ultra-HD). Hệ thống đã áp dụng thành công!`
      );
    } else {
      setUploadNotice(
        `Đã tải thành công ảnh nền chất lượng cao: ${sizeInMb} MB (nằm trong chuẩn 20MB - 4096MB).`
      );
    }

    const objectUrl = URL.createObjectURL(file);
    commitUpdate({
      ...settings,
      wallpaperEnabled: true,
      wallpaperUrl: objectUrl,
      wallpaperName: file.name.slice(0, 24),
      wallpaperSizeMb: sizeInMb,
      overlayOpacity: 0.05,
    });
  };

  const scrollHorizontally = (direction: 'left' | 'right') => {
    if (scrollContainerRef.current) {
      const scrollAmount = direction === 'left' ? -320 : 320;
      scrollContainerRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  const resolvedInk = resolveEffectiveTextInk(settings);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-3xl max-w-2xl w-full border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-indigo-50/80 to-purple-50/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-md shadow-indigo-200">
              <Sliders className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <span>Giao Diện Basic/Aero, Màu Chữ &amp; Hình Nền</span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700">
                  K1782 (BETA 3.7)
                </span>
              </h2>
              <p className="text-xs text-slate-500">
                Chọn giao diện Basic / Aero, màu chữ rõ nét dễ đọc &amp; hình nền Ultra-HD
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-slate-200/80 text-slate-500 flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {/* 1. Basic vs Aero UI Mode */}
          <div className="space-y-3">
            <label className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5 uppercase tracking-wide">
              <Layers className="w-4 h-4 text-sky-600" />
              <span>Chế Độ Giao Diện (Basic / Aero)</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleChangeUiStyle('basic')}
                className={`p-4 rounded-2xl border-2 text-left transition-all ${
                  settings.uiStyle === 'basic'
                    ? 'border-indigo-600 bg-indigo-50/70 shadow-sm'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="inline-flex items-center gap-1.5 font-extrabold text-xs text-slate-900">
                    <Square className="w-4 h-4 text-slate-700" />
                    Giao diện Basic (Phẳng Rõ Nét)
                  </span>
                  {settings.uiStyle === 'basic' && (
                    <span className="px-2 py-0.5 rounded-md bg-indigo-600 text-white text-[10px] font-bold">
                      Đang bật
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Khung thẻ nền đặc 100%, viền sắc gọn, tắt hiệu ứng kính mờ — đọc chữ rõ tuyệt đối, nhẹ máy &amp; không chói mắt.
                </p>
              </button>

              <button
                type="button"
                onClick={() => handleChangeUiStyle('aero')}
                className={`p-4 rounded-2xl border-2 text-left transition-all ${
                  settings.uiStyle === 'aero'
                    ? 'border-sky-600 bg-sky-50/70 shadow-sm'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="inline-flex items-center gap-1.5 font-extrabold text-xs text-slate-900">
                    <Sparkles className="w-4 h-4 text-sky-600" />
                    Giao diện Aero (Kính Mờ Windows 7)
                  </span>
                  {settings.uiStyle === 'aero' && (
                    <span className="px-2 py-0.5 rounded-md bg-sky-600 text-white text-[10px] font-bold">
                      Đang bật
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Hiệu ứng kính mờ Aero Glass sang trọng có ánh viền sáng, xuyên nhẹ hình nền phía sau nhưng vẫn giữ độ nổi khối rõ ràng.
                </p>
              </button>
            </div>
          </div>

          {/* 2. Readable Text Color Picker */}
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <label className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5 uppercase tracking-wide">
                <Palette className="w-4 h-4 text-rose-600" />
                <span>Màu Chữ Để Nhìn Rõ Toàn Trang</span>
              </label>
              <button
                type="button"
                onClick={handleToggleContrastBoost}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                  settings.readableContrastBoost !== false
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                    : 'bg-slate-50 border-slate-200 text-slate-600'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>
                  Lớp lót chữ rõ nét: {settings.readableContrastBoost !== false ? 'BẬT' : 'TẮT'}
                </span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {TEXT_COLOR_PRESETS.filter((p) => p.category !== 'cool').map((preset) => {
                const isSelected =
                  settings.textColorPreset === preset.id ||
                  (preset.id === 'auto' && settings.textColorPreset === 'slate-dark');
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectTextPreset(preset.id)}
                    className={`flex items-center gap-2 p-2.5 rounded-xl border text-left transition-all ${
                      isSelected
                        ? 'border-indigo-600 bg-indigo-50 ring-2 ring-indigo-200'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-full shrink-0 border border-slate-300 ${preset.swatchClass}`}
                    />
                    <span className="text-[11px] font-bold text-slate-800 leading-tight">
                      {preset.label}
                    </span>
                  </button>
                );
              })}

              {/* Custom Hex Swatch */}
              <label
                className={`flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer transition-all ${
                  settings.textColorPreset === 'custom'
                    ? 'border-indigo-600 bg-indigo-50 ring-2 ring-indigo-200'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <input
                  type="color"
                  value={settings.customTextColor || '#0F172A'}
                  onChange={(e) => handleCustomHexChange(e.target.value)}
                  className="w-5 h-5 rounded cursor-pointer border-0 p-0 bg-transparent shrink-0"
                />
                <span className="text-[11px] font-bold text-slate-800 leading-tight">
                  Tự chọn màu
                </span>
              </label>
            </div>

            {/* 10 Cool Text Colors Grid */}
            <div className="pt-2 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black text-sky-800 uppercase tracking-wide">
                  10 Màu Chữ Tông Lạnh Mới (Cool Tones)
                </span>
                <span className="text-[10px] font-semibold text-sky-600">
                  4 Tông Lạnh Sâu • 6 Tông Băng Sáng
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {TEXT_COLOR_PRESETS.filter((p) => p.category === 'cool').map((preset) => {
                  const isSelected = settings.textColorPreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectTextPreset(preset.id)}
                      className={`flex items-center gap-2 p-2 rounded-xl border text-left transition-all ${
                        isSelected
                          ? 'border-sky-600 bg-sky-50 ring-2 ring-sky-200'
                          : 'border-sky-100 bg-sky-50/40 hover:border-sky-300'
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded-full shrink-0 border border-slate-300 ${preset.swatchClass}`}
                      />
                      <span className="text-[11px] font-bold text-slate-800 leading-tight">
                        {preset.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Contrast Preview Card */}
            <div
              className="p-3.5 rounded-2xl border transition-colors"
              style={{
                backgroundColor: resolvedInk.isLightInk ? '#0f172a' : '#ffffff',
                borderColor: resolvedInk.isLightInk ? '#334155' : '#cbd5e1',
              }}
            >
              <div
                className="text-xs font-extrabold"
                style={{ color: resolvedInk.primaryHex }}
              >
                Xem thử chữ hiển thị: English Master Pro [Eduction] (K2000 (Update 2) • Bản chính thức đang cập nhật)
              </div>
              <div
                className="text-[11px] mt-1 font-medium"
                style={{ color: resolvedInk.secondaryHex }}
              >
                Hệ thống tự động cân chỉnh nền sáng/tối ({resolvedInk.isLightInk ? 'Nền tối chữ sáng' : 'Nền sáng chữ đậm'}) giúp bạn luôn nhìn rõ chữ ở mọi màn hình.
              </div>
            </div>
          </div>

          {/* 3. Wallpaper Toggle */}
          <div className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 border border-slate-200">
            <div className="space-y-0.5">
              <span className="text-xs font-bold text-slate-900 block">
                Bật hình nền chủ đề toàn màn hình
              </span>
              <span className="text-[11px] text-slate-500 block">
                Áp dụng hình nền chất lượng cao phía sau giao diện {settings.uiStyle === 'basic' ? 'Basic' : 'Aero'}.
              </span>
            </div>
            <button
              type="button"
              onClick={() => handleToggleEnabled(!settings.wallpaperEnabled)}
              className={`w-12 h-6 flex items-center rounded-full p-1 transition-colors duration-300 ${
                settings.wallpaperEnabled ? 'bg-indigo-600 justify-end' : 'bg-slate-300 justify-start'
              }`}
            >
              <div className="bg-white w-4 h-4 rounded-full shadow-md" />
            </button>
          </div>

          {/* 4. Curated Wallpapers with Horizontal Scroll */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5 uppercase tracking-wide">
                <ImageIcon className="w-4 h-4 text-indigo-600" />
                <span>Kho Ảnh Nền Ultra-HD Chủ Đề</span>
              </label>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => scrollHorizontally('left')}
                  className="p-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600"
                  title="Cuộn sang trái"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollHorizontally('right')}
                  className="p-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600"
                  title="Cuộn sang phải"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div
              ref={scrollContainerRef}
              className="flex overflow-x-auto gap-3 pb-3 scrollbar-thin scrollbar-thumb-indigo-300 scrollbar-track-slate-100 snap-x"
              style={{ scrollBehavior: 'smooth' }}
            >
              {CURATED_WALLPAPERS.map((wp) => {
                const isSelected = settings.wallpaperUrl === wp.url && settings.wallpaperEnabled;
                return (
                  <div
                    key={wp.id}
                    onClick={() => handleSelectWallpaper(wp.url, wp.name, wp.approxSizeMb)}
                    className={`shrink-0 w-60 rounded-2xl border-2 cursor-pointer transition-all overflow-hidden snap-start group relative ${
                      isSelected
                        ? 'border-indigo-600 ring-2 ring-indigo-300 shadow-md scale-[1.01]'
                        : 'border-slate-200 hover:border-indigo-300'
                    }`}
                  >
                    <div className="h-24 w-full relative overflow-hidden bg-slate-900">
                      <img
                        src={wp.url}
                        alt={wp.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-slate-950/60" />
                      <div className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-black/60 text-white font-mono text-[9px] font-bold">
                        ~{wp.approxSizeMb} MB
                      </div>
                      {isSelected && (
                        <div className="absolute inset-0 flex items-center justify-center bg-indigo-900/40">
                          <div className="w-8 h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center shadow-lg">
                            <Check className="w-5 h-5" />
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="p-3 bg-white">
                      <h4 className="text-xs font-bold text-slate-900 truncate">{wp.name}</h4>
                      <div className="flex items-center justify-between text-[10px] text-slate-500 mt-0.5">
                        <span>{wp.category}</span>
                        <span className="font-semibold text-emerald-600">Độ nét cao</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 5. Upload Custom Wallpaper */}
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <label className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5 uppercase tracking-wide">
              <Upload className="w-4 h-4 text-purple-600" />
              <span>Tải Ảnh Nền Tùy Chọn (20MB Đến 4096MB)</span>
            </label>

            <div className="p-4 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 hover:bg-slate-50 transition-colors text-center space-y-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs flex items-center gap-2 mx-auto shadow-sm transition-all"
              >
                <Upload className="w-4 h-4" />
                <span>Chọn tệp ảnh nền từ thiết bị</span>
              </button>
              <div className="text-[11px] text-slate-500">
                <span>Hỗ trợ tệp ảnh PNG, JPG, WEBP • Khung dung lượng: </span>
                <strong className="text-indigo-700">20MB – 4096MB (4GB)</strong>
              </div>
            </div>

            {uploadError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{uploadError}</span>
              </div>
            )}

            {uploadNotice && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                <span>{uploadNotice}</span>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between bg-slate-50">
          <div className="text-xs text-slate-500 font-medium truncate max-w-xs">
            Kiểu: <strong className="text-slate-800">{settings.uiStyle === 'basic' ? 'Basic' : 'Aero'}</strong> • Nền: <strong className="text-slate-800">{settings.wallpaperName}</strong>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="py-2 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-xs transition-colors"
          >
            Áp Dụng &amp; Đóng
          </button>
        </div>
      </div>
    </div>
  );
};

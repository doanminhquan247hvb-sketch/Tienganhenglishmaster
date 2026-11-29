import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Scissors,
  Download,
  Upload,
  CheckCircle2,
  Grid,
  Image as ImageIcon,
  Sparkles,
  Layers,
} from 'lucide-react';

interface ImageCropSlicerModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultImageUrl?: string;
  galleryImages?: Array<{ id: string; name: string; url: string }>;
}

export const CROP_GRID_PRESETS = [
  '1x1', '1x2', '1x3', '1x4', '1x5', '1x6',
  '2x2', '2x3', '2x4',
  '3x3', '3x4', '3x6',
  '4x4', '4x5', '4x6', '4x3', '4x2',
  '5x2', '5x3', '5x4', '5x5', '5x6',
  '6x1', '6x2', '6x3', '6x4', '6x5', '6x6'
];

export const ImageCropSlicerModal: React.FC<ImageCropSlicerModalProps> = ({
  isOpen,
  onClose,
  defaultImageUrl = '/assets/aistudio/image_86eaff7a.png',
  galleryImages = [],
}) => {
  const [selectedImage, setSelectedImage] = useState<string>(defaultImageUrl);
  const [selectedPreset, setSelectedPreset] = useState<string>('6x6');
  const [customImage, setCustomImage] = useState<string | null>(null);
  const [slicePattern, setSlicePattern] = useState<'grid' | 'diagonal_x' | 'diagonal_slash' | 'vertical' | 'horizontal'>('diagonal_x');
  const [slicedTiles, setSlicedTiles] = useState<Array<{ r: number; c: number; tag?: string; dataUrl: string }>>([]);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [downloadProgress, setDownloadProgress] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Helper to ensure clean URL
  const getCleanUrl = (url: string): string => {
    if (!url) return '';
    let clean = url.replace(/^\/?public\//, '/');
    if (!clean.startsWith('/') && !clean.startsWith('http')) {
      clean = '/' + clean;
    }
    return clean;
  };

  const activeImageUrl = customImage || getCleanUrl(selectedImage);

  // Parse rows and cols
  const [rows, cols] = selectedPreset.split('x').map((v) => parseInt(v, 10));

  // Slice image using HTML5 Canvas (Ngang, Dọc, Chéo Chữ X, Chéo 1 Đường, Lưới)
  useEffect(() => {
    if (!isOpen || !activeImageUrl) return;

    setIsProcessing(true);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = activeImageUrl;

    img.onload = () => {
      const naturalW = img.naturalWidth || 800;
      const naturalH = img.naturalHeight || 1200;

      const tileW = Math.floor(naturalW / cols);
      const tileH = Math.floor(naturalH / rows);

      const tiles: Array<{ r: number; c: number; tag?: string; dataUrl: string }> = [];

      if (slicePattern === 'diagonal_x') {
        // Cắt Chéo Chữ X 4 Tam Giác (Trên, Phải, Dưới, Trái) chuẩn nét vẽ X ví dụ của người dùng!
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const cx = tileW / 2;
            const cy = tileH / 2;

            // 1. Tam Giác Phía Trên (Top)
            const canvasTop = document.createElement('canvas');
            canvasTop.width = tileW;
            canvasTop.height = tileH;
            const ctxTop = canvasTop.getContext('2d');
            if (ctxTop) {
              ctxTop.beginPath();
              ctxTop.moveTo(0, 0);
              ctxTop.lineTo(tileW, 0);
              ctxTop.lineTo(cx, cy);
              ctxTop.closePath();
              ctxTop.clip();
              ctxTop.drawImage(img, c * tileW, r * tileH, tileW, tileH, 0, 0, tileW, tileH);
              tiles.push({ r: r + 1, c: c + 1, tag: `ChuX_Tren_${r + 1}_${c + 1}`, dataUrl: canvasTop.toDataURL('image/png') });
            }

            // 2. Tam Giác Phía Phải (Right)
            const canvasRight = document.createElement('canvas');
            canvasRight.width = tileW;
            canvasRight.height = tileH;
            const ctxRight = canvasRight.getContext('2d');
            if (ctxRight) {
              ctxRight.beginPath();
              ctxRight.moveTo(tileW, 0);
              ctxRight.lineTo(tileW, tileH);
              ctxRight.lineTo(cx, cy);
              ctxRight.closePath();
              ctxRight.clip();
              ctxRight.drawImage(img, c * tileW, r * tileH, tileW, tileH, 0, 0, tileW, tileH);
              tiles.push({ r: r + 1, c: c + 1, tag: `ChuX_Phai_${r + 1}_${c + 1}`, dataUrl: canvasRight.toDataURL('image/png') });
            }

            // 3. Tam Giác Phía Dưới (Bottom)
            const canvasBot = document.createElement('canvas');
            canvasBot.width = tileW;
            canvasBot.height = tileH;
            const ctxBot = canvasBot.getContext('2d');
            if (ctxBot) {
              ctxBot.beginPath();
              ctxBot.moveTo(tileW, tileH);
              ctxBot.lineTo(0, tileH);
              ctxBot.lineTo(cx, cy);
              ctxBot.closePath();
              ctxBot.clip();
              ctxBot.drawImage(img, c * tileW, r * tileH, tileW, tileH, 0, 0, tileW, tileH);
              tiles.push({ r: r + 1, c: c + 1, tag: `ChuX_Duoi_${r + 1}_${c + 1}`, dataUrl: canvasBot.toDataURL('image/png') });
            }

            // 4. Tam Giác Phía Trái (Left)
            const canvasLeft = document.createElement('canvas');
            canvasLeft.width = tileW;
            canvasLeft.height = tileH;
            const ctxLeft = canvasLeft.getContext('2d');
            if (ctxLeft) {
              ctxLeft.beginPath();
              ctxLeft.moveTo(0, tileH);
              ctxLeft.lineTo(0, 0);
              ctxLeft.lineTo(cx, cy);
              ctxLeft.closePath();
              ctxLeft.clip();
              ctxLeft.drawImage(img, c * tileW, r * tileH, tileW, tileH, 0, 0, tileW, tileH);
              tiles.push({ r: r + 1, c: c + 1, tag: `ChuX_Trai_${r + 1}_${c + 1}`, dataUrl: canvasLeft.toDataURL('image/png') });
            }
          }
        }
      } else if (slicePattern === 'diagonal_slash') {
        // Cắt Chéo 1 Đường (Tam giác chéo A & B)
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            // Tam Giác Trên-Phải (A)
            const canvasA = document.createElement('canvas');
            canvasA.width = tileW;
            canvasA.height = tileH;
            const ctxA = canvasA.getContext('2d');
            if (ctxA) {
              ctxA.beginPath();
              ctxA.moveTo(0, 0);
              ctxA.lineTo(tileW, 0);
              ctxA.lineTo(tileW, tileH);
              ctxA.closePath();
              ctxA.clip();
              ctxA.drawImage(img, c * tileW, r * tileH, tileW, tileH, 0, 0, tileW, tileH);
              tiles.push({ r: r + 1, c: c + 1, tag: `CheoA_${r + 1}_${c + 1}`, dataUrl: canvasA.toDataURL('image/png') });
            }

            // Tam Giác Dưới-Trái (B)
            const canvasB = document.createElement('canvas');
            canvasB.width = tileW;
            canvasB.height = tileH;
            const ctxB = canvasB.getContext('2d');
            if (ctxB) {
              ctxB.beginPath();
              ctxB.moveTo(0, 0);
              ctxB.lineTo(tileW, tileH);
              ctxB.lineTo(0, tileH);
              ctxB.closePath();
              ctxB.clip();
              ctxB.drawImage(img, c * tileW, r * tileH, tileW, tileH, 0, 0, tileW, tileH);
              tiles.push({ r: r + 1, c: c + 1, tag: `CheoB_${r + 1}_${c + 1}`, dataUrl: canvasB.toDataURL('image/png') });
            }
          }
        }
      } else if (slicePattern === 'vertical') {
        // Cắt Lướt Cột Dọc (1xCols)
        for (let c = 0; c < cols; c++) {
          const canvas = document.createElement('canvas');
          canvas.width = tileW;
          canvas.height = naturalH;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, c * tileW, 0, tileW, naturalH, 0, 0, tileW, naturalH);
            const dataUrl = canvas.toDataURL('image/png');
            tiles.push({ r: 1, c: c + 1, tag: `Cot_Doc_${c + 1}`, dataUrl });
          }
        }
      } else if (slicePattern === 'horizontal') {
        // Cắt Lướt Hàng Ngang (Rowsx1)
        for (let r = 0; r < rows; r++) {
          const canvas = document.createElement('canvas');
          canvas.width = naturalW;
          canvas.height = tileH;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, r * tileH, naturalW, tileH, 0, 0, naturalW, tileH);
            const dataUrl = canvas.toDataURL('image/png');
            tiles.push({ r: r + 1, c: 1, tag: `Hang_Ngang_${r + 1}`, dataUrl });
          }
        }
      } else {
        // Cắt Lưới Ngang & Dọc Chuẩn (Grid)
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const canvas = document.createElement('canvas');
            canvas.width = tileW;
            canvas.height = tileH;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(img, c * tileW, r * tileH, tileW, tileH, 0, 0, tileW, tileH);
              const dataUrl = canvas.toDataURL('image/png');
              tiles.push({ r: r + 1, c: c + 1, dataUrl });
            }
          }
        }
      }

      setSlicedTiles(tiles);
      setIsProcessing(false);
    };

    img.onerror = () => {
      console.error('Failed to load image for canvas slicing:', activeImageUrl);
      setIsProcessing(false);
    };
  }, [isOpen, activeImageUrl, selectedPreset, rows, cols, slicePattern]);

  if (!isOpen) return null;

  // Single Tile Download
  const downloadSingleTile = (tile: { r: number; c: number; tag?: string; dataUrl: string }) => {
    const a = document.createElement('a');
    a.href = tile.dataUrl;
    const tagStr = tile.tag ? `_${tile.tag}` : `_hang${tile.r}_cot${tile.c}`;
    a.download = `cat_anh_${slicePattern}_${selectedPreset}${tagStr}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // Download all tiles sequentially
  const downloadAllTiles = async () => {
    if (slicedTiles.length === 0) return;
    setDownloadProgress(`Đang tải toàn bộ ${slicedTiles.length} mảnh cắt...`);

    for (let i = 0; i < slicedTiles.length; i++) {
      const tile = slicedTiles[i];
      downloadSingleTile(tile);
      await new Promise((res) => setTimeout(res, 180)); // 180ms delay between downloads
    }

    setDownloadProgress(`Đã hoàn tất tải xuống ${slicedTiles.length} ảnh mảnh cắt!`);
    setTimeout(() => setDownloadProgress(null), 3000);
  };

  const handleCustomUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setCustomImage(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const previewGridCols =
    slicePattern === 'horizontal'
      ? 1
      : slicePattern === 'diagonal_x' || slicePattern === 'diagonal_slash'
      ? cols * 2
      : cols;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto animate-fade-in">
      <div className="bg-white rounded-3xl max-w-5xl w-full p-5 sm:p-8 shadow-2xl border border-indigo-100 space-y-6 relative my-auto max-h-[92vh] overflow-y-auto">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-500 via-orange-500 to-red-600 text-white flex items-center justify-center shadow-lg shadow-orange-200 shrink-0">
            <Scissors className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg sm:text-xl font-black text-slate-900">
                Công Cụ Cắt Hình Ảnh Tùy Chỉnh Hướng (Ngang / Dọc / Chéo)
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-orange-100 text-orange-900 font-bold text-[10px] border border-orange-200">
                4 Kiểu Hướng Cắt & 28 Lưới
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Chỉnh hướng cắt hình lướt Ngang, Dọc hoặc Chéo Tam Giác và chọn trong 28 kích thước lưới để tải từng mảnh PNG về máy.
            </p>
          </div>
        </div>

        {/* Slice Pattern Mode Selector (Ngang, Dọc, Chéo Chữ X, Chéo 1 Đường, Lưới) */}
        <div className="bg-gradient-to-r from-orange-50 to-amber-50 p-4 rounded-2xl border border-orange-200 space-y-2">
          <div className="flex items-center justify-between text-xs font-black uppercase text-slate-800">
            <span className="flex items-center gap-1.5">
              <Scissors className="w-4 h-4 text-orange-600 animate-pulse" />
              <span>Chỉnh Hướng Cắt Hình Tải Về:</span>
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-orange-600 text-white font-mono text-[10px] font-bold">
              {slicePattern === 'diagonal_x' && '❌ Cắt Chéo Chữ X (4 Tam Giác)'}
              {slicePattern === 'diagonal_slash' && '📐 Cắt Chéo 1 Đường (2 Tam Giác)'}
              {slicePattern === 'grid' && '🔲 Cắt Lưới Ngang & Dọc'}
              {slicePattern === 'vertical' && '📊 Cắt Lướt Cột Dọc'}
              {slicePattern === 'horizontal' && '📑 Cắt Lướt Hàng Ngang'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1">
            <button
              type="button"
              onClick={() => setSlicePattern('diagonal_x')}
              className={`p-2.5 rounded-xl font-bold text-xs border transition-all flex flex-col items-center justify-center gap-1 ${
                slicePattern === 'diagonal_x'
                  ? 'bg-orange-600 text-white border-orange-600 shadow-md ring-2 ring-orange-300'
                  : 'bg-white text-slate-700 hover:bg-orange-100 border-slate-200'
              }`}
            >
              <span className="text-sm">❌</span>
              <span>1. Cắt Chéo Chữ X (4 Tam Giác)</span>
            </button>

            <button
              type="button"
              onClick={() => setSlicePattern('diagonal_slash')}
              className={`p-2.5 rounded-xl font-bold text-xs border transition-all flex flex-col items-center justify-center gap-1 ${
                slicePattern === 'diagonal_slash'
                  ? 'bg-orange-600 text-white border-orange-600 shadow-md ring-2 ring-orange-300'
                  : 'bg-white text-slate-700 hover:bg-orange-100 border-slate-200'
              }`}
            >
              <span className="text-sm">📐</span>
              <span>2. Cắt Chéo 1 Đường</span>
            </button>

            <button
              type="button"
              onClick={() => setSlicePattern('grid')}
              className={`p-2.5 rounded-xl font-bold text-xs border transition-all flex flex-col items-center justify-center gap-1 ${
                slicePattern === 'grid'
                  ? 'bg-orange-600 text-white border-orange-600 shadow-md ring-2 ring-orange-300'
                  : 'bg-white text-slate-700 hover:bg-orange-100 border-slate-200'
              }`}
            >
              <span className="text-sm">🔲</span>
              <span>3. Lưới Ngang & Dọc</span>
            </button>

            <button
              type="button"
              onClick={() => setSlicePattern('vertical')}
              className={`p-2.5 rounded-xl font-bold text-xs border transition-all flex flex-col items-center justify-center gap-1 ${
                slicePattern === 'vertical'
                  ? 'bg-orange-600 text-white border-orange-600 shadow-md ring-2 ring-orange-300'
                  : 'bg-white text-slate-700 hover:bg-orange-100 border-slate-200'
              }`}
            >
              <span className="text-sm">📊</span>
              <span>4. Cắt Lướt Dọc</span>
            </button>

            <button
              type="button"
              onClick={() => setSlicePattern('horizontal')}
              className={`p-2.5 rounded-xl font-bold text-xs border transition-all flex flex-col items-center justify-center gap-1 ${
                slicePattern === 'horizontal'
                  ? 'bg-orange-600 text-white border-orange-600 shadow-md ring-2 ring-orange-300'
                  : 'bg-white text-slate-700 hover:bg-orange-100 border-slate-200'
              }`}
            >
              <span className="text-sm">📑</span>
              <span>5. Cắt Lướt Ngang</span>
            </button>
          </div>
        </div>

        {/* Preset Selector Buttons (28 presets) */}
        <div className="space-y-2 bg-slate-50 p-4 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between text-xs font-black uppercase text-slate-800">
            <span className="flex items-center gap-1.5">
              <Grid className="w-4 h-4 text-orange-600" />
              <span>Chọn Kích Thước Kéo Lưới (28 Kiểu Khác Nhau)</span>
            </span>
            <span className="text-orange-600 font-mono font-bold">
              Kích thước: {selectedPreset} ({slicedTiles.length} Mảnh Cắt)
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5 pt-1">
            {CROP_GRID_PRESETS.map((preset) => {
              const isSelected = selectedPreset === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setSelectedPreset(preset)}
                  className={`px-3 py-1.5 rounded-xl font-mono text-xs font-bold border transition-all ${
                    isSelected
                      ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white border-orange-500 shadow-md ring-2 ring-orange-200 scale-105'
                      : 'bg-white text-slate-700 hover:bg-orange-50 border-slate-200'
                  }`}
                >
                  {preset}
                </button>
              );
            })}
          </div>
        </div>

        {/* Gallery Image Selector */}
        {galleryImages.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-slate-700">
              <span className="flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-indigo-600" />
                <span>Chọn ảnh từ bộ sưu tập 29 ảnh chân dung đơn Hàn Thuyên:</span>
              </span>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-xs text-indigo-600 hover:underline font-bold flex items-center gap-1"
              >
                <Upload className="w-3.5 h-3.5" /> Tải ảnh riêng từ máy
              </button>
            </div>

            <div className="flex gap-2.5 overflow-x-auto pb-3 scrollbar-thin scrollbar-thumb-slate-300">
              {galleryImages.map((img) => {
                const isSelected = selectedImage === img.url && !customImage;
                return (
                  <div
                    key={img.id}
                    onClick={() => {
                      setCustomImage(null);
                      setSelectedImage(img.url);
                    }}
                    className={`w-16 sm:w-20 aspect-[3/4] rounded-2xl border-2 overflow-hidden cursor-pointer shrink-0 transition-all bg-slate-900 ${
                      isSelected
                        ? 'border-orange-500 ring-2 ring-orange-300 scale-105 shadow-md'
                        : 'border-slate-200 hover:border-orange-300'
                    }`}
                  >
                    <img
                      src={getCleanUrl(img.url)}
                      alt={img.name}
                      className="w-full h-full object-cover object-top"
                    />
                  </div>
                );
              })}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleCustomUpload}
              className="hidden"
            />
          </div>
        )}

        {/* Grid Preview & Batch Action */}
        <div className="bg-slate-900 rounded-3xl p-5 text-white space-y-4 shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2 text-xs font-bold">
              <Layers className="w-4 h-4 text-amber-400" />
              <span>Xem Trước Lưới Cắt {selectedPreset} ({slicedTiles.length} Mảnh)</span>
            </div>
            <button
              type="button"
              onClick={downloadAllTiles}
              disabled={isProcessing || slicedTiles.length === 0}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-black text-xs shadow-lg transition-all flex items-center gap-2 disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              <span>Tải Toàn Bộ {slicedTiles.length} Mảnh PNG</span>
            </button>
          </div>

          {downloadProgress && (
            <div className="p-3 bg-amber-500/20 border border-amber-400/40 rounded-xl text-amber-300 text-xs font-bold text-center animate-pulse">
              {downloadProgress}
            </div>
          )}

          {/* Grid Render Preview */}
          {isProcessing ? (
            <div className="h-64 flex items-center justify-center text-slate-400 text-xs gap-2">
              <Sparkles className="w-5 h-5 animate-spin text-amber-400" />
              <span>Đang xử lý cắt ảnh theo lưới {selectedPreset}...</span>
            </div>
          ) : (
            <div className="grid gap-1 bg-slate-950 p-3 rounded-2xl max-w-lg mx-auto" style={{
              gridTemplateColumns: `repeat(${previewGridCols}, minmax(0, 1fr))`,
            }}>
              {slicedTiles.map((tile, idx) => (
                <div
                  key={`tile-${tile.r}-${tile.c}-${tile.tag || ''}-${idx}`}
                  onClick={() => downloadSingleTile(tile)}
                  className="relative group cursor-pointer bg-slate-800 rounded overflow-hidden border border-slate-700/60 hover:border-amber-400 transition-all hover:scale-105 flex items-center justify-center p-0.5"
                  title={`Bấm để tải mảnh ${tile.tag || `Hàng ${tile.r}, Cột ${tile.c}`}`}
                >
                  <img
                    src={tile.dataUrl}
                    alt={`Tile ${tile.tag || `${tile.r}-${tile.c}`}`}
                    className="w-full h-full object-contain block"
                  />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <Download className="w-4 h-4 text-white" />
                  </div>
                  <div className="absolute bottom-0.5 right-0.5 bg-black/70 text-[7px] font-mono text-amber-300 px-1 rounded pointer-events-none max-w-full truncate">
                    {tile.tag
                      ? tile.tag.replace(/ChuX_|CheoA_|CheoB_|Cot_Doc_|Hang_Ngang_/, '')
                      : `${tile.r}-${tile.c}`}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer info */}
        <div className="flex items-center justify-between text-xs text-slate-500 border-t border-slate-100 pt-3">
          <span>Bấm vào bất kỳ mảnh cắt nào bên trên để tải mảnh đó xuống máy.</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold"
          >
            Đóng cửa sổ
          </button>
        </div>
      </div>
    </div>
  );
};

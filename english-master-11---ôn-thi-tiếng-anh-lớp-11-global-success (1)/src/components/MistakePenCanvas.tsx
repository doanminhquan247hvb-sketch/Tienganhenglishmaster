import React, { useEffect, useRef, useState } from 'react';
import { PenTool, RotateCcw, Trash2, Sparkles, Eye, EyeOff } from 'lucide-react';

interface StrokePoint {
  x: number;
  y: number;
}

interface PenStroke {
  color: string;
  width: number;
  points: StrokePoint[];
}

interface MistakePenCanvasProps {
  children: React.ReactNode;
  unitId: string;
  clueHintText?: string;
  defaultPenActive?: boolean;
  hideTextMode?: boolean;
  onToggleHideText?: () => void;
}

const PEN_COLORS = [
  { id: 'red', hex: '#e11d48', label: 'Đỏ (Khoanh lỗi)' },
  { id: 'blue', hex: '#2563eb', label: 'Xanh (Ghi chú)' },
  { id: 'amber', hex: '#d97706', label: 'Cam (Dấu hiệu)' },
];

export const MistakePenCanvas: React.FC<MistakePenCanvasProps> = ({
  children,
  unitId,
  clueHintText,
  defaultPenActive = true,
  hideTextMode = false,
  onToggleHideText,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [penActive, setPenActive] = useState<boolean>(defaultPenActive);
  const [penColor, setPenColor] = useState<string>(PEN_COLORS[0].hex);
  const [penWidth, setPenWidth] = useState<number>(3);
  const [strokes, setStrokes] = useState<PenStroke[]>([]);
  const [isDrawing, setIsDrawing] = useState<boolean>(false);
  const activeStrokeRef = useRef<PenStroke | null>(null);
  const aiAnimRafRef = useRef<number | null>(null);

  // Redraw all stored strokes crisply on canvas resize or stroke update
  const redrawCanvas = (list: PenStroke[]) => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = container.getBoundingClientRect();
    const targetW = Math.max(100, Math.round(rect.width * dpr));
    const targetH = Math.max(80, Math.round(rect.height * dpr));

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const stroke of list) {
      if (stroke.points.length === 0) continue;
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.width;
      ctx.beginPath();
      ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
      if (stroke.points.length === 1) {
        ctx.lineTo(stroke.points[0].x + 0.5, stroke.points[0].y + 0.5);
      } else {
        for (let i = 1; i < stroke.points.length; i++) {
          ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
        }
      }
      ctx.stroke();
    }
    ctx.restore();
  };

  useEffect(() => {
    setStrokes([]);
  }, [unitId]);

  useEffect(() => {
    redrawCanvas(strokes);
    const onResize = () => redrawCanvas(strokes);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [strokes, hideTextMode]);

  useEffect(() => {
    return () => {
      if (aiAnimRafRef.current) {
        cancelAnimationFrame(aiAnimRafRef.current);
      }
    };
  }, []);

  const getLocalCoords = (e: React.PointerEvent<HTMLCanvasElement>): StrokePoint => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.max(2, Math.min(rect.width - 2, e.clientX - rect.left)),
      y: Math.max(2, Math.min(rect.height - 2, e.clientY - rect.top)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!penActive) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    const pt = getLocalCoords(e);
    const fresh: PenStroke = {
      color: penColor,
      width: penWidth,
      points: [pt],
    };
    activeStrokeRef.current = fresh;
    setIsDrawing(true);
    redrawCanvas([...strokes, fresh]);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !activeStrokeRef.current) return;
    e.preventDefault();
    const pt = getLocalCoords(e);
    activeStrokeRef.current.points.push(pt);
    redrawCanvas([...strokes, activeStrokeRef.current]);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !activeStrokeRef.current) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    const finished = activeStrokeRef.current;
    activeStrokeRef.current = null;
    setIsDrawing(false);
    setStrokes((prev) => [...prev, finished]);
  };

  const handleUndo = () => {
    setStrokes((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    setStrokes([]);
  };

  // Animated AI hand-drawn oval circle guiding the student where to focus
  const handleAiDemoCircle = () => {
    const container = containerRef.current;
    if (!container) return;
    if (aiAnimRafRef.current) {
      cancelAnimationFrame(aiAnimRafRef.current);
    }

    const rect = container.getBoundingClientRect();
    const cx = rect.width * 0.52;
    const cy = rect.height * 0.52;
    const rx = Math.max(48, Math.min(130, rect.width * 0.24));
    const ry = Math.max(22, Math.min(44, rect.height * 0.28));

    const totalSteps = 28;
    const demoPoints: StrokePoint[] = [];
    for (let i = 0; i <= totalSteps; i++) {
      const theta = -Math.PI * 0.4 + (i / totalSteps) * (Math.PI * 2.08);
      demoPoints.push({
        x: cx + Math.cos(theta) * rx,
        y: cy + Math.sin(theta) * ry,
      });
    }

    let step = 1;
    const baseStrokes = [...strokes];
    const animate = () => {
      const partial: PenStroke = {
        color: '#e11d48',
        width: 3.5,
        points: demoPoints.slice(0, step),
      };
      redrawCanvas([...baseStrokes, partial]);
      step += 2;
      if (step <= demoPoints.length) {
        aiAnimRafRef.current = requestAnimationFrame(animate);
      } else {
        setStrokes((prev) => [
          ...prev,
          { color: '#e11d48', width: 3.5, points: demoPoints },
        ]);
      }
    };
    aiAnimRafRef.current = requestAnimationFrame(animate);
  };

  return (
    <div className="space-y-2">
      {/* Real Pen Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-100 border border-slate-200 text-[11px]">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPenActive((prev) => !prev)}
            className={`px-2.5 py-1 rounded-lg font-extrabold flex items-center gap-1 transition-colors ${
              penActive
                ? 'bg-rose-600 text-white shadow-2xs'
                : 'bg-white text-slate-700 border border-slate-300'
            }`}
          >
            <PenTool className="w-3.5 h-3.5" />
            <span>{penActive ? 'Bút khoanh thật: ĐANG BẬT' : 'Bật bút khoanh'}</span>
          </button>

          {PEN_COLORS.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setPenColor(c.hex);
                setPenActive(true);
              }}
              title={c.label}
              className={`w-5 h-5 rounded-full border-2 transition-transform ${
                penColor === c.hex && penActive
                  ? 'border-slate-900 scale-110'
                  : 'border-white'
              }`}
              style={{ backgroundColor: c.hex }}
            />
          ))}

          <button
            type="button"
            onClick={() => setPenWidth((w) => (w === 3 ? 5 : 3))}
            className="px-2 py-1 rounded-lg bg-white border border-slate-300 text-slate-700 font-bold"
            title="Đổi độ dày ngòi bút"
          >
            {penWidth === 3 ? 'Nét mảnh' : 'Nét đậm'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleAiDemoCircle}
            className="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 font-bold flex items-center gap-1"
            title={clueHintText || 'Vẽ vòng tròn mẫu hướng dẫn chỗ cần chú ý'}
          >
            <Sparkles className="w-3 h-3 text-amber-700" />
            <span>AI Khoanh Mẫu</span>
          </button>

          {onToggleHideText && (
            <button
              type="button"
              onClick={onToggleHideText}
              className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-bold flex items-center gap-1"
            >
              {hideTextMode ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
              <span>{hideTextMode ? 'Hiện gợi ý chữ' : 'Tập trung Nghe & Khoanh'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleUndo}
            disabled={strokes.length === 0}
            className="p-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 disabled:opacity-40"
            title="Hoàn tác nét vừa khoanh"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleClear}
            disabled={strokes.length === 0}
            className="p-1.5 rounded-lg bg-white border border-slate-300 text-rose-700 disabled:opacity-40"
            title="Xóa toàn bộ nét khoanh"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Layered Content + Interactive Real Pen Canvas */}
      <div
        ref={containerRef}
        className="relative rounded-xl bg-white border-2 border-dashed border-slate-300 overflow-hidden"
      >
        <div className="p-4 sm:p-5 select-none">{children}</div>

        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`absolute inset-0 w-full h-full ${
            penActive
              ? 'cursor-crosshair touch-none pointer-events-auto'
              : 'pointer-events-none'
          }`}
        />

        {penActive && strokes.length === 0 && (
          <div className="pointer-events-none absolute bottom-1.5 right-2.5 text-[10px] font-bold text-rose-500/80">
            ✏️ Kéo chuột / chạm ngón tay để tự khoanh tròn trực tiếp lên câu
          </div>
        )}
      </div>
    </div>
  );
};

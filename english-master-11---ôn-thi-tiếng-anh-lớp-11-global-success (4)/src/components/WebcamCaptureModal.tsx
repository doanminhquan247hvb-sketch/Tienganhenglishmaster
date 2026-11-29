import React, { useState, useRef, useEffect } from 'react';
import { Camera, X, RefreshCw, CheckCircle2, AlertCircle, ShieldCheck, Upload } from 'lucide-react';

interface WebcamCaptureModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCapture: (base64Image: string) => void;
}

export const WebcamCaptureModal: React.FC<WebcamCaptureModalProps> = ({
  isOpen,
  onClose,
  onCapture,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      startCamera();
    } else {
      stopCamera();
    }

    return () => {
      stopCamera();
    };
  }, [isOpen]);

  const startCamera = async () => {
    setIsStarting(true);
    setCameraError(null);
    setCapturedImage(null);

    try {
      // Prompt browser permission prompt
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: 'user', // Default front/webcam camera
        },
        audio: false,
      });

      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        await videoRef.current.play();
      }
    } catch (err: any) {
      console.error('Camera access error:', err);
      setCameraError(
        'Trình duyệt/hệ thống đang hạn chế webcam trực tiếp. Vui lòng bấm nút "Cấp Quyền Camera Tại Chỗ" bên dưới hoặc sử dụng "Chụp Nhanh Bằng Camera Hệ Thống".'
      );
    } finally {
      setIsStarting(false);
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      setStream(null);
    }
  };

  const handleTakeSnapshot = () => {
    if (!videoRef.current || !canvasRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;

    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
      setCapturedImage(dataUrl);
      stopCamera();
    }
  };

  const handleNativeFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      onCapture(dataUrl);
      onClose();
    };
    reader.readAsDataURL(file);
  };

  const handleConfirmSnapshot = () => {
    if (capturedImage) {
      onCapture(capturedImage);
      onClose();
    }
  };

  const handleRetake = () => {
    startCamera();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-slate-900 rounded-3xl max-w-xl w-full p-6 text-white shadow-2xl relative border border-slate-800 space-y-4 animate-fade-in">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-all z-10"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Title */}
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-xl bg-indigo-600 text-white">
            <Camera className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-black tracking-tight">Cấp Quyền & Chụp Ảnh Bằng Camera</h3>
            <p className="text-xs text-slate-400">Hỗ trợ Webcam máy tính & Camera thiết bị</p>
          </div>
        </div>

        {/* Viewfinder / Video Container */}
        <div className="relative aspect-video rounded-2xl overflow-hidden bg-black border border-slate-800 flex items-center justify-center">
          {isStarting && (
            <div className="text-center space-y-2">
              <RefreshCw className="w-8 h-8 text-indigo-400 animate-spin mx-auto" />
              <p className="text-xs text-slate-300">Đang khởi động Camera máy tính...</p>
            </div>
          )}

          {cameraError && (
            <div className="p-6 text-center space-y-4 max-w-md">
              <AlertCircle className="w-10 h-10 text-amber-400 mx-auto" />
              <p className="text-xs text-slate-200 font-bold leading-relaxed">{cameraError}</p>
              
              <div className="flex flex-col sm:flex-row items-center justify-center gap-2 pt-2">
                {/* Re-trigger permission request */}
                <button
                  type="button"
                  onClick={startCamera}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-md"
                >
                  <ShieldCheck className="w-4 h-4 text-amber-300" />
                  <span>Cấp Quyền Camera Tại Chỗ & Thử Lại</span>
                </button>

                {/* Direct Native OS Camera Trigger */}
                <button
                  type="button"
                  onClick={() => nativeCameraInputRef.current?.click()}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-md"
                >
                  <Camera className="w-4 h-4" />
                  <span>Chụp Bằng Camera Hệ Thống</span>
                </button>
              </div>
            </div>
          )}

          {!capturedImage ? (
            <video
              ref={videoRef}
              playsInline
              muted
              className={`w-full h-full object-cover ${cameraError || isStarting ? 'hidden' : 'block'}`}
            />
          ) : (
            <img src={capturedImage} alt="Captured preview" className="w-full h-full object-contain" />
          )}

          {/* Target grid overlay when live streaming */}
          {stream && !capturedImage && (
            <div className="absolute inset-0 border-2 border-indigo-400/40 border-dashed pointer-events-none rounded-2xl m-4" />
          )}
        </div>

        <canvas ref={canvasRef} className="hidden" />
        <input
          ref={nativeCameraInputRef}
          type="file"
          accept="image/*"
          capture="user"
          onChange={handleNativeFileChange}
          className="hidden"
        />

        {/* Footer Actions */}
        <div className="flex items-center justify-between pt-2">
          {!capturedImage ? (
            <div className="flex flex-col sm:flex-row items-center gap-3 w-full">
              <button
                type="button"
                onClick={handleTakeSnapshot}
                disabled={!stream || isStarting || !!cameraError}
                className="w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-black text-xs shadow-lg transition-all flex items-center justify-center gap-2"
              >
                <Camera className="w-4 h-4" />
                <span>Bấm Chụp Ảnh Ngay</span>
              </button>

              <button
                type="button"
                onClick={() => nativeCameraInputRef.current?.click()}
                className="w-full sm:w-auto px-4 py-3.5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center justify-center gap-2 shrink-0 border border-slate-700"
              >
                <Upload className="w-4 h-4 text-emerald-400" />
                <span>Hoặc Chọn File / Camera Máy Tính</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-3 w-full">
              <button
                type="button"
                onClick={handleRetake}
                className="flex-1 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center justify-center gap-2"
              >
                <RefreshCw className="w-4 h-4 text-purple-400" />
                <span>Chụp Lại</span>
              </button>

              <button
                type="button"
                onClick={handleConfirmSnapshot}
                className="flex-1 py-3 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-black text-xs shadow-lg flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Sử Dụng Ảnh Này</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

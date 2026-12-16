'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Crop,
  ImagePlus,
  RotateCcw,
  RotateCw,
  Trash2,
  X,
  ZoomIn,
} from 'lucide-react';

type CropPreset = '4:3' | '1:1' | '16:9' | 'fit';

const PRESET_CONFIG: Record<
  CropPreset,
  { label: string; width: number; height: number; mode: 'cover' | 'contain'; hint: string }
> = {
  '4:3': {
    label: 'Kartu Menu (4:3)',
    width: 560,
    height: 420,
    mode: 'cover',
    hint: 'Ukuran pas dengan tampilan kartu menu pembeli.',
  },
  '1:1': {
    label: 'Persegi (1:1)',
    width: 480,
    height: 480,
    mode: 'cover',
    hint: 'Potong simetris kotak untuk porsi piring/mangkuk.',
  },
  '16:9': {
    label: 'Melebar (16:9)',
    width: 640,
    height: 360,
    mode: 'cover',
    hint: 'Tampilan panorama melebar.',
  },
  fit: {
    label: 'Utuh (Tanpa Potong)',
    width: 560,
    height: 420,
    mode: 'contain',
    hint: 'Menampilkan seluruh gambar utuh tanpa terpotong.',
  },
};

interface MenuPhotoFieldProps {
  value: string;
  fallbackPreviewUrl?: string;
  onChange: (nextDataUrl: string) => void;
  onError?: (msg: string) => void;
  label?: string;
  chooseLabel?: string;
  allowRemove?: boolean;
  required?: boolean;
  errorMessage?: string;
  helperText?: string;
}

export default function MenuPhotoField({
  value,
  fallbackPreviewUrl,
  onChange,
  onError,
  label = 'Foto Menu',
  chooseLabel = 'Pilih Foto',
  allowRemove = true,
  required = false,
  errorMessage,
  helperText,
}: MenuPhotoFieldProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadedImgRef = useRef<HTMLImageElement | null>(null);
  const dragStartRef = useRef<{
    clientX: number;
    clientY: number;
    startPanX: number;
    startPanY: number;
  } | null>(null);

  const [rawImageSrc, setRawImageSrc] = useState<string | null>(null);
  const [imageReady, setImageReady] = useState<boolean>(false);
  const [preset, setPreset] = useState<CropPreset>('4:3');
  const [zoom, setZoom] = useState<number>(1);
  const [rotation, setRotation] = useState<number>(0);
  const [panX, setPanX] = useState<number>(0);
  const [panY, setPanY] = useState<number>(0);

  const previewSrc = value.trim() || fallbackPreviewUrl || '';
  const hasCustomValue = Boolean(value.trim());

  const openEditorWithSrc = (src: string) => {
    setRawImageSrc(src);
    setImageReady(false);
    setPreset('4:3');
    setZoom(1);
    setRotation(0);
    setPanX(0);
    setPanY(0);
  };

  useEffect(() => {
    if (!rawImageSrc) {
      loadedImgRef.current = null;
      return;
    }

    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      loadedImgRef.current = img;
      setImageReady(true);
    };
    img.onerror = () => {
      if (cancelled) return;
      setRawImageSrc(null);
      onError?.('Format gambar tidak dapat dibaca. Gunakan JPG, PNG, atau WebP.');
    };
    img.src = rawImageSrc;

    return () => {
      cancelled = true;
    };
  }, [rawImageSrc, onError]);

  const drawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const img = loadedImgRef.current;
    if (!canvas || !img || !imageReady) return;

    const cfg = PRESET_CONFIG[preset];
    canvas.width = cfg.width;
    canvas.height = cfg.height;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, cfg.width, cfg.height);

    const isRotatedQuarter = rotation % 180 !== 0;
    const effW = isRotatedQuarter ? img.height : img.width;
    const effH = isRotatedQuarter ? img.width : img.height;

    const baseScale =
      cfg.mode === 'contain'
        ? Math.min(cfg.width / effW, cfg.height / effH)
        : Math.max(cfg.width / effW, cfg.height / effH);

    const finalScale = baseScale * zoom;
    const drawW = img.width * finalScale;
    const drawH = img.height * finalScale;

    ctx.save();
    ctx.translate(cfg.width / 2 + panX, cfg.height / 2 + panY);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
  }, [imageReady, preset, zoom, rotation, panX, panY]);

  useEffect(() => {
    drawCanvas();
  }, [drawCanvas]);

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onerror = () => {
      onError?.('Gagal membaca file gambar dari perangkat.');
    };
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) {
        onError?.('File gambar kosong atau tidak valid.');
        return;
      }
      openEditorWithSrc(result);
    };
    reader.readAsDataURL(file);
  };

  const handleApplyCrop = () => {
    const canvas = canvasRef.current;
    if (!canvas || !imageReady) return;
    try {
      const outputDataUrl = canvas.toDataURL('image/jpeg', 0.82);
      onChange(outputDataUrl);
      onError?.('');
      setRawImageSrc(null);
    } catch {
      onError?.('Gagal memproses hasil pangkas foto.');
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      startPanX: panX,
      startPanY: panY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragStartRef.current;
    const canvas = canvasRef.current;
    if (!drag || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const dx = (e.clientX - drag.clientX) * scaleX;
    const dy = (e.clientY - drag.clientY) * scaleY;

    const maxPan = Math.max(canvas.width, canvas.height) * 0.65;
    setPanX(Math.max(-maxPan, Math.min(maxPan, drag.startPanX + dx)));
    setPanY(Math.max(-maxPan, Math.min(maxPan, drag.startPanY + dy)));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragStartRef.current) {
      dragStartRef.current = null;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if not captured
      }
    }
  };

  const activeCfg = PRESET_CONFIG[preset];

  return (
    <>
      <div>
        <div
          className={`flex items-center gap-3 p-3 rounded-xl border ${
            errorMessage
              ? 'bg-rose-50/40 border-rose-500'
              : 'bg-slate-50 border-slate-200'
          }`}
        >
          {previewSrc ? (
            <img
              src={previewSrc}
              alt="Preview foto menu"
              className="w-20 h-16 rounded-lg object-cover border border-slate-300 bg-white shrink-0"
            />
          ) : (
            <div
              className={`w-20 h-16 rounded-lg border-2 border-dashed bg-white flex flex-col items-center justify-center shrink-0 ${
                errorMessage
                  ? 'border-rose-400 text-rose-500'
                  : 'border-slate-300 text-slate-400'
              }`}
            >
              <ImagePlus className="w-5 h-5" />
              <span className="text-[9px] font-bold mt-0.5">Kosong</span>
            </div>
          )}

          <div className="flex-1 min-w-0 space-y-1.5">
            <span className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
              {label} {required && <span className="text-rose-600">*</span>}
            </span>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white hover:bg-blue-50 text-blue-900 border border-blue-300 text-xs font-bold cursor-pointer transition"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              <span>{hasCustomValue ? 'Ganti Foto' : chooseLabel}</span>
            </button>

            {previewSrc && (
              <button
                type="button"
                onClick={() => openEditorWithSrc(previewSrc)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 text-[11px] font-bold cursor-pointer transition"
              >
                <Crop className="w-3 h-3" />
                <span>Pangkas / Atur</span>
              </button>
            )}

            {allowRemove && hasCustomValue && (
              <button
                type="button"
                onClick={() => onChange('')}
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-bold text-rose-700 hover:bg-rose-50 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                <span>Hapus</span>
              </button>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileSelected}
          />

          {helperText && <p className="text-[10px] text-slate-500">{helperText}</p>}
        </div>
      </div>
      {errorMessage && (
        <p className="mt-1 text-[11px] font-bold text-rose-600">{errorMessage}</p>
      )}
      </div>

      {/* Modal Konfirmasi & Pangkas Foto Menu */}
      {rawImageSrc && (
        <div className="fixed inset-0 z-[70] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full border border-slate-300 shadow-2xl overflow-hidden max-h-[94dvh] flex flex-col">
            <div className="p-3.5 sm:p-4 bg-blue-950 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Crop className="w-4 h-4 text-amber-300" />
                <h3 className="text-sm font-black">Sesuaikan &amp; Pangkas Foto Menu</h3>
              </div>
              <button
                type="button"
                onClick={() => setRawImageSrc(null)}
                className="p-1 rounded-md hover:bg-white/10 text-blue-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3 overflow-y-auto">
              {/* Pilihan Ukuran / Rasio Frame */}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                  Pilih Bentuk &amp; Ukuran Foto Menu
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {(Object.keys(PRESET_CONFIG) as CropPreset[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setPreset(key);
                        setPanX(0);
                        setPanY(0);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                        preset === key
                          ? 'bg-blue-900 text-white border-blue-900'
                          : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      {PRESET_CONFIG[key].label}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-slate-500">{activeCfg.hint}</p>
              </div>

              {/* Kanvas Interaktif */}
              <div className="bg-slate-100 border border-slate-300 rounded-xl p-2.5 flex flex-col items-center gap-2">
                <div
                  className="w-full max-w-[320px] rounded-lg overflow-hidden border-2 border-blue-900/80 bg-white shadow-inner"
                  style={{ aspectRatio: `${activeCfg.width} / ${activeCfg.height}` }}
                >
                  <canvas
                    ref={canvasRef}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerUp}
                    className="w-full h-full object-contain touch-none cursor-grab active:cursor-grabbing"
                  />
                </div>
                <span className="text-[10px] font-semibold text-slate-500">
                  Geser foto di dalam kotak untuk mengatur posisi tengahnya.
                </span>
              </div>

              {/* Kontrol Zoom, Putar, Reset */}
              <div className="space-y-2 bg-slate-50 p-3 rounded-lg border border-slate-200">
                <div className="flex items-center gap-2.5">
                  <ZoomIn className="w-4 h-4 text-blue-900 shrink-0" />
                  <span className="text-[11px] font-bold text-slate-700 w-12 shrink-0">
                    Zoom
                  </span>
                  <input
                    type="range"
                    min={1}
                    max={2.5}
                    step={0.05}
                    value={zoom}
                    onChange={(e) => setZoom(Number(e.target.value))}
                    className="flex-1 accent-blue-900 cursor-pointer"
                  />
                  <span className="text-[11px] font-mono font-bold text-slate-700 w-10 text-right">
                    {Math.round(zoom * 100)}%
                  </span>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setRotation((prev) => (prev + 90) % 360)}
                    className="flex-1 py-1.5 px-2.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    <span>Putar 90°</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setZoom(1);
                      setRotation(0);
                      setPanX(0);
                      setPanY(0);
                    }}
                    className="flex-1 py-1.5 px-2.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset Posisi</span>
                  </button>
                </div>
              </div>

              {/* Konfirmasi Upload */}
              <div className="pt-1 flex gap-2">
                <button
                  type="button"
                  onClick={() => setRawImageSrc(null)}
                  className="flex-1 py-2.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold text-xs rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={!imageReady}
                  onClick={handleApplyCrop}
                  className="flex-1 py-2.5 bg-blue-900 hover:bg-blue-800 text-white font-extrabold text-xs rounded-lg shadow-xs cursor-pointer inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Terapkan Foto</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

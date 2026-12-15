'use client';

import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  ClipboardCopy,
  Download,
  GraduationCap,
  MapPin,
  Printer,
  QrCode,
  Utensils,
} from 'lucide-react';

interface AdminQrTableSectionProps {
  showToast: (msg: string) => void;
}

const DEFAULT_TABLE_COUNT = 12;

export default function AdminQrTableSection({ showToast }: AdminQrTableSectionProps) {
  const [baseUrl, setBaseUrl] = useState<string>('http://localhost:3000');
  const [selectedTable, setSelectedTable] = useState<string>('all');
  const [qrDataMap, setQrDataMap] = useState<Record<string, string>>({});
  const [copiedTable, setCopiedTable] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location?.origin) {
      setBaseUrl(window.location.origin);
    }
  }, []);

  const tableNumbers = useMemo(
    () =>
      Array.from({ length: DEFAULT_TABLE_COUNT }, (_, idx) =>
        (idx + 1).toString().padStart(2, '0')
      ),
    []
  );

  const normalizedBaseUrl = useMemo(() => {
    const trimmed = baseUrl.trim().replace(/\/+$/, '');
    return trimmed || 'http://localhost:3000';
  }, [baseUrl]);

  const visibleTables = useMemo(
    () =>
      selectedTable === 'all'
        ? tableNumbers
        : tableNumbers.filter((num) => num === selectedTable),
    [tableNumbers, selectedTable]
  );

  useEffect(() => {
    let cancelled = false;

    const generateAll = async () => {
      const entries = await Promise.all(
        tableNumbers.map(async (num) => {
          const targetUrl = `${normalizedBaseUrl}/?meja=${num}`;
          try {
            const dataUrl = await QRCode.toDataURL(targetUrl, {
              width: 280,
              margin: 1,
              color: {
                dark: '#0f172a',
                light: '#ffffff',
              },
            });
            return [num, dataUrl] as const;
          } catch {
            return [num, ''] as const;
          }
        })
      );

      if (!cancelled) {
        setQrDataMap(Object.fromEntries(entries));
      }
    };

    generateAll();
    return () => {
      cancelled = true;
    };
  }, [tableNumbers, normalizedBaseUrl]);

  const isLocalhostUrl =
    normalizedBaseUrl.includes('localhost') || normalizedBaseUrl.includes('127.0.0.1');

  const handleDownloadSticker = (num: string) => {
    const dataUrl = qrDataMap[num];
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `qr-sbc-food-meja-${num}.png`;
    link.click();
    showToast(`QR Meja ${num} berhasil diunduh.`);
  };

  const handleCopyUrl = (num: string) => {
    const targetUrl = `${normalizedBaseUrl}/?meja=${num}`;
    try {
      navigator.clipboard.writeText(targetUrl);
      setCopiedTable(num);
      setTimeout(() => setCopiedTable(null), 2000);
    } catch {
      // Clipboard fallback
    }
  };

  return (
    <div className="bg-white rounded-lg p-4 sm:p-5 border border-slate-300 shadow-xs space-y-4">
      {/* Header & Print CTA (hidden when printing) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3 print:hidden">
        <div className="flex items-start gap-2">
          <QrCode className="w-4 h-4 text-blue-900 mt-0.5 shrink-0" />
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
              Cetak Stiker QR Code Meja (Meja 01–12)
            </h3>
            <p className="text-xs text-slate-500">
              Tempel stiker di meja foodcourt agar mahasiswa scan dan nomor meja langsung terisi otomatis.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="px-3.5 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs cursor-pointer shrink-0 self-start sm:self-auto"
        >
          <Printer className="w-4 h-4" />
          <span>
            {selectedTable === 'all'
              ? 'Cetak Semua Stiker (01–12)'
              : `Cetak Stiker Meja ${selectedTable}`}
          </span>
        </button>
      </div>

      {/* Pengaturan Domain / IP & Filter Meja (hidden when printing) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-slate-50 p-3.5 rounded-lg border border-slate-200 print:hidden">
        <div className="md:col-span-2 space-y-1">
          <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
            Alamat Aplikasi Tujuan Scan QR
          </label>
          <input
            type="text"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            placeholder="https://sbcfood.uinrf.ac.id"
            className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg font-mono text-slate-900"
          />
          {isLocalhostUrl && (
            <p className="text-[11px] text-amber-800 font-semibold">
              Tip uji coba dari HP: ganti <span className="font-mono">localhost</span> dengan IP Wi-Fi laptop atau domain publik agar bisa di-scan dari kamera HP.
            </p>
          )}
        </div>

        <div className="space-y-1">
          <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
            Pilih Meja Dicetak
          </label>
          <select
            value={selectedTable}
            onChange={(e) => setSelectedTable(e.target.value)}
            className="w-full px-3 py-2 text-xs font-bold bg-white border border-slate-300 rounded-lg text-slate-800"
          >
            <option value="all">Semua Meja (Meja 01 – 12)</option>
            {tableNumbers.map((num) => (
              <option key={num} value={num}>
                Khusus Meja {num}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Printable QR Sticker Grid */}
      <div
        id="qr-meja-print-sheet"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-3 gap-4 print:gap-3"
      >
        {visibleTables.map((num) => {
          const targetUrl = `${normalizedBaseUrl}/?meja=${num}`;
          const qrSrc = qrDataMap[num];

          return (
            <div
              key={num}
              className="rounded-xl border-2 border-blue-950 bg-white p-4 flex flex-col items-center text-center shadow-xs break-inside-avoid print:shadow-none print:p-3"
            >
              <div className="w-full flex items-center justify-between gap-2 border-b border-slate-200 pb-2 mb-3">
                <div className="flex items-center gap-1.5">
                  <div className="w-6 h-6 rounded-md bg-blue-950 text-white flex items-center justify-center">
                    <Utensils className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-[11px] font-black text-blue-950 tracking-tight">
                    SBC FOOD
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-900 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">
                  <GraduationCap className="w-3 h-3" />
                  BLU UIN RF
                </span>
              </div>

              <div className="w-40 h-40 print:w-32 print:h-32 bg-white border border-slate-200 rounded-lg p-2 flex items-center justify-center mb-2.5">
                {qrSrc ? (
                  <img
                    src={qrSrc}
                    alt={`QR Code Meja ${num}`}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <QrCode className="w-16 h-16 text-slate-300 animate-pulse" />
                )}
              </div>

              <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-blue-950 text-amber-300 font-black text-sm tracking-wider mb-1.5">
                <MapPin className="w-3.5 h-3.5" />
                <span>MEJA {num}</span>
              </div>

              <p className="text-[11px] font-bold text-slate-800">
                Scan QR untuk pesan dari meja ini
              </p>
              <p className="text-[10px] text-slate-500 font-mono truncate max-w-full mt-0.5">
                {targetUrl}
              </p>

              <div className="w-full grid grid-cols-2 gap-2 pt-3 mt-3 border-t border-slate-200 print:hidden">
                <button
                  type="button"
                  onClick={() => handleDownloadSticker(num)}
                  className="py-1.5 px-2 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  <span>Unduh PNG</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCopyUrl(num)}
                  className="py-1.5 px-2 rounded-md bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  {copiedTable === num ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-700" />
                      <span>Tersalin</span>
                    </>
                  ) : (
                    <>
                      <ClipboardCopy className="w-3 h-3" />
                      <span>Salin Link</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

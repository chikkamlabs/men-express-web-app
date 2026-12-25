'use client';

import React, { useState, useMemo, useRef, useCallback } from 'react';
import { X, Search, Plus, Loader2, Palette } from 'lucide-react';
import { ColorItem, createColor } from '@/lib/settingsStore';

interface ColorsModalProps {
  isOpen: boolean;
  onClose: () => void;
  colors: ColorItem[];
  onColorCreated: (newColor: ColorItem) => void;
}

interface HSVColor {
  h: number; // 0 - 360
  s: number; // 0 - 100
  v: number; // 0 - 100
}

function hsvToHex(h: number, s: number, v: number): string {
  const sNorm = Math.max(0, Math.min(100, s)) / 100;
  const vNorm = Math.max(0, Math.min(100, v)) / 100;
  const hNorm = ((h % 360) + 360) % 360;

  const c = vNorm * sNorm;
  const x = c * (1 - Math.abs(((hNorm / 60) % 2) - 1));
  const m = vNorm - c;

  let rPrime = 0;
  let gPrime = 0;
  let bPrime = 0;

  if (hNorm >= 0 && hNorm < 60) {
    rPrime = c;
    gPrime = x;
    bPrime = 0;
  } else if (hNorm >= 60 && hNorm < 120) {
    rPrime = x;
    gPrime = c;
    bPrime = 0;
  } else if (hNorm >= 120 && hNorm < 180) {
    rPrime = 0;
    gPrime = c;
    bPrime = x;
  } else if (hNorm >= 180 && hNorm < 240) {
    rPrime = 0;
    gPrime = x;
    bPrime = c;
  } else if (hNorm >= 240 && hNorm < 300) {
    rPrime = x;
    gPrime = 0;
    bPrime = c;
  } else {
    rPrime = c;
    gPrime = 0;
    bPrime = x;
  }

  const toHex = (n: number) =>
    Math.round((n + m) * 255)
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();

  return `#${toHex(rPrime)}${toHex(gPrime)}${toHex(bPrime)}`;
}

function hexToHsv(hex: string): HSVColor | null {
  const cleaned = hex.trim().replace(/^#/, '');
  if (!/^[0-9A-Fa-f]{6}$/.test(cleaned)) return null;

  const r = parseInt(cleaned.slice(0, 2), 16) / 255;
  const g = parseInt(cleaned.slice(2, 4), 16) / 255;
  const b = parseInt(cleaned.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;

  let h = 0;
  if (delta !== 0) {
    if (max === r) {
      h = 60 * (((g - b) / delta) % 6);
    } else if (max === g) {
      h = 60 * ((b - r) / delta + 2);
    } else {
      h = 60 * ((r - g) / delta + 4);
    }
  }
  if (h < 0) h += 360;

  const s = max === 0 ? 0 : (delta / max) * 100;
  const v = max * 100;

  return {
    h: Math.round(h),
    s: Math.round(s),
    v: Math.round(v),
  };
}

export default function ColorsModal({
  isOpen,
  onClose,
  colors,
  onColorCreated,
}: ColorsModalProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [name, setName] = useState('');
  const [hsv, setHsv] = useState<HSVColor>({ h: 215, s: 80, v: 90 });
  const [code, setCode] = useState(() => hsvToHex(215, 80, 90));
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const boardRef = useRef<HTMLDivElement | null>(null);
  const hueRef = useRef<HTMLDivElement | null>(null);
  const isDraggingBoardRef = useRef(false);
  const isDraggingHueRef = useRef(false);

  // Filtered colors by name or color code
  const filteredColors = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return colors;
    return colors.filter(
      (c) =>
        c.name.toLowerCase().includes(query) ||
        c.code.toLowerCase().includes(query)
    );
  }, [colors, searchQuery]);

  const updateBoardPosition = useCallback(
    (clientX: number, clientY: number) => {
      const el = boardRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const xRatio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const yRatio = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));

      const nextS = Math.round(xRatio * 100);
      const nextV = Math.round((1 - yRatio) * 100);

      setHsv((prev) => {
        const updated = { ...prev, s: nextS, v: nextV };
        setCode(hsvToHex(updated.h, updated.s, updated.v));
        return updated;
      });
      setErrorMessage('');
    },
    []
  );

  const updateHuePosition = useCallback((clientX: number) => {
    const el = hueRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;

    const xRatio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const nextH = Math.round(xRatio * 360);

    setHsv((prev) => {
      const updated = { ...prev, h: nextH };
      setCode(hsvToHex(updated.h, updated.s, updated.v));
      return updated;
    });
    setErrorMessage('');
  }, []);

  if (!isOpen) return null;

  const handleManualHexChange = (val: string) => {
    const upper = val.toUpperCase();
    setCode(upper);
    const parsed = hexToHsv(upper);
    if (parsed) {
      setHsv(parsed);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMessage('Color name is required.');
      return;
    }
    if (!code.trim()) {
      setErrorMessage('Color code is required.');
      return;
    }

    setLoading(true);
    setErrorMessage('');

    try {
      const { data, error } = await createColor({
        name: name.trim(),
        code: code.trim(),
      });

      if (error && !data) {
        setErrorMessage(error.message || 'Failed to add color.');
        setLoading(false);
        return;
      }

      if (data) {
        onColorCreated(data);
        setName('');
        const defaultHsv = { h: 215, s: 80, v: 90 };
        setHsv(defaultHsv);
        setCode(hsvToHex(defaultHsv.h, defaultHsv.s, defaultHsv.v));
      }
    } catch {
      setErrorMessage('An unexpected error occurred.');
    } finally {
      setLoading(false);
    }
  };

  const previewColor =
    code.startsWith('#') && (code.length === 7 || code.length === 4)
      ? code
      : hsvToHex(hsv.h, hsv.s, hsv.v);

  return (
    <div className="ui-dialog-backdrop p-4" role="dialog" aria-modal="true">
      <div className="ui-dialog-panel w-full max-w-2xl bg-white rounded-lg shadow-xl border border-zinc-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="ui-dialog-header flex items-center justify-between border-b border-zinc-200 px-6 py-4 flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-zinc-100 rounded border border-zinc-200">
              <Palette className="w-5 h-5 text-black" />
            </div>
            <div>
              <h2 className="typo-section-title text-base sm:text-lg font-bold text-black">
                Color Picker &amp; Settings
              </h2>
              <p className="typo-caption text-xs text-zinc-500">
                Total Colors: {colors.length}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="ui-btn ui-btn-ghost ui-btn-sm p-1 text-black hover:bg-zinc-100 rounded cursor-pointer"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5 text-black" />
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-6 space-y-5 overflow-y-auto flex-1">
          {/* Top Search Bar (name, color code) */}
          <div className="relative w-full">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search colors by name or hex code (e.g. Navy, #000080)..."
              style={{ paddingLeft: '2.5rem' }}
              className="ui-input pr-4 text-sm text-black border border-zinc-300 focus:border-black rounded-lg w-full bg-white"
            />
          </div>

          {/* Add Color Form (Interactive Color Board, manual Name, auto-selected Hex, Create button) */}
          <form
            onSubmit={handleCreate}
            className="p-4 bg-zinc-50 border border-zinc-200 rounded-lg space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-700">
                Add New Color
              </span>
              <span className="text-[11px] text-zinc-500">
                Tap on the color board to pick a color &amp; auto-select Hex code
              </span>
            </div>

            {errorMessage && (
              <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded">
                {errorMessage}
              </div>
            )}

            {/* Color Board (2D Color Picker + Hue Spectrum Slider) */}
            <div className="space-y-2.5 bg-white p-3 rounded-lg border border-zinc-200">
              {/* 2D Saturation / Brightness Board */}
              <div
                ref={boardRef}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  isDraggingBoardRef.current = true;
                  updateBoardPosition(e.clientX, e.clientY);
                }}
                onPointerMove={(e) => {
                  if (isDraggingBoardRef.current) {
                    updateBoardPosition(e.clientX, e.clientY);
                  }
                }}
                onPointerUp={(e) => {
                  isDraggingBoardRef.current = false;
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                }}
                onPointerCancel={() => {
                  isDraggingBoardRef.current = false;
                }}
                className="relative w-full h-40 sm:h-44 rounded-lg border border-zinc-300 cursor-crosshair select-none touch-none overflow-hidden"
                style={{
                  backgroundColor: `hsl(${hsv.h}, 100%, 50%)`,
                }}
                aria-label="Color board picker"
              >
                {/* White to transparent horizontal saturation gradient */}
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background: 'linear-gradient(to right, #ffffff, rgba(255,255,255,0))',
                  }}
                />
                {/* Transparent to black vertical brightness gradient */}
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background: 'linear-gradient(to top, #000000, rgba(0,0,0,0))',
                  }}
                />
                {/* Picker Thumb */}
                <div
                  className="absolute w-4 h-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1.5px_rgba(0,0,0,0.85)] pointer-events-none"
                  style={{
                    left: `${hsv.s}%`,
                    top: `${100 - hsv.v}%`,
                    backgroundColor: previewColor,
                  }}
                />
              </div>

              {/* Hue Spectrum Bar */}
              <div className="flex items-center gap-3">
                <span
                  className="w-8 h-8 rounded-md border border-zinc-300 shadow-xs flex-shrink-0"
                  style={{ backgroundColor: previewColor }}
                  title={`Selected color: ${previewColor}`}
                />
                <div
                  ref={hueRef}
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    isDraggingHueRef.current = true;
                    updateHuePosition(e.clientX);
                  }}
                  onPointerMove={(e) => {
                    if (isDraggingHueRef.current) {
                      updateHuePosition(e.clientX);
                    }
                  }}
                  onPointerUp={(e) => {
                    isDraggingHueRef.current = false;
                    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    }
                  }}
                  onPointerCancel={() => {
                    isDraggingHueRef.current = false;
                  }}
                  className="relative flex-1 h-5 rounded-md border border-zinc-300 cursor-pointer select-none touch-none"
                  style={{
                    background:
                      'linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)',
                  }}
                  aria-label="Hue spectrum slider"
                >
                  <div
                    className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-3.5 h-6 rounded bg-white border-2 border-black shadow-sm pointer-events-none"
                    style={{
                      left: `${(hsv.h / 360) * 100}%`,
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Color Name (Manual), Hex Code (Auto-selected) & Create Button */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end pt-1">
              {/* Manual Name Input */}
              <div className="sm:col-span-5">
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Color Name (Manual) <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter color name..."
                  className="ui-input text-black border border-zinc-300 focus:border-black text-sm"
                  disabled={loading}
                />
              </div>

              {/* Auto-selected Hex Code */}
              <div className="sm:col-span-4">
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Hex Code (Auto) <span className="text-red-600">*</span>
                </label>
                <div className="flex items-center gap-2">
                  <span
                    className="w-10 h-10 rounded border border-zinc-300 flex-shrink-0"
                    style={{ backgroundColor: previewColor }}
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    required
                    value={code}
                    onChange={(e) => handleManualHexChange(e.target.value)}
                    placeholder="#RRGGBB"
                    className="ui-input font-mono text-sm text-black border border-zinc-300 focus:border-black uppercase flex-1"
                    disabled={loading}
                  />
                </div>
              </div>

              {/* Create Button: Grey color, turns dark black on tap */}
              <div className="sm:col-span-3">
                <button
                  type="submit"
                  disabled={loading}
                  className="ui-btn ui-btn-grey ui-btn-md w-full font-medium flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                >
                  {loading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <Plus className="w-4 h-4 text-white" />
                      <span>Create</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>

          {/* Display all colors (name and color(find with code hex)) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-zinc-500 px-1">
              <span className="font-semibold uppercase tracking-wider text-zinc-600">
                Colors List ({filteredColors.length})
              </span>
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-black underline cursor-pointer"
                >
                  Clear search
                </button>
              )}
            </div>

            <div className="ui-table-container border border-zinc-200 rounded-lg overflow-hidden bg-white max-h-72 overflow-y-auto">
              <table className="ui-table w-full text-left border-collapse">
                <thead>
                  <tr className="bg-zinc-100 border-b border-zinc-200 sticky top-0 z-10">
                    <th className="ui-table-th py-2.5 px-4 font-semibold text-xs text-zinc-600 uppercase tracking-wider">
                      Name
                    </th>
                    <th className="ui-table-th py-2.5 px-4 font-semibold text-xs text-zinc-600 uppercase tracking-wider">
                      Color (Hex Code)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200">
                  {filteredColors.length === 0 ? (
                    <tr>
                      <td colSpan={2} className="py-8 text-center text-sm text-zinc-500">
                        {searchQuery
                          ? 'No colors match your search.'
                          : 'No colors added yet.'}
                      </td>
                    </tr>
                  ) : (
                    filteredColors.map((color) => (
                      <tr
                        key={color.id}
                        className="hover:bg-zinc-50 transition-colors"
                      >
                        {/* Name */}
                        <td className="py-2.5 px-4 text-sm font-medium text-black">
                          {color.name}
                        </td>

                        {/* Color (found with code hex) */}
                        <td className="py-2.5 px-4 text-sm">
                          <div className="flex items-center gap-3">
                            <span
                              className="w-6 h-6 rounded-md border border-zinc-300 shadow-xs flex-shrink-0"
                              style={{ backgroundColor: color.code }}
                              aria-hidden="true"
                            />
                            <span className="font-mono text-xs font-semibold text-black uppercase">
                              {color.code}
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="ui-dialog-footer flex items-center justify-end px-6 py-3 bg-zinc-50 border-t border-zinc-200 flex-shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="ui-btn ui-btn-outline ui-btn-md text-black border-zinc-300 hover:bg-zinc-100 cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

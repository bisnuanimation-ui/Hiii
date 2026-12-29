import React, { useRef, useState } from 'react';
import { Upload, X } from 'lucide-react';

interface ReferenceWindowProps {
  defaultImageUrl?: string;
  onClose: () => void;
}

export function ReferenceWindow({ defaultImageUrl, onClose }: ReferenceWindowProps) {
  const [imageUrl, setImageUrl] = useState<string>(defaultImageUrl || '');
  const [pos, setPos] = useState({ x: 16, y: 56 });
  const dragRef = useRef<{ sx: number; sy: number; ox: number; oy: number } | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  return (
    <div
      className="fixed z-40 w-48 sm:w-56 bg-[#1C1E24]/95 backdrop-blur-md border border-[#323642] rounded-xl shadow-2xl overflow-hidden select-none"
      style={{ left: pos.x, top: pos.y }}
    >
      <div
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          dragRef.current = { sx: e.clientX, sy: e.clientY, ox: pos.x, oy: pos.y };
        }}
        onPointerMove={(e) => {
          if (!dragRef.current) return;
          setPos({
            x: Math.max(8, Math.min(window.innerWidth - 200, dragRef.current.ox + e.clientX - dragRef.current.sx)),
            y: Math.max(52, Math.min(window.innerHeight - 160, dragRef.current.oy + e.clientY - dragRef.current.sy)),
          });
        }}
        onPointerUp={() => {
          dragRef.current = null;
        }}
        className="px-2.5 py-1.5 bg-[#242730] flex items-center justify-between cursor-grab active:cursor-grabbing text-[11px] font-medium text-[#E2E8F0]"
      >
        <span>Reference</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            aria-label="Upload reference image"
            className="text-[#94A3B8] hover:text-white"
          >
            <Upload className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reference window"
            className="text-[#94A3B8] hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="aspect-[3/2] bg-white relative flex items-center justify-center">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt="Reference preview"
            className="w-full h-full object-contain pointer-events-none"
          />
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="text-[11px] text-[#475569] hover:text-[#141519] px-3 py-2"
          >
            Upload reference
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          const r = new FileReader();
          r.onload = () => {
            if (typeof r.result === 'string') setImageUrl(r.result);
          };
          r.readAsDataURL(f);
          e.target.value = '';
        }}
      />
    </div>
  );
}

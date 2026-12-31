import { useRef, useState } from 'react';
import { Move, RotateCcw, Trash2, Upload, ZoomIn, ZoomOut } from 'lucide-react';
import type { PhotoFraming } from '../types';
import { getInitials, safeImageSrc } from '../utils/whatsapp';

interface PhotoZoomEditorProps extends PhotoFraming {
  name: string;
  onChange: (framing: Required<PhotoFraming>) => void;
}

export function PhotoZoomEditor({
  name,
  photoUrl = '',
  photoZoom = 1,
  photoOffsetX = 0,
  photoOffsetY = 0,
  onChange,
}: PhotoZoomEditorProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const [error, setError] = useState('');

  const src = safeImageSrc(photoUrl);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError('');
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Format foto harus JPG, PNG, atau WEBP.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        // Compress to max 600px side for fast database & Google Sheets storage
        const maxSide = 600;
        let w = img.width;
        let h = img.height;
        if (w > maxSide || h > maxSide) {
          if (w > h) {
            h = Math.round((h * maxSide) / w);
            w = maxSide;
          } else {
            w = Math.round((w * maxSide) / h);
            h = maxSide;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, w, h);
        const compressed = canvas.toDataURL('image/jpeg', 0.85);
        onChange({
          photoUrl: compressed,
          photoZoom: 1,
          photoOffsetX: 0,
          photoOffsetY: 0,
        });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!src) return;
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = { x: e.clientX, y: e.clientY, ox: photoOffsetX, oy: photoOffsetY };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || !dragStartRef.current) return;
    const dx = ((e.clientX - dragStartRef.current.x) / 140) * 100;
    const dy = ((e.clientY - dragStartRef.current.y) / 140) * 100;
    onChange({
      photoUrl,
      photoZoom,
      photoOffsetX: Math.round(clamp(dragStartRef.current.ox + dx, -50, 50) * 10) / 10,
      photoOffsetY: Math.round(clamp(dragStartRef.current.oy + dy, -50, 50) * 10) / 10,
    });
  };

  const onPointerUp = () => {
    setDragging(false);
    dragStartRef.current = null;
  };

  return (
    <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/70">
      <div className="flex flex-col sm:flex-row items-center gap-4">
        <div
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className={`relative w-28 h-28 rounded-full overflow-hidden border-2 border-white shadow-sm ring-1 ring-slate-200 shrink-0 select-none touch-none flex items-center justify-center bg-[#E6F2EE] text-[#0D5C48] text-2xl font-semibold ${
            src ? (dragging ? 'cursor-grabbing' : 'cursor-grab') : ''
          }`}
          title={src ? 'Seret untuk menggeser posisi foto' : 'Unggah foto profil'}
        >
          {src ? (
            <img
              src={src}
              alt="Pratinjau foto"
              draggable={false}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover pointer-events-none"
              style={{
                transform: `translate(${photoOffsetX}%, ${photoOffsetY}%) scale(${photoZoom})`,
                transformOrigin: 'center center',
              }}
            />
          ) : (
            <span>{getInitials(name || 'SRT')}</span>
          )}
        </div>

        <div className="flex-1 w-full space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={handleFileChange}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 text-slate-800 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              {src ? 'Ganti Foto' : 'Unggah Foto'}
            </button>
            {src && (
              <>
                <button
                  type="button"
                  onClick={() => onChange({ photoUrl, photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 })}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-lg cursor-pointer"
                  title="Reset zoom & posisi"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </button>
                <button
                  type="button"
                  onClick={() => onChange({ photoUrl: '', photoZoom: 1, photoOffsetX: 0, photoOffsetY: 0 })}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 border border-red-200 rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus
                </button>
              </>
            )}
          </div>

          {src ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <Move className="w-3.5 h-3.5" />
                  Seret foto untuk menggeser posisi
                </span>
                <span className="font-mono tabular-nums font-medium text-slate-800">
                  {photoZoom.toFixed(2)}×
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      photoUrl,
                      photoZoom: Math.max(0.8, Math.round((photoZoom - 0.1) * 10) / 10),
                      photoOffsetX,
                      photoOffsetY,
                    })
                  }
                  className="p-1.5 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                  aria-label="Zoom Out"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <input
                  type="range"
                  min={0.8}
                  max={3}
                  step={0.05}
                  value={photoZoom}
                  onChange={(e) =>
                    onChange({
                      photoUrl,
                      photoZoom: Number(e.target.value),
                      photoOffsetX,
                      photoOffsetY,
                    })
                  }
                  className="flex-1 accent-[#0B2545] cursor-pointer"
                />
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      photoUrl,
                      photoZoom: Math.min(3, Math.round((photoZoom + 0.1) * 10) / 10),
                      photoOffsetX,
                      photoOffsetY,
                    })
                  }
                  className="p-1.5 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                  aria-label="Zoom In"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              Unggah foto JPG, PNG, atau WEBP. Setelah diunggah, atur pembesaran (zoom in/out) dan geser posisi wajah sesuai kebutuhan.
            </p>
          )}
          {error && <p className="text-xs text-red-600">{error}</p>}
        </div>
      </div>
    </div>
  );
}

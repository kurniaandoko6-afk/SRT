import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download, Printer } from 'lucide-react';
import type { Kelas, Siswa } from '../types';
import { Modal } from './Modal';
import { AvatarFramed } from './AvatarFramed';

interface QrCardModalProps {
  siswa: Siswa | null;
  kelas?: Kelas;
  schoolName: string;
  onClose: () => void;
}

export function QrCardModal({ siswa, kelas, schoolName, onClose }: QrCardModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState('');

  useEffect(() => {
    if (!siswa) {
      setQrDataUrl('');
      return;
    }
    QRCode.toDataURL(siswa.qrCode, {
      width: 280,
      margin: 2,
      color: { dark: '#0B2545', light: '#FFFFFF' },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [siswa]);

  const handleDownload = () => {
    if (!qrDataUrl || !siswa) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `QR_${siswa.nis}_${siswa.nama.replace(/\s+/g, '_')}.png`;
    a.click();
  };

  return (
    <Modal
      open={Boolean(siswa)}
      onClose={onClose}
      title="Kartu QR Presensi Siswa"
      subtitle={siswa ? `${siswa.nama} · ${siswa.qrCode}` : undefined}
      maxWidthClass="max-w-sm"
    >
      {siswa && (
        <div className="space-y-5">
          <div className="border border-slate-200 rounded-xl p-5 bg-white text-center space-y-4">
            <div className="flex items-center justify-center gap-2 border-b border-slate-100 pb-3">
              <img
                src="/assets/aistudio/photo_2026-10-31_03-13-28_e449c48d.jpg"
                alt="Logo Sekolah Rakyat Terintegrasi Kota Lhokseumawe"
                referrerPolicy="no-referrer"
                className="w-9 h-9 object-contain shrink-0"
              />
              <div className="text-left">
                <p className="text-xs font-bold text-slate-900 leading-tight">{schoolName}</p>
                <p className="text-[11px] text-slate-500">Kartu Identitas & Presensi QR</p>
              </div>
            </div>

            <div className="flex flex-col items-center gap-2">
              <AvatarFramed
                name={siswa.nama}
                photoUrl={siswa.photoUrl}
                photoZoom={siswa.photoZoom}
                photoOffsetX={siswa.photoOffsetX}
                photoOffsetY={siswa.photoOffsetY}
                size="lg"
              />
              <div>
                <p className="font-display font-bold text-base text-slate-900">{siswa.nama}</p>
                <p className="text-xs text-slate-600">
                  {siswa.jenjang} · {kelas?.namaKelas || '-'} · NIS {siswa.nis}
                </p>
              </div>
            </div>

            <div className="flex justify-center">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR ${siswa.nama}`}
                  className="w-44 h-44 border border-slate-200 rounded-lg p-1 bg-white"
                />
              ) : (
                <div className="w-44 h-44 rounded-lg bg-slate-100 flex items-center justify-center text-xs text-slate-500">
                  Membuat QR...
                </div>
              )}
            </div>

            <p className="font-mono text-xs text-slate-600 tracking-wider">{siswa.qrCode}</p>
          </div>

          <div className="flex gap-2.5 no-print">
            <button
              type="button"
              onClick={handleDownload}
              className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#0B2545] hover:bg-[#10325C] text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Unduh PNG
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center justify-center gap-2 py-2.5 px-4 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Cetak
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}

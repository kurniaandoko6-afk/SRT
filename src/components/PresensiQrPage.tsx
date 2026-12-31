import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, CameraOff, CheckCircle2, QrCode, ScanLine } from 'lucide-react';
import { apiFetch } from '../api';
import type {
  Guru,
  JadwalPelajaran,
  Kelas,
  MataPelajaran,
  PresensiQR,
  Siswa,
} from '../types';
import { getHariIniIndonesia, getTodayISO } from '../utils/whatsapp';
import { AvatarFramed } from './AvatarFramed';
import { QrCardModal } from './QrCardModal';

interface PresensiQrPageProps {
  jadwal: JadwalPelajaran[];
  kelas: Kelas[];
  mapel: MataPelajaran[];
  guru: Guru[];
  siswa: Siswa[];
  presensiQR: PresensiQR[];
  schoolName: string;
  onRefresh: () => void;
}

export function PresensiQrPage({
  jadwal,
  kelas,
  mapel,
  guru,
  siswa,
  presensiQR,
  schoolName,
  onRefresh,
}: PresensiQrPageProps) {
  const [tanggal, setTanggal] = useState(getTodayISO());
  const todayHari = getHariIniIndonesia();
  const [selectedJadwalId, setSelectedJadwalId] = useState(() => {
    const todaySlot = jadwal.find((j) => j.hari === todayHari);
    return todaySlot?.id || jadwal[0]?.id || '';
  });
  const [manualCode, setManualCode] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [scanning, setScanning] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [qrPreviewStudent, setQrPreviewStudent] = useState<Siswa | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastScannedRef = useRef<{ code: string; at: number }>({ code: '', at: 0 });

  const kelasMap = useMemo(() => new Map(kelas.map((k) => [k.id, k])), [kelas]);
  const mapelMap = useMemo(() => new Map(mapel.map((m) => [m.id, m])), [mapel]);
  const guruMap = useMemo(() => new Map(guru.map((g) => [g.id, g])), [guru]);

  const activeJadwal = jadwal.find((j) => j.id === selectedJadwalId);
  const activeKelas = activeJadwal ? kelasMap.get(activeJadwal.kelasId) : undefined;
  const studentsInClass = useMemo(
    () => (activeJadwal ? siswa.filter((s) => s.kelasId === activeJadwal.kelasId) : []),
    [activeJadwal, siswa]
  );

  const sessionRecords = useMemo(
    () =>
      presensiQR.filter((p) => p.tanggal === tanggal && p.jadwalId === selectedJadwalId),
    [presensiQR, tanggal, selectedJadwalId]
  );
  const recordByStudent = useMemo(
    () => new Map(sessionRecords.map((r) => [r.siswaId, r])),
    [sessionRecords]
  );

  const stopCamera = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);

  const submitScan = useCallback(
    async (code: string, status: 'Hadir' | 'Sakit' | 'Izin' | 'Alpa' = 'Hadir') => {
      if (!selectedJadwalId || !code.trim()) return;
      setScanning(true);
      setFeedback(null);
      try {
        const res = await apiFetch<{ siswa: Siswa; record: PresensiQR }>(
          '/api/presensi-qr/scan',
          {
            method: 'POST',
            body: JSON.stringify({ tanggal, jadwalId: selectedJadwalId, code: code.trim(), status }),
          }
        );
        setFeedback({
          type: 'ok',
          text: `Berhasil scan: ${res.siswa.nama} (${res.record.status}) pukul ${res.record.waktuScan}. Laporan Live Presensi telah diperbarui.`,
        });
        setManualCode('');
        onRefresh();
      } catch (err) {
        setFeedback({
          type: 'err',
          text: err instanceof Error ? err.message : 'Gagal memproses kode QR.',
        });
      } finally {
        setScanning(false);
      }
    },
    [tanggal, selectedJadwalId, onRefresh]
  );

  const tickCamera = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !streamRef.current) return;
    if (video.readyState === video.HAVE_ENOUGH_DATA) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
        if (decoded?.data) {
          const now = Date.now();
          if (
            decoded.data !== lastScannedRef.current.code ||
            now - lastScannedRef.current.at > 3000
          ) {
            lastScannedRef.current = { code: decoded.data, at: now };
            submitScan(decoded.data, 'Hadir');
          }
        }
      }
    }
    rafRef.current = requestAnimationFrame(tickCamera);
  }, [submitScan]);

  const startCamera = async () => {
    setFeedback(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setFeedback({ type: 'err', text: 'Perangkat tidak mendukung akses kamera. Gunakan input kode QR manual.' });
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
      rafRef.current = requestAnimationFrame(tickCamera);
    } catch {
      setFeedback({
        type: 'err',
        text: 'Izin kamera ditolak atau kamera tidak tersedia. Gunakan input manual atau tombol scan cepat siswa di sebelah kanan.',
      });
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
          Presensi Siswa (Kode QR)
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Pilih jadwal pelajaran lalu pindai kode QR siswa. Setelah minimal satu siswa dipindai, status jadwal pada Laporan Live Presensi otomatis tercatat sudah melakukan scan.
        </p>
      </div>

      {/* Session Selector */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Tanggal</label>
          <input
            type="date"
            value={tanggal}
            onChange={(e) => setTanggal(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
          />
        </div>
        <div className="md:col-span-2">
          <label className="block text-xs font-medium text-slate-600 mb-1">
            Jadwal Pelajaran Aktif
          </label>
          <select
            value={selectedJadwalId}
            onChange={(e) => setSelectedJadwalId(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            {jadwal.map((j) => {
              const k = kelasMap.get(j.kelasId);
              const m = mapelMap.get(j.mapelId);
              const g = guruMap.get(j.guruId);
              return (
                <option key={j.id} value={j.id}>
                  {j.hari} {j.waktuMulai}–{j.waktuSelesai} · {k?.namaKelas} · {m?.namaMapel} ({g?.nama})
                </option>
              );
            })}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Scanner Column */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-base text-slate-900">
                Pemindai Kamera QR
              </h2>
              {cameraActive ? (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg cursor-pointer"
                >
                  <CameraOff className="w-3.5 h-3.5" />
                  Hentikan Kamera
                </button>
              ) : (
                <button
                  type="button"
                  onClick={startCamera}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0B2545] hover:bg-[#10325C] rounded-lg cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Aktifkan Kamera
                </button>
              )}
            </div>

            <div className="relative aspect-[4/3] bg-[#0B2545] rounded-xl overflow-hidden flex items-center justify-center">
              <video
                ref={videoRef}
                playsInline
                muted
                className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
              />
              <canvas ref={canvasRef} className="hidden" />
              {!cameraActive && (
                <div className="text-center px-6 text-emerald-100/80 space-y-2">
                  <ScanLine className="w-10 h-10 mx-auto text-emerald-300" />
                  <p className="text-xs leading-relaxed">
                    Klik <strong>Aktifkan Kamera</strong> untuk memindai kartu QR siswa secara langsung, atau masukkan kode QR secara manual di bawah.
                  </p>
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitScan(manualCode, 'Hadir');
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="Ketik Kode QR / NISN (cth: SRT2-SW-001)"
                className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono focus:outline-none focus:border-[#0D7A5F]"
              />
              <button
                type="submit"
                disabled={scanning || !manualCode.trim()}
                className="px-4 py-2 text-xs font-semibold bg-[#0B2545] hover:bg-[#10325C] disabled:opacity-50 text-white rounded-lg cursor-pointer whitespace-nowrap"
              >
                Catat Scan
              </button>
            </form>

            {feedback && (
              <div
                className={`text-xs rounded-lg p-3 border ${
                  feedback.type === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-red-50 border-red-200 text-red-700'
                }`}
              >
                {feedback.text}
              </div>
            )}
          </div>
        </div>

        {/* Class Roster & Quick Scan Column */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-bold text-base text-slate-900">
                Daftar Siswa — {activeKelas?.namaKelas || '-'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {sessionRecords.length} dari {studentsInClass.length} siswa telah dipindai pada sesi ini
              </p>
            </div>
          </div>
          <div className="divide-y divide-slate-100 flex-1 overflow-y-auto max-h-[460px]">
            {studentsInClass.map((s) => {
              const rec = recordByStudent.get(s.id);
              return (
                <div
                  key={s.id}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <AvatarFramed
                      name={s.nama}
                      photoUrl={s.photoUrl}
                      photoZoom={s.photoZoom}
                      photoOffsetX={s.photoOffsetX}
                      photoOffsetY={s.photoOffsetY}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{s.nama}</p>
                      <p className="text-[11px] font-mono text-slate-500 tabular-nums">
                        {s.qrCode} · NIS {s.nis}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setQrPreviewStudent(s)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs border border-slate-200 bg-white text-slate-600 hover:text-slate-900 rounded-lg cursor-pointer"
                      title="Lihat kartu QR siswa"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      QR
                    </button>
                    {rec ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 px-2.5 py-1.5">
                        <CheckCircle2 className="w-4 h-4" />
                        {rec.status} · <span className="font-mono tabular-nums">{rec.waktuScan}</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={scanning}
                        onClick={() => submitScan(s.qrCode, 'Hadir')}
                        className="px-3 py-1.5 text-xs font-semibold bg-[#0B2545] hover:bg-[#10325C] text-white rounded-lg cursor-pointer"
                      >
                        Scan Hadir
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            {studentsInClass.length === 0 && (
              <div className="py-12 text-center text-sm text-slate-500">
                Tidak ada siswa pada kelas jadwal ini.
              </div>
            )}
          </div>
        </div>
      </div>

      <QrCardModal
        siswa={qrPreviewStudent}
        kelas={qrPreviewStudent ? kelasMap.get(qrPreviewStudent.kelasId) : undefined}
        schoolName={schoolName}
        onClose={() => setQrPreviewStudent(null)}
      />
    </div>
  );
}

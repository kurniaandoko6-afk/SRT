import { useMemo, useState } from 'react';
import { CheckCircle2, FileText } from 'lucide-react';
import { apiFetch } from '../api';
import type { Kelas, Siswa, StatusAsrama, UserRole } from '../types';
import { daysDifferenceFromToday, formatIndonesianDate } from '../utils/whatsapp';
import { AvatarFramed } from './AvatarFramed';
import { useDialog } from './ConfirmContext';
import { Modal } from './Modal';
import { WhatsAppButton } from './WhatsAppButton';

interface PengingatPageProps {
  siswa: Siswa[];
  kelas: Kelas[];
  statusAsrama: StatusAsrama[];
  role: UserRole;
  onRefresh: () => void;
}

export function PengingatPage({
  siswa,
  kelas,
  statusAsrama,
  role,
  onRefresh,
}: PengingatPageProps) {
  const { askConfirm, notify } = useDialog();
  const canResolve = role === 'Admin' || role === 'Wali Asuh' || role === 'Wali Asrama';
  const [filter, setFilter] = useState<'Aktif' | 'Semua' | 'Terlambat' | 'Selesai'>('Aktif');
  const [docPreview, setDocPreview] = useState<{
    filename: string;
    mimeType: string;
    dataUrl?: string;
    note?: string;
  } | null>(null);

  const siswaMap = useMemo(() => new Map(siswa.map((s) => [s.id, s])), [siswa]);
  const kelasMap = useMemo(() => new Map(kelas.map((k) => [k.id, k])), [kelas]);

  const permits = useMemo(() => {
    return statusAsrama
      .filter((r) => r.status === 'Pulang' || r.status === 'Sakit (Pulang ke Rumah)')
      .map((r) => {
        const diff = daysDifferenceFromToday(r.tanggalSelesai);
        let kategori: 'Terlambat' | 'Hari Ini' | 'Akan Datang' | 'Selesai' = 'Akan Datang';
        if (r.sudahKembali) kategori = 'Selesai';
        else if (diff !== null && diff < 0) kategori = 'Terlambat';
        else if (diff === 0) kategori = 'Hari Ini';
        return { rec: r, diff, kategori };
      })
      .sort((a, b) => {
        const order = { Terlambat: 0, 'Hari Ini': 1, 'Akan Datang': 2, Selesai: 3 };
        return order[a.kategori] - order[b.kategori] || (a.diff ?? 0) - (b.diff ?? 0);
      });
  }, [statusAsrama]);

  const filtered = permits.filter((p) => {
    if (filter === 'Semua') return true;
    if (filter === 'Aktif') return p.kategori !== 'Selesai';
    if (filter === 'Terlambat') return p.kategori === 'Terlambat';
    return p.kategori === 'Selesai';
  });

  const stats = {
    terlambat: permits.filter((p) => p.kategori === 'Terlambat').length,
    hariIni: permits.filter((p) => p.kategori === 'Hari Ini').length,
    akanDatang: permits.filter((p) => p.kategori === 'Akan Datang').length,
    selesai: permits.filter((p) => p.kategori === 'Selesai').length,
  };

  const openLetter = async (rec: StatusAsrama) => {
    if (!rec.suratDocumentId) {
      setDocPreview({
        filename: rec.suratNamaFile || 'Lampiran Surat',
        mimeType: 'text/plain',
        note: 'Dokumen contoh dari data awal. Unggah file baru untuk melihat pratinjau penuh.',
      });
      return;
    }
    try {
      const data = await apiFetch<{ filename: string; mimeType: string; dataUrl: string }>(
        `/api/documents/${rec.suratDocumentId}`
      );
      setDocPreview(data);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal membuka surat.', 'err');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
          Pengingat Batas Waktu Siswa
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Tersinkronisasi otomatis dengan rentang tanggal izin pulang & surat kontrol dokter pada Live Update Asrama.
        </p>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-red-700 font-medium">Terlambat Kembali</p>
          <p className="font-display text-2xl font-bold text-red-700 mt-1 tabular-nums">
            {stats.terlambat}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-amber-700 font-medium">Batas Hari Ini</p>
          <p className="font-display text-2xl font-bold text-amber-700 mt-1 tabular-nums">
            {stats.hariIni}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-600">Dalam Masa Izin</p>
          <p className="font-display text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {stats.akanDatang}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-emerald-700 font-medium">Sudah Kembali</p>
          <p className="font-display text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
            {stats.selesai}
          </p>
        </div>
      </div>

      <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
        {(['Aktif', 'Terlambat', 'Semua', 'Selesai'] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
              filter === f ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {/* Cards List */}
      <div className="space-y-3">
        {filtered.map(({ rec, diff, kategori }) => {
          const s = siswaMap.get(rec.siswaId);
          const k = s ? kelasMap.get(s.kelasId) : undefined;
          const waMsg = s
            ? `Assalamu'alaikum ${s.namaOrtu}, kami dari pengasuhan SRT 2 Kota Lhokseumawe mengingatkan batas waktu kembali ke asrama ananda ${s.nama} (${k?.namaKelas || s.jenjang}) pada tanggal ${formatIndonesianDate(rec.tanggalSelesai)}. Mohon konfirmasi kepulangan. Terima kasih.`
            : '';

          return (
            <div
              key={rec.id}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <AvatarFramed
                  name={s?.nama || '?'}
                  photoUrl={s?.photoUrl}
                  photoZoom={s?.photoZoom}
                  photoOffsetX={s?.photoOffsetX}
                  photoOffsetY={s?.photoOffsetY}
                  size="md"
                />
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display font-bold text-slate-900 text-[15px]">
                      {s?.nama || 'Siswa'}
                    </h3>
                    <span className="text-xs text-slate-400">·</span>
                    <span
                      className={`text-xs font-semibold ${
                        kategori === 'Terlambat'
                          ? 'text-red-700'
                          : kategori === 'Hari Ini'
                          ? 'text-amber-700'
                          : kategori === 'Selesai'
                          ? 'text-emerald-700'
                          : 'text-sky-700'
                      }`}
                    >
                      {kategori === 'Terlambat' && diff !== null
                        ? `Terlambat ${Math.abs(diff)} hari`
                        : kategori === 'Hari Ini'
                        ? 'Batas kembali hari ini'
                        : kategori === 'Selesai'
                        ? 'Sudah kembali ke asrama'
                        : `Sisa ${diff} hari lagi`}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">
                    {rec.status} · {k?.namaKelas || '-'} ({s?.jenjang}) · Rentang izin:{' '}
                    <span className="font-mono font-medium text-slate-800 tabular-nums">
                      {formatIndonesianDate(rec.tanggalMulai)} –{' '}
                      {formatIndonesianDate(rec.tanggalSelesai)}
                    </span>
                  </p>
                  {rec.catatan && <p className="text-xs text-slate-500">{rec.catatan}</p>}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => openLetter(rec)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Lihat Surat
                </button>
                <WhatsAppButton
                  phone={s?.noHpOrtu}
                  label="Ingatkan via WA"
                  message={waMsg}
                  compact
                />
                {canResolve && !rec.sudahKembali && (
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await askConfirm(`Konfirmasi ${s?.nama} sudah kembali ke asrama?`, {
                        title: 'Konfirmasi Kepulangan',
                        confirmLabel: 'Tandai Kembali',
                      });
                      if (!ok) return;
                      await apiFetch(`/api/status-asrama/${rec.id}/kembali`, { method: 'PUT' });
                      notify(`${s?.nama} ditandai sudah kembali ke asrama.`, 'ok');
                      onRefresh();
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-[#0B2545] hover:bg-[#10325C] text-white rounded-lg cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Tandai Kembali
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="bg-white border border-slate-200 rounded-xl py-12 text-center text-sm text-slate-500">
            Tidak ada pengingat batas waktu pada kategori ini.
          </div>
        )}
      </div>

      <Modal
        open={Boolean(docPreview)}
        onClose={() => setDocPreview(null)}
        title={docPreview?.filename || 'Lampiran Surat'}
        maxWidthClass="max-w-3xl"
      >
        {docPreview && (
          <div className="space-y-3">
            {docPreview.note && (
              <p className="text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-4">
                {docPreview.note}
              </p>
            )}
            {docPreview.dataUrl && docPreview.mimeType.startsWith('image/') && (
              <img src={docPreview.dataUrl} alt={docPreview.filename} className="max-h-[65vh] mx-auto rounded-lg" />
            )}
            {docPreview.dataUrl && docPreview.mimeType === 'application/pdf' && (
              <iframe src={docPreview.dataUrl} title={docPreview.filename} className="w-full h-[65vh] rounded-lg" />
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
